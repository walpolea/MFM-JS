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
const totalTileArea = tileAreas.reduce((sum, area) => sum + area, 0);
const random = engine.random;
const grid = engine.grid;
const types = grid.arrays.types;
const dormantByType = engine.dormantByType;
const skipDormant = engine.skipDormant;
const paddedWidth = grid.paddedWidth;
const gridRadius = grid.radius;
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
    let localTileIndex = 0;
    let pick = random.below(totalTileArea);
    while (pick >= tileAreas[localTileIndex]) pick -= tileAreas[localTileIndex++];
    const tile = tiles[localTileIndex];
    const tileWidth = tileWidths[localTileIndex];
    const tileWidthShift = tileWidthShifts[localTileIndex];
    const localX = tileWidthShift >= 0 ? pick & (tileWidth - 1) : pick % tileWidth;
    const localY = tileWidthShift >= 0 ? pick >>> tileWidthShift : Math.floor(pick / tileWidth);
    const x = tileX0s[localTileIndex] + localX;
    const y = tileY0s[localTileIndex] + localY;
    const cell = (y + gridRadius) * paddedWidth + x + gridRadius;
    const dormant = dormantByType[types[cell]] === 1;
    const executes = !dormant || !skipDormant;

    probes++;
    localProbeCounts[localTileIndex]++;
    if (!dormant) activeEvents++;
    if (!executes) continue;

    const lockCount = boundaryLockIds(layout, tile, x, y, radius, lockIdScratch);
    if (lockCount === 0) {
      engine.executeEvent(cell);
      continue;
    }

    boundaryEvents++;
    spins += acquireAtomicLocks(locks, lockIdScratch, lockCount);
    try {
      engine.executeEvent(cell);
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
