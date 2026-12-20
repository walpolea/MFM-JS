import { performance } from "node:perf_hooks";
import { Worker } from "node:worker_threads";
import { fileURLToPath } from "node:url";
import { averageEventRate, createTileGridLayout, createTileLocks, DReg, Empty, Engine, Res, Sand, SandKernel, SandProgram, Water } from "../dist/mfm-next.js";

const width = Number(process.env.MFM_WIDTH ?? 1024);
const height = Number(process.env.MFM_HEIGHT ?? 512);
const workerCount = Number(process.env.MFM_WORKERS ?? 8);
const tileSize = Number(process.env.MFM_TILE_SIZE ?? 128);
const eventsPerTile = Number(process.env.MFM_EVENTS_PER_TILE ?? 8192);
const rounds = Number(process.env.MFM_ROUNDS ?? 20);

function fillSparse(engine, element, every = 20) {
  for (let y = 0; y < engine.height; y++) {
    for (let x = 0; x < engine.width; x++) {
      if ((x + y) % every === 0) engine.paint(x, y, element);
    }
  }
}

function fillDense(engine, element) {
  for (let y = 0; y < engine.height; y++) {
    for (let x = 0; x < engine.width; x++) {
      if (y < engine.height * 0.6) engine.paint(x, y, element);
    }
  }
}

function runWorker(worker, message) {
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      worker.off("message", onMessage);
      worker.off("error", onError);
    };
    const onMessage = (response) => {
      cleanup();
      resolve(response);
    };
    const onError = (error) => {
      cleanup();
      reject(error);
    };
    worker.on("message", onMessage);
    worker.on("error", onError);
    worker.postMessage(message);
  });
}

const activeElement = process.env.MFM_ELEMENT === "kernel" ? SandKernel : process.env.MFM_ELEMENT === "program" ? SandProgram : Sand;
const engine = new Engine({
  width,
  height,
  elements: [Empty, activeElement, Res, DReg, Water],
  seed: 0xdecafbad,
  shared: true,
  activeOnly: false,
});
process.env.MFM_FILL === "sparse" ? fillSparse(engine, activeElement) : fillDense(engine, activeElement);

function countType(type) {
  let count = 0;
  const typeId = engine.resolve(type);
  for (const cell of engine.grid.centers) if (engine.grid.arrays.types[cell] === typeId) count++;
  return count;
}

const initialElementCount = countType(activeElement);
const layout = createTileGridLayout(width, height, tileSize);
const locks = createTileLocks(layout, true);
const assignments = Array.from({ length: workerCount }, () => []);
layout.tiles.forEach((tile, index) => assignments[index % workerCount].push(tile));
const workerUrl = fileURLToPath(new URL("./tile-worker.mjs", import.meta.url));
const workers = assignments.map((tiles, index) =>
  new Worker(workerUrl, {
    workerData: {
      width,
      height,
      arrays: engine.grid.arrays,
      seed: 0xdecafbad + index * 101,
      element: process.env.MFM_ELEMENT ?? (process.env.MFM_KERNEL === "1" ? "program" : "high-level"),
      layout,
      locks,
      tiles,
    },
  })
);

await new Promise((resolve) => setTimeout(resolve, 100));

let probes = 0;
let activeEvents = 0;
let boundaryEvents = 0;
let spins = 0;
const start = performance.now();
for (let round = 0; round < rounds; round++) {
  const responses = await Promise.all(workers.map((worker) => runWorker(worker, { epoch: round, eventsPerTile })));
  probes += responses.reduce((sum, response) => sum + response.probes, 0);
  activeEvents += responses.reduce((sum, response) => sum + response.activeEvents, 0);
  boundaryEvents += responses.reduce((sum, response) => sum + response.boundaryEvents, 0);
  spins += responses.reduce((sum, response) => sum + response.spins, 0);
}
const elapsed = performance.now() - start;
const finalElementCount = countType(activeElement);
console.log(
  `tile-locked ${process.env.MFM_FILL ?? "dense"} sand ${width}x${height}: ${(probes / elapsed / 1000).toFixed(2)}M probes/s, ${(activeEvents / elapsed / 1000).toFixed(2)}M active-events/s across ${workerCount} workers, AER ${averageEventRate(probes, width * height, elapsed).toFixed(1)}/site/s`
);
console.log(`boundary executions ${((boundaryEvents / Math.max(1, probes)) * 100).toFixed(1)}%, lock spins/probe ${(spins / Math.max(1, probes)).toFixed(3)}`);
console.log(`type conservation: ${initialElementCount} -> ${finalElementCount} ${initialElementCount === finalElementCount ? "ok" : "FAILED"}`);

await Promise.all(workers.map((worker) => worker.terminate()));
if (initialElementCount !== finalElementCount) process.exitCode = 1;
