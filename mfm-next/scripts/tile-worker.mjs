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

const radius = 4;
const lockIdScratch = new Int32Array(8);
const tiles = workerData.tiles;
const layout = workerData.layout;
const locks = workerData.locks;

parentPort.on("message", (message) => {
  let probes = 0;
  let activeEvents = 0;
  let boundaryEvents = 0;
  let spins = 0;

  for (const tile of tiles) {
    const tileWidth = tile.x1 - tile.x0;
    const tileHeight = tile.y1 - tile.y0;
    for (let index = 0; index < message.eventsPerTile; index++) {
      const x = tile.x0 + engine.random.below(tileWidth);
      const y = tile.y0 + engine.random.below(tileHeight);
      const cell = engine.grid.coordinateToIndex(x, y);
      const dormant = engine.dormantByType[engine.grid.arrays.types[cell]] === 1;
      const lockCount = boundaryLockIds(layout, tile, x, y, radius, lockIdScratch);

      probes++;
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
  }

  parentPort.postMessage({ epoch: message.epoch, probes, activeEvents, boundaryEvents, spins });
});
