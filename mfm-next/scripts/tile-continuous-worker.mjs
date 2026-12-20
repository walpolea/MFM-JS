import { parentPort, workerData } from "node:worker_threads";
import { acquireAtomicLocks, boundaryLockIds, DReg, Empty, Engine, releaseAtomicLocks, Res, Sand, SandKernel, SandProgram, Water } from "../dist/mfm-next.js";

const CONTROL_RUNNING = 0;
const CONTROL_PAUSED = 1;
const CONTROL_PROBES = 2;
const CONTROL_ACTIVE = 3;
const CONTROL_BOUNDARY = 4;
const CONTROL_SPINS = 5;
const CONTROL_PACING = 7;

const engine = new Engine({
  width: workerData.width,
  height: workerData.height,
  elements: [Empty, workerData.element === "kernel" ? SandKernel : workerData.element === "program" ? SandProgram : Sand, Res, DReg, Water],
  seed: workerData.seed,
  arrays: workerData.arrays,
  initialize: false,
  activeOnly: false,
  skipDormant: true,
});

const radius = 4;
const lockIdScratch = new Int32Array(8);
const localProbeCounts = new Uint32Array(workerData.tiles.length);
const tiles = workerData.tiles;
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
const layout = workerData.layout;
const locks = workerData.locks;
const control = workerData.control;
const tileStats = workerData.tileStats;
const base = workerData.controlBase;
const targetRate = (workerData.targetAer ?? 0) * totalTileArea;
const paced = targetRate > 0;
const eventsPerSlice = paced ? Math.max(1, Math.round(targetRate * 0.01)) : workerData.eventsPerSlice;
const sliceMs = paced ? (eventsPerSlice / targetRate) * 1000 : 0;
let nextSliceAt = performance.now() + sliceMs;
let centerRandomState = random.state;

function sleepUntil(deadline) {
  for (;;) {
    const remaining = deadline - performance.now();
    if (remaining <= 0) return;
    if (Atomics.load(control, base + CONTROL_RUNNING) === 0) return;
    Atomics.wait(control, base + CONTROL_PACING, 0, Math.min(remaining, 1));
  }
}

function waitWhilePaused() {
  if (Atomics.load(control, base + CONTROL_RUNNING) === 1) return;
  Atomics.store(control, base + CONTROL_PAUSED, 1);
  while (Atomics.load(control, base + CONTROL_RUNNING) === 0) Atomics.wait(control, base + CONTROL_RUNNING, 0, 1);
  Atomics.store(control, base + CONTROL_PAUSED, 0);
}

parentPort.postMessage({ type: "ready" });

for (;;) {
  waitWhilePaused();

  let probes = 0;
  let activeEvents = 0;
  let boundaryEvents = 0;
  let spins = 0;

  for (let index = 0; index < eventsPerSlice; index++) {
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

  Atomics.add(control, base + CONTROL_PROBES, probes);
  if (activeEvents) Atomics.add(control, base + CONTROL_ACTIVE, activeEvents);
  if (boundaryEvents) Atomics.add(control, base + CONTROL_BOUNDARY, boundaryEvents);
  if (spins) Atomics.add(control, base + CONTROL_SPINS, spins);
  for (let tileIndex = 0; tileIndex < tiles.length; tileIndex++) {
    const count = localProbeCounts[tileIndex];
    if (!count) continue;
    Atomics.add(tileStats, tiles[tileIndex].id, count);
    localProbeCounts[tileIndex] = 0;
  }

  if (paced) {
    sleepUntil(nextSliceAt);
    const now = performance.now();
    nextSliceAt += sliceMs;
    if (nextSliceAt < now) nextSliceAt = now + sliceMs;
  }
}
