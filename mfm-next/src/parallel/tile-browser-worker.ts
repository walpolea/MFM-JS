import { Engine } from "../core/engine";
import type { GridArrays } from "../core/grid";
import type { ElementDefinition } from "../core/definition";
import { DEFAULT_PARALLEL_ELEMENTS } from "./defaultElements";
import { acquireAtomicLocks, boundaryLockIds, releaseAtomicLocks } from "./tileLocks";
import type { OwnedTile, TileGridLayout } from "./tileLocks";

const CONTROL_RUNNING = 0;
const CONTROL_PAUSED = 1;
const CONTROL_PROBES = 2;
const CONTROL_ACTIVE = 3;
const CONTROL_BOUNDARY = 4;
const CONTROL_SPINS = 5;
const CONTROL_TARGET_AER = 6;
const CONTROL_WAKEUP = 7;
const TARGET_AER_SCALE = 1000;

interface InitMessage {
  type: "init";
  width: number;
  height: number;
  seed: number;
  arrays: GridArrays;
  layout: TileGridLayout;
  locks: Int32Array;
  control: Int32Array;
  tileStats: Int32Array;
  controlBase: number;
  eventsPerSlice: number;
  targetAer?: number;
  tiles: OwnedTile[];
  elementModuleUrl?: string;
}

type WorkerMessage = InitMessage;

const scope = self as unknown as {
  onmessage: (event: MessageEvent<WorkerMessage>) => void;
  postMessage: (message: unknown) => void;
};

async function elementsFromModule(url?: string): Promise<readonly ElementDefinition[]> {
  if (!url) return DEFAULT_PARALLEL_ELEMENTS;
  const module = await import(/* @vite-ignore */ url);
  if (!Array.isArray(module.elements)) throw new Error(`Element module ${url} must export an elements array`);
  return module.elements;
}

function waitWhilePaused(control: Int32Array, base: number): void {
  if (Atomics.load(control, base + CONTROL_RUNNING) === 1) return;
  Atomics.store(control, base + CONTROL_PAUSED, 1);
  while (Atomics.load(control, base + CONTROL_RUNNING) === 0) {
    Atomics.wait(control, base + CONTROL_RUNNING, 0, 1);
  }
  Atomics.store(control, base + CONTROL_PAUSED, 0);
}


function readEncodedTargetAer(control: Int32Array, base: number): number {
  return Atomics.load(control, base + CONTROL_TARGET_AER);
}

function decodeTargetAer(encoded: number): number {
  return encoded < 0 ? Number.POSITIVE_INFINITY : encoded / TARGET_AER_SCALE;
}

function waitForControlChange(control: Int32Array, base: number, timeout: number = 10): void {
  const generation = Atomics.load(control, base + CONTROL_WAKEUP);
  Atomics.wait(control, base + CONTROL_WAKEUP, generation, timeout);
}

function sleepUntil(control: Int32Array, base: number, deadline: number, expectedTargetAer: number): void {
  for (;;) {
    const remaining = deadline - performance.now();
    if (remaining <= 0) return;
    if (Atomics.load(control, base + CONTROL_RUNNING) === 0) return;
    if (readEncodedTargetAer(control, base) !== expectedTargetAer) return;
    const generation = Atomics.load(control, base + CONTROL_WAKEUP);
    Atomics.wait(control, base + CONTROL_WAKEUP, generation, Math.min(remaining, 1));
  }
}

function runContinuousTileWorker(
  engine: Engine,
  locks: Int32Array,
  control: Int32Array,
  tileStats: Int32Array,
  controlBase: number,
  eventsPerSlice: number,
  tiles: readonly OwnedTile[],
  layout: TileGridLayout
): void {
  const lockIdScratch = new Int32Array(8);
  const localProbeCounts = new Uint32Array(tiles.length);
  const tileAreas = tiles.map((tile) => (tile.x1 - tile.x0) * (tile.y1 - tile.y0));
  const totalTileArea = tileAreas.reduce((sum, area) => sum + area, 0);
  let activeEncodedTargetAer: number | null = null;
  let nextSliceAt = 0;

  for (;;) {
    waitWhilePaused(control, controlBase);

    const encodedTargetAer = readEncodedTargetAer(control, controlBase);
    if (encodedTargetAer === 0) {
      activeEncodedTargetAer = null;
      waitForControlChange(control, controlBase);
      continue;
    }

    const targetAer = decodeTargetAer(encodedTargetAer);
    const targetRate = targetAer * totalTileArea;
    const paced = Number.isFinite(targetRate) && targetRate > 0;
    const sliceEvents = paced ? Math.max(1, Math.round(targetRate * 0.01)) : eventsPerSlice;
    const sliceMs = paced ? (sliceEvents / targetRate) * 1000 : 0;
    if (encodedTargetAer !== activeEncodedTargetAer) {
      activeEncodedTargetAer = encodedTargetAer;
      nextSliceAt = performance.now() + sliceMs;
    }

    let probes = 0;
    let activeEvents = 0;
    let boundaryEvents = 0;
    let spins = 0;

    for (let index = 0; index < sliceEvents; index++) {
      let localTileIndex = 0;
      if (tiles.length > 1) {
        let pick = engine.random.below(totalTileArea);
        while (pick >= tileAreas[localTileIndex]) pick -= tileAreas[localTileIndex++];
      }
      const tile = tiles[localTileIndex];
      const tileWidth = tile.x1 - tile.x0;
      const tileHeight = tile.y1 - tile.y0;
      const x = tile.x0 + engine.random.below(tileWidth);
      const y = tile.y0 + engine.random.below(tileHeight);
      const cell = engine.grid.coordinateToIndex(x, y);
      const dormant = engine.dormantByType[engine.grid.arrays.types[cell]] === 1;
      const lockCount = boundaryLockIds(layout, tile, x, y, 4, lockIdScratch);

      probes++;
      localProbeCounts[localTileIndex]++;
      if (!dormant) activeEvents++;
      if (lockCount === 0) {
        if (!dormant || !engine.skipDormant) engine.executeEvent(cell);
        continue;
      }

      boundaryEvents++;
      spins += acquireAtomicLocks(locks, lockIdScratch, lockCount);
      try {
        if (!dormant || !engine.skipDormant) engine.executeEvent(cell);
      } finally {
        releaseAtomicLocks(locks, lockIdScratch, lockCount);
      }
    }

    Atomics.add(control, controlBase + CONTROL_PROBES, probes);
    if (activeEvents) Atomics.add(control, controlBase + CONTROL_ACTIVE, activeEvents);
    if (boundaryEvents) Atomics.add(control, controlBase + CONTROL_BOUNDARY, boundaryEvents);
    if (spins) Atomics.add(control, controlBase + CONTROL_SPINS, spins);
    for (let tileIndex = 0; tileIndex < tiles.length; tileIndex++) {
      const count = localProbeCounts[tileIndex];
      if (!count) continue;
      Atomics.add(tileStats, tiles[tileIndex].id, count);
      localProbeCounts[tileIndex] = 0;
    }

    if (paced) {
      sleepUntil(control, controlBase, nextSliceAt, encodedTargetAer);
      const now = performance.now();
      nextSliceAt += sliceMs;
      if (nextSliceAt < now) nextSliceAt = now + sliceMs;
    }
  }
}

scope.onmessage = (event) => {
  const message = event.data;
  if (message.type !== "init") return;

  elementsFromModule(message.elementModuleUrl)
    .then((elements) => {
      const engine = new Engine({
        width: message.width,
        height: message.height,
        elements,
        seed: message.seed,
        arrays: message.arrays,
        initialize: false,
        activeOnly: false,
        skipDormant: true,
      });
      scope.postMessage({ type: "ready" });
      runContinuousTileWorker(
        engine,
        message.locks,
        message.control,
        message.tileStats,
        message.controlBase,
        message.eventsPerSlice,
        message.tiles,
        message.layout
      );
    })
    .catch((error) => {
      scope.postMessage({ type: "error", error: error instanceof Error ? error.message : String(error) });
    });
};
