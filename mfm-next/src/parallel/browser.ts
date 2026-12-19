import { Engine } from "../core/engine";
import { gridArraysAreShared } from "../core/grid";
import { ActiveBlock, createDisjointBlockPlan } from "./partition";

export interface ParallelEpochResult {
  readonly epoch: number;
  readonly probes: number;
  readonly activeEvents: number;
  readonly blocks: number;
}

export type ParallelCenterSelection = "site-probes" | "active-dynamic";

export interface BrowserParallelEngineOptions {
  readonly engine: Engine;
  readonly workerCount?: number;
  readonly blockSize?: number;
  readonly eventsPerBlock?: number;
  readonly elementModuleUrl?: string;
  readonly centerSelection?: ParallelCenterSelection;
  readonly phaseSeed?: number;
  readonly workerFactory?: () => Worker;
}

interface WorkerResponse {
  readonly type: string;
  readonly epoch?: number;
  readonly executed?: number;
  readonly activeEvents?: number;
  readonly error?: string;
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
        reject(new Error(event.data.error ?? "Parallel worker failed"));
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

export class BrowserParallelEngine {
  readonly engine: Engine;
  readonly workerCount: number;
  readonly blockSize: number;
  readonly eventsPerBlock: number;
  readonly workers: Worker[] = [];
  epoch: number = 0;

  private readonly elementModuleUrl?: string;
  private readonly centerSelection: ParallelCenterSelection;
  private readonly phaseSeed: number;
  private readonly workerFactory?: () => Worker;
  private readonly mutationQueue: Array<(engine: Engine) => void> = [];
  private stepping: boolean = false;

  constructor(options: BrowserParallelEngineOptions) {
    if (!gridArraysAreShared(options.engine.grid.arrays)) {
      throw new Error("BrowserParallelEngine requires an Engine created with shared: true");
    }
    this.engine = options.engine;
    const hardwareConcurrency = globalThis.navigator?.hardwareConcurrency ?? 2;
    this.workerCount = options.workerCount ?? Math.max(1, Math.min(4, hardwareConcurrency - 1));
    this.blockSize = options.blockSize ?? 32;
    this.eventsPerBlock = options.eventsPerBlock ?? this.blockSize * this.blockSize;
    this.elementModuleUrl = options.elementModuleUrl;
    this.centerSelection = options.centerSelection ?? "site-probes";
    this.phaseSeed = options.phaseSeed ?? 0x6d2b79f5;
    this.workerFactory = options.workerFactory;
  }

  async init(): Promise<void> {
    if (this.workers.length) return;

    const factory =
      this.workerFactory ??
      (() => new Worker(new URL("./browser-worker.ts", import.meta.url), { type: "module" }));

    const initializers: Promise<WorkerResponse>[] = [];
    for (let index = 0; index < this.workerCount; index++) {
      const worker = factory();
      this.workers.push(worker);
      initializers.push(
        requestWorker(
          worker,
          {
            type: "init",
            width: this.engine.width,
            height: this.engine.height,
            seed: 0x9e3779b9 + index * 101,
            arrays: this.engine.grid.arrays,
            elementModuleUrl: this.elementModuleUrl,
            centerSelection: this.centerSelection,
          },
          "ready"
        )
      );
    }

    await Promise.all(initializers);
  }

  queueMutation(mutator: (engine: Engine) => void): void {
    this.mutationQueue.push(mutator);
  }

  flushMutations(): void {
    if (this.stepping) throw new Error("Cannot flush mutations while a parallel epoch is running");
    this.applyQueuedMutations();
  }

  private applyQueuedMutations(): void {
    while (this.mutationQueue.length) this.mutationQueue.shift()?.(this.engine);
  }

  async stepEpoch(eventsPerBlock: number = this.eventsPerBlock): Promise<ParallelEpochResult> {
    if (this.stepping) throw new Error("BrowserParallelEngine does not support concurrent stepEpoch calls");
    if (!this.workers.length) await this.init();
    this.stepping = true;
    try {
      this.applyQueuedMutations();

      const epoch = this.epoch++;
      const plan = createDisjointBlockPlan(this.engine.width, this.engine.height, epoch, this.blockSize, 4, this.phaseSeed);
      const assignments: ActiveBlock[][] = Array.from({ length: this.workers.length }, () => []);
      plan.blocks.forEach((block, index) => assignments[index % this.workers.length].push(block));

      const responses = await Promise.all(
        this.workers.map((worker, index) =>
          requestWorker(
            worker,
            {
              type: "step",
              epoch,
              eventsPerBlock,
              blocks: assignments[index],
            },
            "done"
          )
        )
      );

      const result = {
        epoch,
        probes: responses.reduce((sum, response) => sum + (response.executed ?? 0), 0),
        activeEvents: responses.reduce((sum, response) => sum + (response.activeEvents ?? 0), 0),
        blocks: plan.blocks.length,
      };
      this.applyQueuedMutations();
      return result;
    } finally {
      this.stepping = false;
    }
  }

  terminate(): void {
    for (const worker of this.workers) worker.terminate();
    this.workers.length = 0;
  }
}
