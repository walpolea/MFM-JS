import { Engine } from "../core/engine";
import { gridArraysAreShared } from "../core/grid";
import { assignTilesToWorkers, createTileGridLayout, createTileLocks, OwnedTile, TileGridLayout } from "./tileLocks";

export interface TileWorkerStats {
  readonly probes: number;
  readonly activeEvents: number;
  readonly boundaryEvents: number;
  readonly spins: number;
}

export interface BrowserTileParallelEngineOptions {
  readonly engine: Engine;
  readonly workerCount?: number;
  readonly tileSize?: number;
  readonly tileWidth?: number;
  readonly tileHeight?: number;
  readonly eventsPerSlice?: number;
  readonly targetAer?: number;
  readonly elementModuleUrl?: string;
  readonly workerFactory?: () => Worker;
}

interface WorkerResponse {
  readonly type: string;
  readonly error?: string;
}

const CONTROL_STRIDE = 8;
const CONTROL_RUNNING = 0;
const CONTROL_PAUSED = 1;
const CONTROL_PROBES = 2;
const CONTROL_ACTIVE = 3;
const CONTROL_BOUNDARY = 4;
const CONTROL_SPINS = 5;
const CONTROL_TARGET_AER = 6;
const CONTROL_WAKEUP = 7;
const TARGET_AER_SCALE = 1000;

function normalizeTargetAer(targetAer: number): number {
  if (targetAer === Number.POSITIVE_INFINITY) return targetAer;
  if (!Number.isFinite(targetAer) || targetAer < 0) throw new Error(`Invalid target AER ${targetAer}; use 0, a positive finite rate, or Infinity`);
  return targetAer;
}

function encodeTargetAer(targetAer: number): number {
  if (!Number.isFinite(targetAer)) return -1;
  if (targetAer === 0) return 0;
  return Math.max(1, Math.min(2_000_000_000, Math.round(targetAer * TARGET_AER_SCALE)));
}

function createControlArray(workerCount: number, targetAer: number): Int32Array {
  if (typeof SharedArrayBuffer === "undefined") throw new Error("SharedArrayBuffer is required for continuous tile workers");
  const control = new Int32Array(new SharedArrayBuffer(workerCount * CONTROL_STRIDE * 4));
  const encodedTargetAer = encodeTargetAer(targetAer);
  for (let worker = 0; worker < workerCount; worker++) {
    const base = worker * CONTROL_STRIDE;
    Atomics.store(control, base + CONTROL_RUNNING, 1);
    Atomics.store(control, base + CONTROL_TARGET_AER, encodedTargetAer);
  }
  return control;
}

function signalControlChanged(control: Int32Array, workerIndex: number): void {
  const wakeupIndex = controlBase(workerIndex) + CONTROL_WAKEUP;
  Atomics.add(control, wakeupIndex, 1);
  Atomics.notify(control, wakeupIndex);
}

function requestWorker(worker: Worker, message: unknown, expectedType: string): Promise<WorkerResponse> {
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      worker.removeEventListener("message", onMessage);
      worker.removeEventListener("error", onError);
    };
    const onMessage = (event: MessageEvent<WorkerResponse>) => {
      if (event.data.type === "error") {
        cleanup();
        reject(new Error(event.data.error ?? "Tile worker failed"));
        return;
      }
      if (event.data.type !== expectedType) return;
      cleanup();
      resolve(event.data);
    };
    const onError = (event: ErrorEvent) => {
      cleanup();
      reject(event.error ?? new Error(event.message));
    };
    worker.addEventListener("message", onMessage);
    worker.addEventListener("error", onError);
    worker.postMessage(message);
  });
}

function controlBase(workerIndex: number): number {
  return workerIndex * CONTROL_STRIDE;
}

export class BrowserTileParallelEngine {
  readonly engine: Engine;
  readonly workerCount: number;
  readonly tileSize: number;
  readonly tileWidth: number;
  readonly tileHeight: number;
  readonly eventsPerSlice: number;
  readonly workers: Worker[] = [];
  readonly layout: TileGridLayout;
  readonly locks: Int32Array;
  readonly control: Int32Array;
  readonly tileStats: Int32Array;

  private readonly elementModuleUrl?: string;
  private readonly workerFactory?: () => Worker;
  private readonly mutationQueue: Array<(engine: Engine) => void> = [];
  private flushTask: Promise<void> = Promise.resolve();
  private running: boolean = true;
  private currentTargetAer: number;

  constructor(options: BrowserTileParallelEngineOptions) {
    if (!gridArraysAreShared(options.engine.grid.arrays)) {
      throw new Error("BrowserTileParallelEngine requires an Engine created with shared: true");
    }
    this.engine = options.engine;
    const hardwareConcurrency = globalThis.navigator?.hardwareConcurrency ?? 2;
    const fallbackTileSize = options.tileSize ?? options.tileWidth ?? 128;
    this.tileWidth = options.tileWidth ?? fallbackTileSize;
    this.tileHeight = options.tileHeight ?? fallbackTileSize;
    this.tileSize = this.tileWidth;
    this.eventsPerSlice = options.eventsPerSlice ?? 512;
    this.currentTargetAer = normalizeTargetAer(options.targetAer ?? Number.POSITIVE_INFINITY);
    this.elementModuleUrl = options.elementModuleUrl;
    this.workerFactory = options.workerFactory;
    this.layout = createTileGridLayout(this.engine.width, this.engine.height, this.tileWidth, this.tileHeight);
    this.workerCount = Math.min(options.workerCount ?? Math.max(1, Math.min(4, hardwareConcurrency - 1)), this.layout.tiles.length);
    this.locks = createTileLocks(this.layout, true);
    this.control = createControlArray(this.workerCount, this.currentTargetAer);
    if (typeof SharedArrayBuffer === "undefined") throw new Error("SharedArrayBuffer is required for tile statistics");
    this.tileStats = new Int32Array(new SharedArrayBuffer(this.layout.tiles.length * 4));
  }

  async init(): Promise<void> {
    if (this.workers.length) return;

    const factory =
      this.workerFactory ??
      (() => new Worker(new URL("./tile-browser-worker.ts", import.meta.url), { type: "module" }));
    const assignments: OwnedTile[][] = assignTilesToWorkers(this.layout, this.workerCount);

    await Promise.all(
      assignments.map((tiles, index) => {
        const worker = factory();
        this.workers.push(worker);
        return requestWorker(
          worker,
          {
            type: "init",
            width: this.engine.width,
            height: this.engine.height,
            seed: 0x9e3779b9 + index * 101,
            arrays: this.engine.grid.arrays,
            layout: this.layout,
            locks: this.locks,
            control: this.control,
            tileStats: this.tileStats,
            controlBase: controlBase(index),
            eventsPerSlice: this.eventsPerSlice,
            targetAer: this.targetAer,
            tiles,
            elementModuleUrl: this.elementModuleUrl,
          },
          "ready"
        );
      })
    );
  }

  get targetAer(): number {
    return this.currentTargetAer;
  }

  setTargetAer(targetAer: number): void {
    this.currentTargetAer = normalizeTargetAer(targetAer);
    const encodedTargetAer = encodeTargetAer(this.currentTargetAer);
    for (let index = 0; index < this.workerCount; index++) {
      Atomics.store(this.control, controlBase(index) + CONTROL_TARGET_AER, encodedTargetAer);
      signalControlChanged(this.control, index);
    }
  }

  queueMutation(mutator: (engine: Engine) => void): void {
    this.mutationQueue.push(mutator);
  }

  async flushMutations(): Promise<void> {
    this.flushTask = this.flushTask.then(() => this.flushMutationsExclusive());
    await this.flushTask;
  }

  private async flushMutationsExclusive(): Promise<void> {
    if (!this.mutationQueue.length) return;
    const wasRunning = this.running;
    if (wasRunning) await this.pause();
    try {
      while (this.mutationQueue.length) this.mutationQueue.shift()?.(this.engine);
    } finally {
      if (wasRunning) this.resume();
    }
  }

  async pause(): Promise<void> {
    this.running = false;
    for (let index = 0; index < this.workerCount; index++) {
      Atomics.store(this.control, controlBase(index) + CONTROL_RUNNING, 0);
      signalControlChanged(this.control, index);
    }
    await Promise.all(
      Array.from({ length: this.workerCount }, async (_, index) => {
        const pausedIndex = controlBase(index) + CONTROL_PAUSED;
        while (Atomics.load(this.control, pausedIndex) === 0) {
          await new Promise((resolve) => setTimeout(resolve, 1));
        }
      })
    );
  }

  resume(): void {
    this.running = true;
    for (let index = 0; index < this.workerCount; index++) {
      const runningIndex = controlBase(index) + CONTROL_RUNNING;
      Atomics.store(this.control, runningIndex, 1);
      Atomics.notify(this.control, runningIndex);
      signalControlChanged(this.control, index);
    }
  }

  async setRunning(running: boolean): Promise<void> {
    if (running) this.resume();
    else await this.pause();
  }

  sampleStats(): TileWorkerStats {
    let probes = 0;
    let activeEvents = 0;
    let boundaryEvents = 0;
    let spins = 0;
    for (let index = 0; index < this.workerCount; index++) {
      const base = controlBase(index);
      probes += Atomics.load(this.control, base + CONTROL_PROBES) >>> 0;
      activeEvents += Atomics.load(this.control, base + CONTROL_ACTIVE) >>> 0;
      boundaryEvents += Atomics.load(this.control, base + CONTROL_BOUNDARY) >>> 0;
      spins += Atomics.load(this.control, base + CONTROL_SPINS) >>> 0;
    }
    return { probes, activeEvents, boundaryEvents, spins };
  }


  sampleTileProbes(): Uint32Array {
    const counts = new Uint32Array(this.layout.tiles.length);
    for (let index = 0; index < counts.length; index++) counts[index] = Atomics.load(this.tileStats, index) >>> 0;
    return counts;
  }

  terminate(): void {
    for (const worker of this.workers) worker.terminate();
    this.workers.length = 0;
  }
}
