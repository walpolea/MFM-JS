import type { ElementDefinition } from "../core/definition";
import { Engine } from "../core/engine";
import { ElementRegistry } from "../core/registry";
import { GpuEngine } from "./engine";


/**
 * WGSL stream compaction: appends the flat cell index of every imperative-typed
 * cell to a growable output list with an atomic counter. Replaces the full-grid
 * type download + CPU scan with a tiny payload.
 */
const SCAN_SHADER = `
struct ScanOut {
  count: atomic<u32>,
  positions: array<u32>,
}
struct ScanParams {
  mask: u32,
  cells: u32,
  pad0: u32,
  pad1: u32,
}
@group(0) @binding(0) var<storage, read> typesIn: array<u32>;
@group(0) @binding(1) var<storage, read_write> outbuf: ScanOut;
@group(0) @binding(2) var<uniform> params: ScanParams;

@compute @workgroup_size(256)
fn scanMain(@builtin(global_invocation_id) gid: vec3u) {
  var i = gid.x;
  let total = 256u * 512u;
  while (i < params.cells) {
    let t = typesIn[i];
    if (t < 32u && ((1u << t) & params.mask) != 0u) {
      let slot = atomicAdd(&outbuf.count, 1u);
      outbuf.positions[slot] = i;
    }
    i = i + total;
  }
}
`;

/** Positions downloaded in the first scan window; overflow takes extra copies. */
const SCAN_WINDOW = 16384;

export interface GpuHybridEngineOptions {
  readonly width: number;
  readonly height: number;
  readonly elements: readonly ElementDefinition[];
  readonly seed?: number;
  readonly device?: GPUDevice;
  readonly stateStride?: number;
}

interface Corridor {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/**
 * Hybrid CPU/GPU engine: declarative-program atoms execute on GPU in sublattice
 * phases; imperative atoms (behavior closures and handwritten kernels) execute
 * on CPU in a temporally separated sweep within the same epoch. Because the two
 * rounds never overlap in time there is no shared-memory hazard between them.
 *
 * Round order (GPU-first vs CPU-first) is randomized per epoch for statistical
 * fairness. Imperative positions are rediscovered each epoch by scanning the
 * downloaded type array, so declarative events that move imperative atoms never
 * lose them. State and age transfer is limited to radius-4 corridors around
 * imperative atoms; types transfer in full because positions must be exact.
 *
 * Documented v1 limitations:
 * - when a declarative GPU event physically moves an imperative atom, the atom's
 *   dynamic state and per-cell color/classification overrides do not travel with
 *   it (state stays behind in the vacated cell). Declarative elements in practice
 *   do not target imperative types, so this is rare; scenes that do it on purpose
 *   should not use the hybrid engine yet.
 * - CPU-side per-cell color/classification overrides persist across epochs but
 *   are reset to type defaults wherever the type changed since the last sweep.
 * - pure-declarative grids skip the entire round trip and run at full GPU speed.
 */
export class GpuHybridEngine {
  readonly width: number;
  readonly height: number;
  readonly gpu: GpuEngine;
  readonly cpu: Engine;
  readonly registry: ElementRegistry;
  readonly imperativeTypes: ReadonlySet<number>;
  epochsRun: number = 0;
  /** Imperative atoms swept in the most recent epoch. */
  lastSweepCount: number = 0;

  private readonly radius: number;
  private readonly imperativeLookup: Uint8Array;
  private rng: number;
  private readonly stagingTypes: GPUBuffer;
  private readonly stagingAges: GPUBuffer;
  private readonly stagingStates: GPUBuffer;
  private readonly scanOutBuffer: GPUBuffer;
  private readonly scanStaging: GPUBuffer;
  private readonly scanUniform: GPUBuffer;
  private scanPipeline!: GPUComputePipeline;
  private scanBindGroup!: GPUBindGroup;
  private imperativeMask: number = 0;

  private constructor(options: GpuHybridEngineOptions, gpu: GpuEngine) {
    this.width = options.width;
    this.height = options.height;
    this.gpu = gpu;
    this.registry = gpu.registry;
    this.cpu = new Engine({
      width: options.width,
      height: options.height,
      elements: options.elements,
      seed: (options.seed ?? 1) ^ 0x5f3d,
      activeOnly: false,
      stateStride: options.stateStride ?? 8,
    });
    this.radius = this.cpu.grid.radius;
    this.rng = (options.seed ?? 0x1f4a9) >>> 0;

    const imperative = new Set<number>();
    for (const element of this.registry.elements) {
      if (element.dormant) continue;
      if (element.definition.program === undefined) imperative.add(element.id);
    }
    this.imperativeTypes = imperative;
    this.imperativeLookup = new Uint8Array(64);
    for (const id of imperative) this.imperativeLookup[id] = 1;

    const cells = this.width * this.height;
    const stride = this.registry.stateStride;
    const device = this.gpu.device;
    this.stagingTypes = device.createBuffer({ size: cells * 4, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
    this.stagingAges = device.createBuffer({ size: cells * 4, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
    this.stagingStates = device.createBuffer({
      size: cells * stride * 4,
      usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST,
    });

    // scan pipeline: compaction of imperative positions into a small output list
    let mask = 0;
    for (const id of imperative) {
      if (id < 32) mask |= 1 << id;
    }
    this.imperativeMask = mask >>> 0;
    this.scanOutBuffer = device.createBuffer({
      size: 16 + cells * 4,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST,
    });
    this.scanStaging = device.createBuffer({
      size: 4 + SCAN_WINDOW * 4,
      usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST,
    });
    this.scanUniform = device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(this.scanUniform, 0, new Uint32Array([this.imperativeMask, cells, 0, 0]));
    const scanModule = device.createShaderModule({ code: SCAN_SHADER });
    this.scanPipeline = device.createComputePipeline({
      layout: "auto",
      compute: { module: scanModule, entryPoint: "scanMain" },
    });
    this.scanBindGroup = device.createBindGroup({
      layout: this.scanPipeline.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: this.gpu.typesBuffer } },
        { binding: 1, resource: { buffer: this.scanOutBuffer } },
        { binding: 2, resource: { buffer: this.scanUniform } },
      ],
    });
  }

  static async create(options: GpuHybridEngineOptions): Promise<GpuHybridEngine> {
    const gpu = await GpuEngine.create(options);
    return new GpuHybridEngine(options, gpu);
  }

  get hasImperativeTypes(): boolean {
    return this.imperativeTypes.size > 0;
  }

  /**
   * Paints a rectangle of atoms. Writes go straight to the GPU buffers: the
   * next sweep rediscovers positions from downloaded types and populates
   * corridors from GPU state, so no CPU mirror update is needed.
   */
  paintRect(x0: number, y0: number, w: number, h: number, typeId: number): void {
    this.gpu.paintRect(x0, y0, w, h, typeId);
  }

  uploadScene(types: ArrayLike<number>, states?: ArrayLike<number>): void {
    this.gpu.uploadScene(types, states);
    // mirror into the CPU grid so colors/classbits are consistent from the start
    this.syncCpuFromScene(types);
  }

  private syncCpuFromScene(types: ArrayLike<number>): void {
    const grid = this.cpu.grid;
    const stride = grid.stateStride;
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const cell = grid.coordinateToIndex(x, y);
        const type = types[y * this.width + x];
        grid.arrays.types[cell] = type;
        grid.arrays.ages[cell] = 0;
        const element = this.registry.elements[type];
        grid.arrays.colors[cell] = (element?.color ?? 0) >>> 0;
        grid.arrays.classBits[cell] = element?.initialClassBits ?? 0;
        const base = cell * stride;
        for (let slot = 0; slot < (element?.stateDefaults.length ?? 0); slot++) {
          grid.arrays.state[base + slot] = element!.stateDefaults[slot];
        }
      }
    }
  }

  private nextRandom(): number {
    let x = this.rng;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.rng = x >>> 0;
    return this.rng;
  }

  /** Runs one hybrid epoch: GPU declarative rounds + CPU imperative sweep. */
  async runHybridEpoch(): Promise<void> {
    const gpuFirst = (this.nextRandom() & 1) === 0;
    if (gpuFirst) await this.runGpuRound();
    this.lastSweepCount = await this.runCpuSweep();
    if (!gpuFirst) await this.runGpuRound();
    this.epochsRun++;
  }

  async runHybridEpochs(count: number): Promise<void> {
    for (let i = 0; i < count; i++) await this.runHybridEpoch();
  }

  private async runGpuRound(): Promise<void> {
    // no explicit synchronization: the sweep's download copy is queue-ordered
    // after these compute passes, and when there is no sweep the next epoch's
    // passes are equally ordered. pipelining is preserved across epochs.
    if (!this.debugDisable.gpuRound) this.gpu.submitEpochs(1);
  }

  /**
   * Executes imperative atoms once each in random order. Returns the number of
   * imperative atoms found. Pure-declarative grids cost one type-array download
   * and zero sweeps.
   */
  public epochTiming = { downloadTypes: 0, scan: 0, downloadCorridors: 0, populate: 0, sweep: 0, writeback: 0, epochs: 0 };
  /** measurement-only stage disables for performance bisection; all break physics */
  public debugDisable = { writeback: false, corridorDownload: false, events: false, gpuRound: false };

  private async runCpuSweep(): Promise<number> {
    if (this.imperativeTypes.size === 0) return 0;
    const t0 = performance.now();
    const device = this.gpu.device;
    const cells = this.width * this.height;
    const stride = this.registry.stateStride;
    void cells;

    // phase 1: gpu stream compaction of imperative positions. the counter zeroing
    // writeBuffer, scan dispatch, and staging copy are all queue-ordered after the
    // declarative compute rounds, so mapAsync completion implies everything landed.
    device.queue.writeBuffer(this.scanOutBuffer, 0, new Uint32Array(4)); // zero count + first slots
    const scanEncoder = device.createCommandEncoder();
    const scanPass = scanEncoder.beginComputePass();
    scanPass.setPipeline(this.scanPipeline);
    scanPass.setBindGroup(0, this.scanBindGroup);
    scanPass.dispatchWorkgroups(512);
    scanPass.end();
    scanEncoder.copyBufferToBuffer(this.scanOutBuffer, 0, this.scanStaging, 0, 4 + SCAN_WINDOW * 4);
    device.queue.submit([scanEncoder.finish()]);
    await this.scanStaging.mapAsync(GPUMapMode.READ);
    const scanView = new Uint32Array(this.scanStaging.getMappedRange().slice(0));
    this.scanStaging.unmap();

    const found = scanView[0];
    const positions: number[] = [];
    const firstWindow = Math.min(found, SCAN_WINDOW);
    for (let i = 0; i < firstWindow; i++) positions.push(scanView[1 + i]);
    // overflow path: rare, heavy imperative scenes — download remaining windows
    let fetched = firstWindow;
    while (fetched < found) {
      const chunk = Math.min(found - fetched, SCAN_WINDOW);
      const extraEncoder = device.createCommandEncoder();
      extraEncoder.copyBufferToBuffer(this.scanOutBuffer, 4 + fetched * 4, this.scanStaging, 0, chunk * 4);
      device.queue.submit([extraEncoder.finish()]);
      await this.scanStaging.mapAsync(GPUMapMode.READ);
      const extra = new Uint32Array(this.scanStaging.getMappedRange().slice(0, chunk * 4));
      this.scanStaging.unmap();
      for (let i = 0; i < chunk; i++) positions.push(extra[i]);
      fetched += chunk;
    }
    // deterministic ascending order: the atomic scan order is nondeterministic,
    // and sorting keeps replica statistics comparable across runs and engines
    positions.sort((a, b) => a - b);
    const t1 = performance.now();
    if (positions.length === 0) {
      const tm = this.epochTiming;
      tm.downloadTypes += t1 - t0;
      tm.epochs++;
      return 0;
    }
    const corridors = this.debugDisable.corridorDownload ? [] : this.buildCorridors(positions);
    const t2 = performance.now();

    // phase 2: corridor types+ages+states, compacted row-by-row into one download
    interface RowSegment { corridor: Corridor; y: number; x0: number; rowLen: number; compactOffset: number }
    const segments: RowSegment[] = [];
    let cursor = 0;
    for (const corridor of corridors) {
      for (let y = corridor.y0; y < corridor.y1; y++) {
        segments.push({ corridor, y, x0: corridor.x0, rowLen: corridor.x1 - corridor.x0, compactOffset: cursor });
        cursor += corridor.x1 - corridor.x0;
      }
    }
    const totalCells = cursor;
    const dlEncoder = device.createCommandEncoder();
    for (const segment of segments) {
      const rowStart = segment.y * this.width + segment.x0;
      dlEncoder.copyBufferToBuffer(this.gpu.typesBuffer, rowStart * 4, this.stagingTypes, segment.compactOffset * 4, segment.rowLen * 4);
      dlEncoder.copyBufferToBuffer(this.gpu.agesBuffer, rowStart * 4, this.stagingAges, segment.compactOffset * 4, segment.rowLen * 4);
      dlEncoder.copyBufferToBuffer(this.gpu.statesBuffer, rowStart * stride * 4, this.stagingStates, segment.compactOffset * stride * 4, segment.rowLen * stride * 4);
    }
    device.queue.submit([dlEncoder.finish()]);
    await Promise.all([
      this.stagingTypes.mapAsync(GPUMapMode.READ),
      this.stagingAges.mapAsync(GPUMapMode.READ),
      this.stagingStates.mapAsync(GPUMapMode.READ),
    ]);
    const typesView = new Uint32Array(this.stagingTypes.getMappedRange().slice(0, totalCells * 4));
    const agesView = new Uint32Array(this.stagingAges.getMappedRange().slice(0, totalCells * 4));
    const statesView = new Float32Array(this.stagingStates.getMappedRange().slice(0, totalCells * stride * 4));
    this.stagingTypes.unmap();
    this.stagingAges.unmap();
    this.stagingStates.unmap();
    const t3 = performance.now();

    // populate CPU arrays within corridors
    const grid = this.cpu.grid;
    const arrays = grid.arrays;
    const cpuStride = grid.stateStride;
    for (const segment of segments) {
      for (let i = 0; i < segment.rowLen; i++) {
        const x = segment.x0 + i;
        const cell = grid.coordinateToIndex(x, segment.y);
        const compact = segment.compactOffset + i;
        const type = typesView[compact];
        if (arrays.types[cell] !== type) {
          const element = this.registry.elements[type];
          arrays.colors[cell] = (element?.color ?? 0) >>> 0;
          arrays.classBits[cell] = element?.initialClassBits ?? 0;
        }
        arrays.types[cell] = type;
        arrays.ages[cell] = agesView[compact];
        const cpuBase = cell * cpuStride;
        const gpuBase = compact * stride;
        for (let slot = 0; slot < stride; slot++) {
          arrays.state[cpuBase + slot] = statesView[gpuBase + slot];
        }
      }
    }
    const t4 = performance.now();

    // probe imperative positions in random order
    const probeOrder: { x: number; y: number }[] = positions.map((pos) => ({ x: pos % this.width, y: Math.floor(pos / this.width) }));
    for (let i = probeOrder.length - 1; i > 0; i--) {
      const j = this.nextRandom() % (i + 1);
      [probeOrder[i], probeOrder[j]] = [probeOrder[j], probeOrder[i]];
    }
    for (const { x, y } of this.debugDisable.events ? [] : probeOrder) {
      const cell = grid.coordinateToIndex(x, y);
      if (this.imperativeTypes.has(arrays.types[cell])) {
        this.cpu.executeEvent(cell);
      }
    }
    const t5 = performance.now();

    // write corridor cells back; uploads are queue-ordered so no wait needed —
    // the next epoch's compute passes naturally execute after these writes land
    for (const segment of this.debugDisable.writeback ? [] : segments) {
      const typeRow = new Uint32Array(segment.rowLen);
      const ageRow = new Uint32Array(segment.rowLen);
      const stateRow = new Float32Array(segment.rowLen * stride);
      for (let i = 0; i < segment.rowLen; i++) {
        const x = segment.x0 + i;
        const cell = grid.coordinateToIndex(x, segment.y);
        typeRow[i] = arrays.types[cell];
        ageRow[i] = arrays.ages[cell];
        const cpuBase = cell * cpuStride;
        for (let slot = 0; slot < stride; slot++) {
          stateRow[i * stride + slot] = arrays.state[cpuBase + slot];
        }
      }
      const rowStart = segment.y * this.width + segment.x0;
      device.queue.writeBuffer(this.gpu.typesBuffer, rowStart * 4, typeRow);
      device.queue.writeBuffer(this.gpu.agesBuffer, rowStart * 4, ageRow);
      device.queue.writeBuffer(this.gpu.statesBuffer, rowStart * stride * 4, stateRow);
    }
    const t6 = performance.now();

    const tm = this.epochTiming;
    tm.downloadTypes += t1 - t0;
    tm.scan += t2 - t1;
    tm.downloadCorridors += t3 - t2;
    tm.populate += t4 - t3;
    tm.sweep += t5 - t4;
    tm.writeback += t6 - t5;
    tm.epochs++;
    return positions.length;
  }

  private buildCorridors(positions: number[]): Corridor[] {
    const r = Math.max(1, this.registry.maxAccessRadius);
    const raw: Corridor[] = positions.map((pos) => {
      const x = pos % this.width;
      const y = Math.floor(pos / this.width);
      return {
        x0: Math.max(0, x - r),
        y0: Math.max(0, y - r),
        x1: Math.min(this.width, x + r + 1),
        y1: Math.min(this.height, y + r + 1),
      };
    });
    // merge overlapping corridors (simple iterative merge; counts are small)
    const merged: Corridor[] = [];
    for (const corridor of raw) {
      let mergedInto = false;
      for (const existing of merged) {
        if (corridor.x0 <= existing.x1 && corridor.x1 >= existing.x0 && corridor.y0 <= existing.y1 && corridor.y1 >= existing.y0) {
          existing.x0 = Math.min(existing.x0, corridor.x0);
          existing.y0 = Math.min(existing.y0, corridor.y0);
          existing.x1 = Math.max(existing.x1, corridor.x1);
          existing.y1 = Math.max(existing.y1, corridor.y1);
          mergedInto = true;
          break;
        }
      }
      if (!mergedInto) merged.push({ ...corridor });
    }
    // second pass: merging can cascade
    let changed = true;
    while (changed) {
      changed = false;
      for (let i = 0; i < merged.length; i++) {
        for (let j = i + 1; j < merged.length; j++) {
          const a = merged[i], b = merged[j];
          if (a.x0 <= b.x1 && a.x1 >= b.x0 && a.y0 <= b.y1 && a.y1 >= b.y0) {
            a.x0 = Math.min(a.x0, b.x0);
            a.y0 = Math.min(a.y0, b.y0);
            a.x1 = Math.max(a.x1, b.x1);
            a.y1 = Math.max(a.y1, b.y1);
            merged.splice(j, 1);
            changed = true;
            break;
          }
        }
        if (changed) break;
      }
    }
    return merged;
  }

  destroy(): void {
    this.stagingTypes.destroy();
    this.stagingAges.destroy();
    this.stagingStates.destroy();
    this.gpu.destroy();
  }
}
