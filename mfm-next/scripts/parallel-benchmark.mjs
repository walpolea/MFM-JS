import { performance } from "node:perf_hooks";
import { Worker } from "node:worker_threads";
import { fileURLToPath } from "node:url";
import { averageEventRate, createDisjointBlockPlan, DReg, Empty, Engine, Res, Sand, SandKernel, SandProgram, Water } from "../dist/mfm-next.js";

const width = Number(process.env.MFM_WIDTH ?? 256);
const height = Number(process.env.MFM_HEIGHT ?? 128);
const workerCount = Number(process.env.MFM_WORKERS ?? 4);
const epochs = Number(process.env.MFM_EPOCHS ?? 40);
const blockSize = Number(process.env.MFM_BLOCK_SIZE ?? 32);
const eventsPerBlock = Number(process.env.MFM_EVENTS_PER_BLOCK ?? blockSize * blockSize);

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

const activeElement = process.env.MFM_ELEMENT === "kernel" ? SandKernel : process.env.MFM_ELEMENT === "program" || process.env.MFM_KERNEL === "1" ? SandProgram : Sand;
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
  for (const cell of engine.grid.centers) {
    if (engine.grid.arrays.types[cell] === typeId) count++;
  }
  return count;
}

const initialElementCount = countType(activeElement);

const workerUrl = fileURLToPath(new URL("./parallel-worker.mjs", import.meta.url));
const workers = Array.from({ length: workerCount }, (_, index) =>
  new Worker(workerUrl, {
    workerData: {
      width,
      height,
      arrays: engine.grid.arrays,
      seed: 0xdecafbad + index * 101,
      element: process.env.MFM_ELEMENT ?? (process.env.MFM_KERNEL === "1" ? "program" : "high-level"),
      centerSelection: process.env.MFM_CENTER_SELECTION ?? "site-probes",
    },
  })
);

await new Promise((resolve) => setTimeout(resolve, 100));

let totalEvents = 0;
let totalActiveEvents = 0;
const start = performance.now();

for (let epoch = 0; epoch < epochs; epoch++) {
  const plan = createDisjointBlockPlan(width, height, epoch, blockSize, 4);
  const assignments = Array.from({ length: workerCount }, () => []);
  plan.blocks.forEach((block, index) => assignments[index % workerCount].push(block));

  const responses = await Promise.all(
    workers.map((worker, index) =>
      runWorker(worker, {
        epoch,
        eventsPerBlock,
        blocks: assignments[index],
      })
    )
  );
  totalEvents += responses.reduce((sum, response) => sum + response.executed, 0);
  totalActiveEvents += responses.reduce((sum, response) => sum + response.activeEvents, 0);
}

const elapsed = performance.now() - start;
const finalElementCount = countType(activeElement);
console.log(`parallel disjoint-block ${process.env.MFM_FILL ?? "dense"} sand ${width}x${height} (${process.env.MFM_CENTER_SELECTION ?? "site-probes"}): ${(totalEvents / elapsed / 1000).toFixed(2)}M probes/s, ${(totalActiveEvents / elapsed / 1000).toFixed(2)}M active-events/s across ${workerCount} workers, AER ${averageEventRate(totalEvents, width * height, elapsed).toFixed(1)}/site/s`);
console.log(`type conservation: ${initialElementCount} -> ${finalElementCount} ${initialElementCount === finalElementCount ? "ok" : "FAILED"}`);

await Promise.all(workers.map((worker) => worker.terminate()));
if (initialElementCount !== finalElementCount) process.exitCode = 1;
