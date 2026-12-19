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
const totalTileArea = tileAreas.reduce((sum, area) => sum + area, 0);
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
    const lockCount = boundaryLockIds(layout, tile, x, y, radius, lockIdScratch);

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
