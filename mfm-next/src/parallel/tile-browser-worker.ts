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
  const tileWidths = Int32Array.from(tiles, (tile) => tile.x1 - tile.x0);
  const tileWidthShifts = Int32Array.from(tileWidths, (width) => (width & (width - 1)) === 0 ? 31 - Math.clz32(width) : -1);
  const tileX0s = Int32Array.from(tiles, (tile) => tile.x0);
  const tileY0s = Int32Array.from(tiles, (tile) => tile.y0);
  const tileX1s = Int32Array.from(tiles, (tile) => tile.x1);
  const tileY1s = Int32Array.from(tiles, (tile) => tile.y1);
  const tileHeights = Int32Array.from(tiles, (tile) => tile.y1 - tile.y0);
  const totalTileArea = tileAreas.reduce((sum, area) => sum + area, 0);
  const random = engine.random;
  const grid = engine.grid;
  const types = grid.arrays.types;
  const dormantByType = engine.dormantByType;
  const skipDormant = engine.skipDormant;
  const paddedWidth = grid.paddedWidth;
  const gridRadius = grid.radius;
  const tileCellBases = Int32Array.from(tiles, (tile) => (tile.y0 + gridRadius) * paddedWidth + tile.x0 + gridRadius);
  const uniformTileArea = tileAreas.every((area) => area === tileAreas[0]) ? tileAreas[0] : 0;
  const uniformTileAreaShift = uniformTileArea > 0 && (uniformTileArea & (uniformTileArea - 1)) === 0 ? 31 - Math.clz32(uniformTileArea) : -1;
  const totalTileAreaShift = (totalTileArea & (totalTileArea - 1)) === 0 ? 31 - Math.clz32(totalTileArea) : -1;
  const maxAccessRadius = engine.registry.maxAccessRadius;
  const guardByType = Int32Array.from(engine.registry.elements, (element) => element.accessRadius + maxAccessRadius);
  let centerRandomState = random.state;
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
      let randomBits = centerRandomState;
      randomBits ^= randomBits << 13;
      randomBits ^= randomBits >>> 17;
      randomBits ^= randomBits << 5;
      centerRandomState = randomBits >>> 0;
      let pick = totalTileAreaShift > 0 ? centerRandomState >>> (32 - totalTileAreaShift) : totalTileAreaShift === 0 ? 0 : Math.floor((centerRandomState / 4294967296) * totalTileArea);
      let localTileIndex = 0;
      if (uniformTileAreaShift >= 0) {
        localTileIndex = pick >>> uniformTileAreaShift;
        pick &= uniformTileArea - 1;
      } else if (uniformTileArea > 0) {
        localTileIndex = Math.floor(pick / uniformTileArea);
        pick -= localTileIndex * uniformTileArea;
      } else {
        while (pick >= tileAreas[localTileIndex]) pick -= tileAreas[localTileIndex++];
      }
      const tileWidth = tileWidths[localTileIndex];
      const tileWidthShift = tileWidthShifts[localTileIndex];
      const localX = tileWidthShift >= 0 ? pick & (tileWidth - 1) : pick % tileWidth;
      const localY = tileWidthShift >= 0 ? pick >>> tileWidthShift : Math.floor(pick / tileWidth);
      const cell = tileCellBases[localTileIndex] + localY * paddedWidth + localX;
      const probeType = types[cell];
      const dormant = dormantByType[probeType] === 1;
      const executes = !dormant || !skipDormant;

      probes++;
      localProbeCounts[localTileIndex]++;
      if (!dormant) activeEvents++;
      if (!executes) continue;

      const interiorGuard = guardByType[probeType];
      const nearVerticalBoundary =
        (localX < interiorGuard && tileX0s[localTileIndex] > 0) ||
        (tileWidth - 1 - localX < interiorGuard && tileX1s[localTileIndex] < layout.width);
      const nearHorizontalBoundary =
        (localY < interiorGuard && tileY0s[localTileIndex] > 0) ||
        (tileHeights[localTileIndex] - 1 - localY < interiorGuard && tileY1s[localTileIndex] < layout.height);

      if (!nearVerticalBoundary && !nearHorizontalBoundary) {
        random.state = centerRandomState;
        engine.executeEvent(cell);
        centerRandomState = random.state;
        continue;
      }

      const x = tileX0s[localTileIndex] + localX;
      const y = tileY0s[localTileIndex] + localY;
      const lockCount = boundaryLockIds(layout, tiles[localTileIndex], x, y, maxAccessRadius, lockIdScratch);
      if (lockCount === 0) {
        random.state = centerRandomState;
        engine.executeEvent(cell);
        centerRandomState = random.state;
        continue;
      }

      boundaryEvents++;
      spins += acquireAtomicLocks(locks, lockIdScratch, lockCount);
      try {
        random.state = centerRandomState;
        engine.executeEvent(cell);
        centerRandomState = random.state;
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
