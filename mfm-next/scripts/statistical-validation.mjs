import { performance } from "node:perf_hooks";
import { Worker } from "node:worker_threads";
import { fileURLToPath } from "node:url";
import { assignTilesToWorkers, createTileGridLayout, createTileLocks, DReg, Empty, Engine, Res, SandProgram, Water } from "../dist/mfm-next.js";

const CONTROL_STRIDE = 8;
const CONTROL_RUNNING = 0;
const CONTROL_PAUSED = 1;
const CONTROL_PROBES = 2;

const width = Number(process.env.MFM_WIDTH ?? 96);
const height = Number(process.env.MFM_HEIGHT ?? 96);
const tileSize = Number(process.env.MFM_TILE_SIZE ?? 32);
const workerCount = Number(process.env.MFM_WORKERS ?? 3);
const trialCount = Number(process.env.MFM_TRIALS ?? 5);
const targetAer = Number(process.env.MFM_TARGET_AER ?? 20);
const pacingAer = Number(process.env.MFM_PACING_AER ?? targetAer);
const targetProbes = Math.floor(width * height * targetAer);
const scenario = process.env.MFM_SCENARIO ?? "res-diffusion";
const zLimit = Number(process.env.MFM_Z_LIMIT ?? 6);
const eventsPerSlice = Number(process.env.MFM_EVENTS_PER_SLICE ?? 512);

const elements = [Empty, SandProgram, Res, DReg, Water];
const activeType = scenario === "sand-pile" ? SandProgram : Res;

function prepare(engine) {
  if (scenario === "sand-pile") {
    const blockWidth = Math.max(8, Math.floor(width / 6));
    const blockHeight = Math.max(4, Math.floor(height / 12));
    const x0 = Math.floor((width - blockWidth) / 2);
    const y0 = Math.max(2, Math.floor(height / 8));
    for (let y = y0; y < y0 + blockHeight; y++) {
      for (let x = x0; x < x0 + blockWidth; x++) engine.paint(x, y, SandProgram);
    }
    return;
  }

  const blockWidth = Math.max(8, Math.floor(width / 5));
  const x0 = Math.floor((width - blockWidth) / 2);
  const y0 = Math.floor((height - blockWidth) / 2);
  for (let y = y0; y < y0 + blockWidth; y++) {
    for (let x = x0; x < x0 + blockWidth; x++) engine.paint(x, y, Res);
  }
}

function measure(engine, element) {
  const type = engine.resolve(element);
  let count = 0;
  let sumX = 0;
  let sumY = 0;
  let sumXX = 0;
  let sumYY = 0;

  for (let y = 0; y < engine.height; y++) {
    for (let x = 0; x < engine.width; x++) {
      if (engine.typeAt(x, y) !== type) continue;
      count++;
      sumX += x;
      sumY += y;
      sumXX += x * x;
      sumYY += y * y;
    }
  }

  const meanX = count ? sumX / count : 0;
  const meanY = count ? sumY / count : 0;
  return {
    count,
    meanX,
    meanY,
    spreadX: count ? Math.sqrt(Math.max(0, sumXX / count - meanX * meanX)) : 0,
    spreadY: count ? Math.sqrt(Math.max(0, sumYY / count - meanY * meanY)) : 0,
  };
}

function sampleControlProbes(control, workers) {
  let probes = 0;
  for (let worker = 0; worker < workers; worker++) probes += Atomics.load(control, worker * CONTROL_STRIDE + CONTROL_PROBES) >>> 0;
  return probes;
}

async function pauseWorkers(control, workers) {
  for (let worker = 0; worker < workers; worker++) Atomics.store(control, worker * CONTROL_STRIDE + CONTROL_RUNNING, 0);
  await Promise.all(
    Array.from({ length: workers }, async (_, worker) => {
      const pausedIndex = worker * CONTROL_STRIDE + CONTROL_PAUSED;
      while (Atomics.load(control, pausedIndex) === 0) await new Promise((resolve) => setTimeout(resolve, 1));
    })
  );
}

function waitForReady(worker) {
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      worker.off("message", onMessage);
      worker.off("error", onError);
    };
    const onMessage = (message) => {
      if (message?.type !== "ready") return;
      cleanup();
      resolve();
    };
    const onError = (error) => {
      cleanup();
      reject(error);
    };
    worker.on("message", onMessage);
    worker.on("error", onError);
  });
}

async function runContinuousTrial(seed, probesWanted) {
  const engine = new Engine({ width, height, elements, seed, shared: true, activeOnly: false, skipDormant: true });
  prepare(engine);
  const initialCount = measure(engine, activeType).count;
  const layout = createTileGridLayout(width, height, tileSize);
  const actualWorkerCount = Math.min(workerCount, layout.tiles.length);
  const locks = createTileLocks(layout, true);
  const control = new Int32Array(new SharedArrayBuffer(actualWorkerCount * CONTROL_STRIDE * 4));
  const tileStats = new Int32Array(new SharedArrayBuffer(layout.tiles.length * 4));
  for (let worker = 0; worker < actualWorkerCount; worker++) Atomics.store(control, worker * CONTROL_STRIDE + CONTROL_RUNNING, 1);

  const assignments = assignTilesToWorkers(layout, actualWorkerCount);
  const workerUrl = fileURLToPath(new URL("./tile-continuous-worker.mjs", import.meta.url));
  const workers = assignments.map((tiles, index) =>
    new Worker(workerUrl, {
      workerData: {
        width,
        height,
        arrays: engine.grid.arrays,
        seed: seed + index * 101,
        element: "program",
        layout,
        locks,
        control,
        tileStats,
        controlBase: index * CONTROL_STRIDE,
        eventsPerSlice,
        targetAer: pacingAer,
        tiles,
      },
    })
  );

  await Promise.all(workers.map(waitForReady));
  while (sampleControlProbes(control, actualWorkerCount) < probesWanted) {
    await new Promise((resolve) => setTimeout(resolve, 2));
  }
  await pauseWorkers(control, actualWorkerCount);
  const probes = sampleControlProbes(control, actualWorkerCount);
  const tileProbes = Array.from({ length: layout.tiles.length }, (_, index) => Atomics.load(tileStats, index) >>> 0);
  const result = measure(engine, activeType);
  result.tileProbeMinimum = Math.min(...tileProbes);
  result.tileProbeMaximum = Math.max(...tileProbes);
  result.tileProbeMean = tileProbes.reduce((sum, value) => sum + value, 0) / tileProbes.length;
  const totalTileArea = layout.tiles.reduce((sum, tile) => sum + (tile.x1 - tile.x0) * (tile.y1 - tile.y0), 0);
  const meanProbeDensity = tileProbes.reduce((sum, value) => sum + value, 0) / totalTileArea;
  const tileProbeDensityRatios = layout.tiles.map((tile) => {
    const area = (tile.x1 - tile.x0) * (tile.y1 - tile.y0);
    return tileProbes[tile.id] / area / meanProbeDensity;
  });
  result.tileProbeDensityMinimum = Math.min(...tileProbeDensityRatios);
  result.tileProbeDensityMaximum = Math.max(...tileProbeDensityRatios);
  result.probes = probes;
  result.conserved = result.count === initialCount;
  await Promise.all(workers.map((worker) => worker.terminate()));
  return result;
}

function runSequentialTrial(seed, probes) {
  const engine = new Engine({ width, height, elements, seed, activeOnly: false, skipDormant: true });
  prepare(engine);
  const initialCount = measure(engine, activeType).count;
  engine.stepProbes(probes);
  const result = measure(engine, activeType);
  result.probes = probes;
  result.conserved = result.count === initialCount;
  return result;
}

function mean(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function standardDeviation(values) {
  if (values.length < 2) return 0;
  const average = mean(values);
  return Math.sqrt(values.reduce((sum, value) => sum + (value - average) ** 2, 0) / (values.length - 1));
}

function compareMetric(name, sequential, parallel) {
  const sequentialMean = mean(sequential);
  const parallelMean = mean(parallel);
  const sequentialSd = standardDeviation(sequential);
  const parallelSd = standardDeviation(parallel);
  const standardError = Math.sqrt((sequentialSd * sequentialSd) / sequential.length + (parallelSd * parallelSd) / parallel.length);
  const difference = parallelMean - sequentialMean;
  const z = standardError > 0 ? difference / standardError : difference === 0 ? 0 : Infinity;
  return { name, sequentialMean, parallelMean, difference, z };
}

const started = performance.now();
const sequentialResults = [];
const parallelResults = [];

for (let trial = 0; trial < trialCount; trial++) {
  const seed = 0x51f15eed + trial * 7919;
  const parallel = await runContinuousTrial(seed, targetProbes);
  const sequential = runSequentialTrial(seed, parallel.probes);
  parallelResults.push(parallel);
  sequentialResults.push(sequential);
}

const metrics = ["count", "meanX", "meanY", "spreadX", "spreadY"];
const comparisons = metrics.map((metric) =>
  compareMetric(
    metric,
    sequentialResults.map((result) => result[metric]),
    parallelResults.map((result) => result[metric])
  )
);
const elapsed = performance.now() - started;
const conserved = sequentialResults.every((result) => result.conserved) && parallelResults.every((result) => result.conserved);
const worstZ = comparisons.reduce((worst, comparison) => Math.max(worst, Math.abs(comparison.z)), 0);

console.log(`statistical validation ${scenario} ${width}x${height}: ${trialCount} trials, target AER ${targetAer}, ${workerCount} workers, ${(elapsed / 1000).toFixed(1)}s${pacingAer ? `, pacing AER ${pacingAer}` : ""}`);
console.log(`probes/trial ${mean(parallelResults.map((result) => result.probes)).toFixed(0)}, type conservation ${conserved ? "ok" : "FAILED"}`);
console.log(
  `tile probe distribution mean ${mean(parallelResults.map((result) => result.tileProbeMean)).toFixed(0)}, density min/max ${mean(parallelResults.map((result) => result.tileProbeDensityMinimum)).toFixed(2)}/${mean(parallelResults.map((result) => result.tileProbeDensityMaximum)).toFixed(2)}`
);
for (const comparison of comparisons) {
  console.log(
    `${comparison.name}: sequential ${comparison.sequentialMean.toFixed(3)}, tile ${comparison.parallelMean.toFixed(3)}, diff ${comparison.difference.toFixed(3)}, z ${comparison.z.toFixed(2)}`
  );
}
console.log(`worst |z| ${worstZ.toFixed(2)} (limit ${zLimit})`);

if (!conserved || worstZ > zLimit) process.exitCode = 1;
