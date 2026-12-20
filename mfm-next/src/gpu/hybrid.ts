import type { ElementDefinition } from "../core/definition";
import { Engine } from "../core/engine";
import { ElementRegistry } from "../core/registry";
import { GpuEngine } from "./engine";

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
  private readonly scratchTypes: Uint32Array;
  private readonly scratchAges: Uint32Array;
  private readonly scratchStates: Float32Array;
  private rng: number;
  private readonly stagingTypes: GPUBuffer;
  private readonly stagingAges: GPUBuffer;
  private readonly stagingStates: GPUBuffer;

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
    const totalCells = this.width * this.height;
    this.scratchTypes = new Uint32Array(totalCells);
    this.scratchAges = new Uint32Array(totalCells);
    this.scratchStates = new Float32Array(totalCells * this.registry.stateStride);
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
    this.gpu.submitEpochs(1);
  }

  /**
   * Executes imperative atoms once each in random order. Returns the number of
   * imperative atoms found. Pure-declarative grids cost one type-array download
   * and zero sweeps.
   */
  public epochTiming = { downloadTypes: 0, scan: 0, downloadCorridors: 0, populate: 0, sweep: 0, writeback: 0, epochs: 0 };

  private async runCpuSweep(): Promise<number> {
    if (this.imperativeTypes.size === 0) return 0;
    const t0 = performance.now();

    // single round trip: copy all three full arrays in one encoder, then one
    // mapAsync batch. readback latency dominates small payloads, while bandwidth
    // is cheap on this class of hardware, so one large download beats two small
    // serialized round trips. the copies are queue-ordered after the compute
    // passes, so their completion implies the gpu round finished.
    const device = this.gpu.device;
    const cells = this.width * this.height;
    const stride = this.registry.stateStride;
    const typesBytes = cells * 4;
    const agesBytes = cells * 4;
    const statesBytes = cells * stride * 4;

    const encoder = device.createCommandEncoder();
    encoder.copyBufferToBuffer(this.gpu.typesBuffer, 0, this.stagingTypes, 0, typesBytes);
    encoder.copyBufferToBuffer(this.gpu.agesBuffer, 0, this.stagingAges, 0, agesBytes);
    encoder.copyBufferToBuffer(this.gpu.statesBuffer, 0, this.stagingStates, 0, statesBytes);
    device.queue.submit([encoder.finish()]);
    await Promise.all([
      this.stagingTypes.mapAsync(GPUMapMode.READ),
      this.stagingAges.mapAsync(GPUMapMode.READ),
      this.stagingStates.mapAsync(GPUMapMode.READ),
    ]);
    // copy into reusable scratch before unmapping; scan reads scratchTypes
    this.scratchTypes.set(new Uint32Array(this.stagingTypes.getMappedRange()));
    this.scratchAges.set(new Uint32Array(this.stagingAges.getMappedRange()));
    this.scratchStates.set(new Float32Array(this.stagingStates.getMappedRange()));
    this.stagingTypes.unmap();
    this.stagingAges.unmap();
    this.stagingStates.unmap();
    const t1 = performance.now();
    const positions: number[] = [];
    const scratchTypes = this.scratchTypes;
    const lookup = this.imperativeLookup;
    for (let i = 0; i < cells; i++) {
      if (scratchTypes[i] < 64 && lookup[scratchTypes[i]] === 1) positions.push(i);
    }
    if (positions.length === 0) return 0;
    const t2 = performance.now();

    const corridors = this.buildCorridors(positions);

    const tm0 = this.epochTiming;
    tm0.downloadTypes += t1 - t0; tm0.scan += t2 - t1;
    return this.sweepCorridors(positions, corridors, t2);
  }

  private sweepCorridors(positions: number[], corridors: Corridor[], t2: number): number {
    const device = this.gpu.device;
    const stride = this.registry.stateStride;
    const t3 = performance.now();

    // populate CPU arrays within corridors directly from the full-grid scratch
    const grid = this.cpu.grid;
    const arrays = grid.arrays;
    const cpuStride = grid.stateStride;
    const scratchTypes = this.scratchTypes;
    const scratchAges = this.scratchAges;
    const scratchStates = this.scratchStates;
    for (const corridor of corridors) {
      for (let y = corridor.y0; y < corridor.y1; y++) {
        for (let x = corridor.x0; x < corridor.x1; x++) {
          const gi = y * this.width + x;
          const cell = grid.coordinateToIndex(x, y);
          const type = scratchTypes[gi];
          if (arrays.types[cell] !== type) {
            const element = this.registry.elements[type];
            arrays.colors[cell] = (element?.color ?? 0) >>> 0;
            arrays.classBits[cell] = element?.initialClassBits ?? 0;
          }
          arrays.types[cell] = type;
          arrays.ages[cell] = scratchAges[gi];
          const cpuBase = cell * cpuStride;
          const gpuBase = gi * stride;
          for (let slot = 0; slot < stride; slot++) {
            arrays.state[cpuBase + slot] = scratchStates[gpuBase + slot];
          }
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
    for (const { x, y } of probeOrder) {
      const cell = grid.coordinateToIndex(x, y);
      if (this.imperativeTypes.has(arrays.types[cell])) {
        this.cpu.executeEvent(cell);
      }
    }

    const t5 = performance.now();
    // write corridor cells back; uploads are queue-ordered so no wait needed —
    // the next epoch's compute passes naturally execute after these writes land
    for (const corridor of corridors) {
      const rowLen = corridor.x1 - corridor.x0;
      for (let y = corridor.y0; y < corridor.y1; y++) {
        const typeRow = new Uint32Array(rowLen);
        const ageRow = new Uint32Array(rowLen);
        const stateRow = new Float32Array(rowLen * stride);
        for (let i = 0; i < rowLen; i++) {
          const x = corridor.x0 + i;
          const cell = grid.coordinateToIndex(x, y);
          typeRow[i] = arrays.types[cell];
          ageRow[i] = arrays.ages[cell];
          const cpuBase = cell * cpuStride;
          for (let slot = 0; slot < stride; slot++) {
            stateRow[i * stride + slot] = arrays.state[cpuBase + slot];
          }
        }
        const rowStart = y * this.width + corridor.x0;
        device.queue.writeBuffer(this.gpu.typesBuffer, rowStart * 4, typeRow);
        device.queue.writeBuffer(this.gpu.agesBuffer, rowStart * 4, ageRow);
        device.queue.writeBuffer(this.gpu.statesBuffer, rowStart * stride * 4, stateRow);
      }
    }

    const t6 = performance.now();
    const tm = this.epochTiming;
    tm.downloadCorridors += t3 - t2;
    tm.populate += t4 - t3; tm.sweep += t5 - t4; tm.writeback += t6 - t5; tm.epochs++;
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
