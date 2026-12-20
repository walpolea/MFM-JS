import type { ElementDefinition } from "../core/definition";
import { ElementRegistry } from "../core/registry";
import { compileMegakernel, WgslCompileResult } from "./wgsl";

export interface GpuEngineOptions {
  readonly width: number;
  readonly height: number;
  readonly elements: readonly ElementDefinition[];
  readonly device?: GPUDevice;
  readonly stateStride?: number;
  readonly seed?: number;
}

export interface GpuSceneDownload {
  readonly types: Uint32Array;
  readonly ages: Uint32Array;
  readonly states: Float32Array;
}

const UNIFORM_STRIDE = 256;
const WORKGROUP_SIZE = 64;

/**
 * WebGPU execution engine for declarative-program element registries.
 *
 * Scheduling model: the logical grid is partitioned into spacing×spacing
 * sublattice phases, where spacing = 2*maxAccessRadius+1. Within a phase every
 * center's event window is mutually non-overlapping, so one dispatch per phase
 * executes all of those events fully in parallel with no locks or atomics.
 * One epoch probes every lattice center exactly once; phase order and lattice
 * origin are re-randomized each epoch for spatial fairness.
 *
 * Statistical contract: this is without-replacement per-epoch scanning rather
 * than the CPU's with-replacement random probing, and randomness comes from a
 * counter-based PCG hash rather than a sequential stream. Both are validated
 * statistically rather than bit-exactly.
 */
export class GpuEngine {
  readonly width: number;
  readonly height: number;
  readonly registry: ElementRegistry;
  readonly compiled: WgslCompileResult;
  readonly device: GPUDevice;
  epochsRun: number = 0;

  private readonly pipeline: GPUComputePipeline;
  private readonly bindGroup: GPUBindGroup;
  /** exposed for render pipelines that visualize the grid directly on GPU */
  readonly typesBuffer: GPUBuffer;
  private readonly agesBuffer: GPUBuffer;
  private readonly statesBuffer: GPUBuffer;
  private readonly uniformBuffer: GPUBuffer;
  private readonly uniformScratch: Uint32Array;
  private readonly latticeWidth: number;
  private readonly latticeHeight: number;
  private readonly workgroups: number;
  private readonly epochsPerSubmit: number;
  private readonly slotsPerSubmit: number;
  private readonly randomState: number;
  private rng: number;

  private constructor(options: GpuEngineOptions, device: GPUDevice) {
    this.width = options.width;
    this.height = options.height;
    this.device = device;
    this.registry = new ElementRegistry(options.elements, options.stateStride ?? 8);
    this.compiled = compileMegakernel(this.registry);
    this.rng = (options.seed ?? 0x2f6e2b1) >>> 0;
    this.randomState = this.rng;

    if (this.compiled.activeTypeCount === 0) {
      throw new Error("Registry contains no declarative-program active elements; nothing can execute on GPU");
    }

    const cells = this.width * this.height;
    const stride = this.compiled.stateStride;
    this.typesBuffer = device.createBuffer({
      size: cells * 4,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC,
    });
    this.agesBuffer = device.createBuffer({
      size: cells * 4,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC,
    });
    this.statesBuffer = device.createBuffer({
      size: cells * stride * 4,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC,
    });

    const spacing = this.compiled.spacing;
    this.latticeWidth = Math.ceil(this.width / spacing);
    this.latticeHeight = Math.ceil(this.height / spacing);
    const latticeCells = this.latticeWidth * this.latticeHeight;
    this.workgroups = Math.ceil(latticeCells / WORKGROUP_SIZE);

    // scale epochs per submit so each submit carries a few hundred dispatches
    this.epochsPerSubmit = Math.max(1, Math.min(16, Math.floor(256 / this.compiled.phases)));
    this.slotsPerSubmit = this.epochsPerSubmit * this.compiled.phases;
    this.uniformBuffer = device.createBuffer({
      size: UNIFORM_STRIDE * this.slotsPerSubmit,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    this.uniformScratch = new Uint32Array((UNIFORM_STRIDE * this.slotsPerSubmit) / 4);

    const module = device.createShaderModule({ code: this.compiled.wgsl });
    const bindLayout = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: "uniform", hasDynamicOffset: true } },
        { binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: "storage" } },
        { binding: 2, visibility: GPUShaderStage.COMPUTE, buffer: { type: "storage" } },
        { binding: 3, visibility: GPUShaderStage.COMPUTE, buffer: { type: "storage" } },
      ],
    });
    this.pipeline = device.createComputePipeline({
      layout: device.createPipelineLayout({ bindGroupLayouts: [bindLayout] }),
      compute: { module, entryPoint: "main" },
    });
    this.bindGroup = device.createBindGroup({
      layout: bindLayout,
      entries: [
        { binding: 0, resource: { buffer: this.uniformBuffer, offset: 0, size: 32 } },
        { binding: 1, resource: { buffer: this.typesBuffer } },
        { binding: 2, resource: { buffer: this.agesBuffer } },
        { binding: 3, resource: { buffer: this.statesBuffer } },
      ],
    });
  }

  static async create(options: GpuEngineOptions): Promise<GpuEngine> {
    let device = options.device;
    if (!device) {
      if (!navigator.gpu) throw new Error("WebGPU is not available in this context");
      const adapter = await navigator.gpu.requestAdapter();
      if (!adapter) throw new Error("No WebGPU adapter found");
      device = await adapter.requestDevice();
    }
    const engine = new GpuEngine(options, device);
    await engine.verifyCompilation();
    return engine;
  }

  private async verifyCompilation(): Promise<void> {
    this.device.pushErrorScope("validation");
    const module = this.device.createShaderModule({ code: this.compiled.wgsl });
    const info = await module.getCompilationInfo();
    const errors = info.messages.filter((message) => message.type === "error");
    this.device.createComputePipeline({
      layout: "auto",
      compute: { module, entryPoint: "main" },
    });
    const scopeError = await this.device.popErrorScope();
    if (errors.length > 0 || scopeError) {
      const details = errors.map((message) => `line ${message.lineNum}:${message.linePos} ${message.message}`).join("\n");
      throw new Error(`WGSL megakernel compilation failed: ${scopeError?.message ?? ""}\n${details}`);
    }
  }

  private nextRandom(): number {
    // xorshift32 for host-side phase permutation randomness
    let x = this.rng;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.rng = x >>> 0;
    return this.rng;
  }

  /**
   * Uploads a full logical scene. `types` is row-major logical order with registry
   * type ids. When `states` is omitted, state slots are initialized from each
   * type's declared defaults.
   */
  uploadScene(types: ArrayLike<number>, states?: ArrayLike<number>): void {
    const cells = this.width * this.height;
    if (types.length !== cells) throw new Error(`Scene type array length ${types.length} does not match grid cell count ${cells}`);
    const types32 = new Uint32Array(cells);
    for (let i = 0; i < cells; i++) types32[i] = types[i];
    this.device.queue.writeBuffer(this.typesBuffer, 0, types32);
    this.device.queue.writeBuffer(this.agesBuffer, 0, new Uint32Array(cells));

    const stride = this.compiled.stateStride;
    const states32 = new Float32Array(cells * stride);
    if (states) {
      for (let i = 0; i < Math.min(states.length, states32.length); i++) states32[i] = states[i];
    } else {
      for (let cell = 0; cell < cells; cell++) {
        const element = this.registry.elements[types32[cell]];
        if (!element) continue;
        for (let slot = 0; slot < element.stateDefaults.length; slot++) {
          states32[cell * stride + slot] = element.stateDefaults[slot];
        }
      }
    }
    this.device.queue.writeBuffer(this.statesBuffer, 0, states32);
    this.epochsRun = 0;
  }

  private writeBatchUniforms(firstEpoch: number): void {
    const phases = this.compiled.phases;
    const spacing = this.compiled.spacing;
    for (let e = 0; e < this.epochsPerSubmit; e++) {
      const ox = this.nextRandom() % spacing;
      const oy = this.nextRandom() % spacing;
      const order = Array.from({ length: phases }, (_, i) => i);
      for (let i = phases - 1; i > 0; i--) {
        const j = this.nextRandom() % (i + 1);
        [order[i], order[j]] = [order[j], order[i]];
      }
      for (let slot = 0; slot < phases; slot++) {
        const phase = order[slot];
        const base = ((e * phases + slot) * UNIFORM_STRIDE) / 4;
        this.uniformScratch[base + 0] = ox;
        this.uniformScratch[base + 1] = oy;
        this.uniformScratch[base + 2] = phase % spacing;
        this.uniformScratch[base + 3] = Math.floor(phase / spacing);
        this.uniformScratch[base + 4] = firstEpoch + e;
        this.uniformScratch[base + 5] = this.width;
        this.uniformScratch[base + 6] = this.height;
        this.uniformScratch[base + 7] = this.latticeWidth;
      }
    }
    this.device.queue.writeBuffer(this.uniformBuffer, 0, this.uniformScratch);
  }

  /** Runs `count` epochs; resolves when the GPU has finished all of them. */
  async runEpochs(count: number): Promise<void> {
    this.submitEpochs(count);
    await this.device.queue.onSubmittedWorkDone();
  }

  private async downloadBuffer(buffer: GPUBuffer, byteLength: number): Promise<ArrayBuffer> {
    const staging = this.device.createBuffer({ size: byteLength, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
    const encoder = this.device.createCommandEncoder();
    encoder.copyBufferToBuffer(buffer, 0, staging, 0, byteLength);
    this.device.queue.submit([encoder.finish()]);
    await staging.mapAsync(GPUMapMode.READ);
    const copy = staging.getMappedRange().slice(0);
    staging.unmap();
    staging.destroy();
    return copy;
  }

  async downloadScene(): Promise<GpuSceneDownload> {
    const cells = this.width * this.height;
    const stride = this.compiled.stateStride;
    const [types, ages, states] = await Promise.all([
      this.downloadBuffer(this.typesBuffer, cells * 4),
      this.downloadBuffer(this.agesBuffer, cells * 4),
      this.downloadBuffer(this.statesBuffer, cells * stride * 4),
    ]);
    return {
      types: new Uint32Array(types),
      ages: new Uint32Array(ages),
      states: new Float32Array(states),
    };
  }

  /**
   * Paints a rectangle of atoms directly into the GPU buffers, initializing
   * state slots from type defaults. Queue-ordered with compute submits, so
   * painting is safe while simulation is in flight.
   */
  paintRect(x0: number, y0: number, w: number, h: number, typeId: number): void {
    const element = this.registry.elements[typeId];
    if (!element) throw new Error(`Unknown type id ${typeId}`);
    const stride = this.compiled.stateStride;
    const xa = Math.max(0, x0);
    const ya = Math.max(0, y0);
    const xb = Math.min(this.width, x0 + w);
    const yb = Math.min(this.height, y0 + h);
    if (xb <= xa || yb <= ya) return;
    const rowWidth = xb - xa;

    const typeRow = new Uint32Array(rowWidth).fill(typeId);
    const ageRow = new Uint32Array(rowWidth);
    const stateRow = new Float32Array(rowWidth * stride);
    for (let i = 0; i < rowWidth; i++) {
      for (let slot = 0; slot < element.stateDefaults.length; slot++) {
        stateRow[i * stride + slot] = element.stateDefaults[slot];
      }
    }

    for (let y = ya; y < yb; y++) {
      const cellRow = y * this.width + xa;
      this.device.queue.writeBuffer(this.typesBuffer, cellRow * 4, typeRow);
      this.device.queue.writeBuffer(this.agesBuffer, cellRow * 4, ageRow);
      this.device.queue.writeBuffer(this.statesBuffer, cellRow * stride * 4, stateRow);
    }
  }

  /** Runs epochs without waiting for completion; pair with the render loop. */
  submitEpochs(count: number): void {
    let remaining = count;
    while (remaining > 0) {
      const batch = Math.min(remaining, this.epochsPerSubmit);
      this.writeBatchUniforms(this.epochsRun);
      const encoder = this.device.createCommandEncoder();
      const pass = encoder.beginComputePass();
      pass.setPipeline(this.pipeline);
      for (let e = 0; e < batch; e++) {
        for (let slot = 0; slot < this.compiled.phases; slot++) {
          pass.setBindGroup(0, this.bindGroup, [(e * this.compiled.phases + slot) * UNIFORM_STRIDE]);
          pass.dispatchWorkgroups(this.workgroups);
        }
      }
      pass.end();
      this.device.queue.submit([encoder.finish()]);
      this.epochsRun += batch;
      remaining -= batch;
    }
  }

  destroy(): void {
    this.typesBuffer.destroy();
    this.agesBuffer.destroy();
    this.statesBuffer.destroy();
    this.uniformBuffer.destroy();
  }
}
