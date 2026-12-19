import { writeFileSync } from "node:fs";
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

const implementations = {
  "high-level": Sand,
  program: SandProgram,
  kernel: SandKernel,
};

const width = Number(process.env.MFM_WIDTH ?? 1024);
const height = Number(process.env.MFM_HEIGHT ?? 512);
const maximumWorkers = Number(process.env.MFM_WORKERS ?? 8);
const eventsPerSlice = Number(process.env.MFM_EVENTS_PER_SLICE ?? 512);
const durationMs = Number(process.env.MFM_MATRIX_DURATION_MS ?? process.env.MFM_DURATION_MS ?? 1000);
const repetitions = Math.max(1, Math.floor(Number(process.env.MFM_MATRIX_REPS ?? 1)));
const warmupMs = Number(process.env.MFM_MATRIX_WARMUP_MS ?? 150);
const jsonOutput = process.argv.includes("--json");
const jsonOutputPath = process.argv.find((argument) => argument.startsWith("--json-out="))?.slice("--json-out=".length);

const scalingWorkers = [...new Set([1, 2, 4, maximumWorkers].filter((count) => count >= 1 && count <= maximumWorkers))].sort((a, b) => a - b);

const scenarios = [
  ...["high-level", "program", "kernel"].map((implementation) => ({
    group: "implementation-density",
    fill: "dense",
    implementation,
    workers: maximumWorkers,
    tileWidth: 128,
    tileHeight: 128,
  })),
  ...["high-level", "program", "kernel"].map((implementation) => ({
    group: "implementation-density",
    fill: "sparse",
    implementation,
    workers: maximumWorkers,
    tileWidth: 128,
    tileHeight: 128,
  })),
  {
    group: "workload",
    fill: "mixed",
    implementation: "program",
    workers: maximumWorkers,
    tileWidth: 128,
    tileHeight: 128,
  },
  {
    group: "grid-size",
    fill: "dense",
    implementation: "program",
    workers: maximumWorkers,
    tileWidth: 128,
    tileHeight: 128,
    width: 512,
    height: 256,
  },
  {
    group: "grid-size",
    fill: "sparse",
    implementation: "program",
    workers: maximumWorkers,
    tileWidth: 128,
    tileHeight: 128,
    width: 512,
    height: 256,
  },
  ...scalingWorkers.map((workers) => ({
    group: "worker-scaling",
    fill: "dense",
    implementation: "program",
    workers,
    tileWidth: 128,
    tileHeight: 128,
  })),
  {
    group: "tile-geometry",
    fill: "dense",
    implementation: "program",
    workers: maximumWorkers,
    tileWidth: 64,
    tileHeight: 64,
  },
  {
    group: "tile-geometry",
    fill: "dense",
    implementation: "program",
    workers: maximumWorkers,
    tileWidth: 64,
    tileHeight: 128,
  },
];

function fillScenario(engine, activeElement, fill) {
  if (fill === "dense") {
    for (let y = 0; y < engine.height * 0.6; y++) {
      for (let x = 0; x < engine.width; x++) engine.paint(x, y, activeElement);
    }
    return;
  }

  if (fill === "sparse") {
    for (let y = 0; y < engine.height; y++) {
      for (let x = 0; x < engine.width; x++) {
        if ((x + y) % 20 === 0) engine.paint(x, y, activeElement);
      }
    }
    return;
  }

  for (let y = 0; y < engine.height; y++) {
    for (let x = 0; x < engine.width; x++) {
      if (x < engine.width * 0.45 && y < engine.height * 0.58) engine.paint(x, y, activeElement);
      else if ((x * 7 + y * 11) % 23 === 0) engine.paint(x, y, Water);
      if (x > engine.width * 0.62 && (x * 5 + y * 3) % 97 === 0) engine.paint(x, y, DReg);
    }
  }
}

function countType(engine, element) {
  let count = 0;
  const typeId = engine.resolve(element);
  for (const cell of engine.grid.centers) if (engine.grid.arrays.types[cell] === typeId) count++;
  return count;
}

function sampleControl(control, workerCount) {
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

function sampleTiles(tileStats, tileCount) {
  return Uint32Array.from({ length: tileCount }, (_, index) => Atomics.load(tileStats, index) >>> 0);
}

async function waitForPaused(control, workerCount, timeoutMs = 1000) {
  const started = performance.now();
  for (;;) {
    let paused = 0;
    for (let worker = 0; worker < workerCount; worker++) {
      if (Atomics.load(control, worker * CONTROL_STRIDE + CONTROL_PAUSED) === 1) paused++;
    }
    if (paused === workerCount) return;
    if (performance.now() - started > timeoutMs) return;
    await new Promise((resolve) => setTimeout(resolve, 1));
  }
}

async function runScenario(scenario) {
  const scenarioWidth = scenario.width ?? width;
  const scenarioHeight = scenario.height ?? height;
  const activeElement = implementations[scenario.implementation];
  const engine = new Engine({
    width: scenarioWidth,
    height: scenarioHeight,
    elements: [Empty, activeElement, Res, DReg, Water],
    seed: 0xdecafbad,
    shared: true,
    activeOnly: false,
  });
  fillScenario(engine, activeElement, scenario.fill);
  const initialElementCount = countType(engine, activeElement);

  const layout = createTileGridLayout(scenarioWidth, scenarioHeight, scenario.tileWidth, scenario.tileHeight);
  const workerCount = Math.min(scenario.workers, layout.tiles.length);
  const locks = createTileLocks(layout, true);
  const control = new Int32Array(new SharedArrayBuffer(workerCount * CONTROL_STRIDE * 4));
  const tileStats = new Int32Array(new SharedArrayBuffer(layout.tiles.length * 4));
  for (let worker = 0; worker < workerCount; worker++) Atomics.store(control, worker * CONTROL_STRIDE + CONTROL_RUNNING, 1);

  const assignments = assignTilesToWorkers(layout, workerCount);
  const workerUrl = fileURLToPath(new URL("./tile-continuous-worker.mjs", import.meta.url));
  const workers = assignments.map((tiles, index) =>
    new Worker(workerUrl, {
      workerData: {
        width: scenarioWidth,
        height: scenarioHeight,
        arrays: engine.grid.arrays,
        seed: 0xdecafbad + index * 101,
        element: scenario.implementation,
        layout,
        locks,
        control,
        tileStats,
        controlBase: index * CONTROL_STRIDE,
        eventsPerSlice,
        targetAer: 0,
        tiles,
      },
    })
  );

  try {
    await Promise.all(workers.map((worker) => new Promise((resolve, reject) => {
      worker.once("message", resolve);
      worker.once("error", reject);
    })));

    await new Promise((resolve) => setTimeout(resolve, warmupMs));
    const before = sampleControl(control, workerCount);
    const beforeTiles = sampleTiles(tileStats, layout.tiles.length);
    const start = performance.now();
    await new Promise((resolve) => setTimeout(resolve, durationMs));
    const elapsed = performance.now() - start;
    const after = sampleControl(control, workerCount);
    const afterTiles = sampleTiles(tileStats, layout.tiles.length);

    for (let worker = 0; worker < workerCount; worker++) Atomics.store(control, worker * CONTROL_STRIDE + CONTROL_RUNNING, 0);
    await waitForPaused(control, workerCount);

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

    return {
      ...scenario,
      grid: `${scenarioWidth}x${scenarioHeight}`,
      tile: `${scenario.tileWidth}x${scenario.tileHeight}`,
      workers: workerCount,
      elapsedMs: Number(elapsed.toFixed(2)),
      probesPerSecond: probes / elapsed / 1000,
      activeEventsPerSecond: activeEvents / elapsed / 1000,
      aer: averageEventRate(probes, scenarioWidth * scenarioHeight, elapsed),
      minimumTileAer,
      maximumTileAer,
      boundaryPercent: (boundaryEvents / Math.max(1, probes)) * 100,
      spinsPerProbe: spins / Math.max(1, probes),
      initialElementCount,
      finalElementCount,
      conservation: initialElementCount === finalElementCount,
    };
  } finally {
    for (let worker = 0; worker < workerCount; worker++) Atomics.store(control, worker * CONTROL_STRIDE + CONTROL_RUNNING, 0);
    await Promise.all(workers.map((worker) => worker.terminate()));
  }
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function summarizeRuns(runs) {
  if (runs.length === 1) return runs[0];
  const summary = { ...runs[0], repetitions: runs.length };
  for (const key of [
    "elapsedMs",
    "probesPerSecond",
    "activeEventsPerSecond",
    "aer",
    "minimumTileAer",
    "maximumTileAer",
    "boundaryPercent",
    "spinsPerProbe",
  ]) {
    summary[key] = median(runs.map((run) => run[key]));
  }
  summary.conservation = runs.every((run) => run.conservation);
  summary.finalElementCount = runs[runs.length - 1].finalElementCount;
  summary.samples = runs.map((run) => ({
    probesPerSecond: run.probesPerSecond,
    activeEventsPerSecond: run.activeEventsPerSecond,
    aer: run.aer,
    minimumTileAer: run.minimumTileAer,
    maximumTileAer: run.maximumTileAer,
  }));
  return summary;
}

function formatMillions(value) {
  return `${value.toFixed(2)}M`;
}

function formatRow(result) {
  return [
    result.group.padEnd(20),
    result.fill.padEnd(7),
    result.implementation.padEnd(10),
    `${result.workers}w`.padStart(4),
    result.tile.padStart(7),
    result.grid.padStart(10),
    formatMillions(result.probesPerSecond).padStart(8),
    formatMillions(result.activeEventsPerSecond).padStart(8),
    result.aer.toFixed(1).padStart(7),
    `${result.minimumTileAer.toFixed(1)}-${result.maximumTileAer.toFixed(1)}`.padStart(13),
    `${result.boundaryPercent.toFixed(1)}%`.padStart(7),
    result.spinsPerProbe.toFixed(3).padStart(7),
    (result.conservation ? "ok" : "FAILED").padStart(6),
  ].join(" ");
}

const results = [];
for (const scenario of scenarios) {
  const runs = [];
  for (let repetition = 0; repetition < repetitions; repetition++) runs.push(await runScenario(scenario));
  results.push(summarizeRuns(runs));
}

const payload = {
  generatedAt: new Date().toISOString(),
  width,
  height,
  durationMs,
  warmupMs,
  eventsPerSlice,
  repetitions,
  results,
};

if (jsonOutput) {
  console.log(JSON.stringify(payload, null, 2));
} else {
  console.log(`continuous-tile matrix ${width}x${height}, ${durationMs}ms per scenario, ${warmupMs}ms warmup, ${repetitions} repetition(s)`);
  console.log([
    "group".padEnd(20),
    "fill".padEnd(7),
    "element".padEnd(10),
    "workers".padStart(4),
    "tile".padStart(7),
    "grid".padStart(10),
    "probes/s".padStart(8),
    "active/s".padStart(8),
    "AER".padStart(7),
    "tile AER".padStart(13),
    "bound".padStart(7),
    "spins".padStart(7),
    "type".padStart(6),
  ].join(" "));
  for (const result of results) console.log(formatRow(result));
}

if (jsonOutputPath) {
  writeFileSync(jsonOutputPath, `${JSON.stringify(payload, null, 2)}\n`);
  if (!jsonOutput) console.log(`wrote ${jsonOutputPath}`);
}

if (results.some((result) => !result.conservation)) process.exitCode = 1;
