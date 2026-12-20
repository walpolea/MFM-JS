import { parentPort, workerData } from "node:worker_threads";
import { acquireAtomicLocks, boundaryLockIds, DReg, Empty, Engine, releaseAtomicLocks, Res, Sand, SandKernel, SandProgram, Water } from "../dist/mfm-next.js";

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

const radius = engine.registry.maxAccessRadius;
const lockIdScratch = new Int32Array(8);
const tiles = workerData.tiles;
const tileWidths = Int32Array.from(tiles, (tile) => tile.x1 - tile.x0);
const tileWidthShifts = Int32Array.from(tileWidths, (width) => (width & (width - 1)) === 0 ? 31 - Math.clz32(width) : -1);
const layout = workerData.layout;
const locks = workerData.locks;
const random = engine.random;
const grid = engine.grid;
const types = grid.arrays.types;
const dormantByType = engine.dormantByType;
const skipDormant = engine.skipDormant;
const paddedWidth = grid.paddedWidth;
const gridRadius = grid.radius;

parentPort.on("message", (message) => {
  let probes = 0;
  let activeEvents = 0;
  let boundaryEvents = 0;
  let spins = 0;

  for (let tileIndex = 0; tileIndex < tiles.length; tileIndex++) {
    const tile = tiles[tileIndex];
    const tileWidth = tileWidths[tileIndex];
    const tileWidthShift = tileWidthShifts[tileIndex];
    const tileHeight = tile.y1 - tile.y0;
    const tileArea = tileWidth * tileHeight;
    for (let index = 0; index < message.eventsPerTile; index++) {
      const pick = random.below(tileArea);
      const localX = tileWidthShift >= 0 ? pick & (tileWidth - 1) : pick % tileWidth;
      const localY = tileWidthShift >= 0 ? pick >>> tileWidthShift : Math.floor(pick / tileWidth);
      const x = tile.x0 + localX;
      const y = tile.y0 + localY;
      const cell = (y + gridRadius) * paddedWidth + x + gridRadius;
      const dormant = dormantByType[types[cell]] === 1;
      const executes = !dormant || !skipDormant;

      probes++;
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
  }

  parentPort.postMessage({ epoch: message.epoch, probes, activeEvents, boundaryEvents, spins });
});
