import { performance } from "node:perf_hooks";
import { Worker } from "node:worker_threads";
import { fileURLToPath } from "node:url";
import { assignTilesToWorkers, averageEventRate, createTileGridLayout, createTileLocks, DReg, Empty, Engine, Res, Sand, SandKernel, SandProgram, Water } from "../dist/mfm-next.js";

const CONTROL_STRIDE = 8;
const CONTROL_RUNNING = 0;
const CONTROL_PAUSED = 1;
const CONTROL_PROBES = 2;
const CONTROL_ACTIVE = 3;
const CONTROL_BOUNDARY = 4;
const CONTROL_SPINS = 5;

const width = Number(process.env.MFM_WIDTH ?? 1024);
const height = Number(process.env.MFM_HEIGHT ?? 512);
const requestedWorkerCount = Number(process.env.MFM_WORKERS ?? 8);
const tileSize = Number(process.env.MFM_TILE_SIZE ?? 128);
const eventsPerSlice = Number(process.env.MFM_EVENTS_PER_SLICE ?? 512);
const targetAer = Number(process.env.MFM_TARGET_AER ?? 0);
const durationMs = Number(process.env.MFM_DURATION_MS ?? 3000);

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

function countType(engine, type) {
  let count = 0;
  const typeId = engine.resolve(type);
  for (const cell of engine.grid.centers) if (engine.grid.arrays.types[cell] === typeId) count++;
  return count;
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
const initialElementCount = countType(engine, activeElement);

const layout = createTileGridLayout(width, height, tileSize);
const workerCount = Math.min(requestedWorkerCount, layout.tiles.length);
const locks = createTileLocks(layout, true);
const control = new Int32Array(new SharedArrayBuffer(workerCount * CONTROL_STRIDE * 4));
const tileStats = new Int32Array(new SharedArrayBuffer(layout.tiles.length * 4));
for (let worker = 0; worker < workerCount; worker++) Atomics.store(control, worker * CONTROL_STRIDE + CONTROL_RUNNING, 1);

const assignments = assignTilesToWorkers(layout, workerCount);
const workerUrl = fileURLToPath(new URL("./tile-continuous-worker.mjs", import.meta.url));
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
      control,
      tileStats,
      controlBase: index * CONTROL_STRIDE,
      eventsPerSlice,
      targetAer,
      tiles,
    },
  })
);

await Promise.all(workers.map((worker) => new Promise((resolve, reject) => {
  worker.once("message", resolve);
  worker.once("error", reject);
})));

function sampleControl() {
  const result = { probes: 0, activeEvents: 0, boundaryEvents: 0, spins: 0 };
  for (let worker = 0; worker < workerCount; worker++) {
    const base = worker * CONTROL_STRIDE;
    result.probes += Atomics.load(control, base + CONTROL_PROBES) >>> 0;
    result.activeEvents += Atomics.load(control, base + CONTROL_ACTIVE) >>> 0;
    result.boundaryEvents += Atomics.load(control, base + CONTROL_BOUNDARY) >>> 0;
    result.spins += Atomics.load(control, base + CONTROL_SPINS) >>> 0;
  }
  return result;
}

function sampleTiles() {
  return Uint32Array.from({ length: layout.tiles.length }, (_, index) => Atomics.load(tileStats, index) >>> 0);
}

await new Promise((resolve) => setTimeout(resolve, 250));
const before = sampleControl();
const beforeTiles = sampleTiles();
const start = performance.now();
await new Promise((resolve) => setTimeout(resolve, durationMs));
const elapsed = performance.now() - start;
const after = sampleControl();
const afterTiles = sampleTiles();

for (let worker = 0; worker < workerCount; worker++) Atomics.store(control, worker * CONTROL_STRIDE + CONTROL_RUNNING, 0);
await Promise.all(
  Array.from({ length: workerCount }, async (_, worker) => {
    const pausedIndex = worker * CONTROL_STRIDE + CONTROL_PAUSED;
    while (Atomics.load(control, pausedIndex) === 0) await new Promise((resolve) => setTimeout(resolve, 1));
  })
);

const probes = (after.probes - before.probes) >>> 0;
const activeEvents = (after.activeEvents - before.activeEvents) >>> 0;
const boundaryEvents = (after.boundaryEvents - before.boundaryEvents) >>> 0;
const spins = (after.spins - before.spins) >>> 0;
let minimumTileAer = Infinity;
let maximumTileAer = 0;
for (const tile of layout.tiles) {
  const tileProbes = (afterTiles[tile.id] - beforeTiles[tile.id]) >>> 0;
  const tileAer = averageEventRate(tileProbes, (tile.x1 - tile.x0) * (tile.y1 - tile.y0), elapsed);
  minimumTileAer = Math.min(minimumTileAer, tileAer);
  maximumTileAer = Math.max(maximumTileAer, tileAer);
}
const finalElementCount = countType(engine, activeElement);

console.log(
  `continuous-tile ${process.env.MFM_FILL ?? "dense"} sand ${width}x${height}: ${(probes / elapsed / 1000).toFixed(2)}M probes/s, ${(activeEvents / elapsed / 1000).toFixed(2)}M active-events/s across ${workerCount} workers${targetAer ? `, target AER ${targetAer}` : ""}, AER ${averageEventRate(probes, width * height, elapsed).toFixed(1)}/site/s`
);
console.log(`tile AER range ${minimumTileAer.toFixed(1)}-${maximumTileAer.toFixed(1)}, boundary executions ${((boundaryEvents / Math.max(1, probes)) * 100).toFixed(1)}%, lock spins/probe ${(spins / Math.max(1, probes)).toFixed(3)}`);
console.log(`type conservation: ${initialElementCount} -> ${finalElementCount} ${initialElementCount === finalElementCount ? "ok" : "FAILED"}`);

await Promise.all(workers.map((worker) => worker.terminate()));
if (initialElementCount !== finalElementCount) process.exitCode = 1;
