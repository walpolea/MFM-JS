import { parentPort, workerData } from "node:worker_threads";
import { DReg, Empty, Engine, Res, Sand, SandKernel, SandProgram, Water } from "../dist/mfm-next.js";

const centerSelection = workerData.centerSelection ?? "site-probes";
const arrays =
  centerSelection === "active-dynamic"
    ? {
        ...workerData.arrays,
        activeCenters: new Uint32Array(workerData.arrays.activeCenters.length),
        activeSlots: new Int32Array(workerData.arrays.activeSlots.length),
      }
    : workerData.arrays;

const engine = new Engine({
  width: workerData.width,
  height: workerData.height,
  elements: [Empty, workerData.element === "kernel" ? SandKernel : workerData.element === "program" ? SandProgram : Sand, Res, DReg, Water],
  seed: workerData.seed,
  arrays,
  initialize: false,
  activeOnly: centerSelection === "active-dynamic",
  skipDormant: true,
});

parentPort.on("message", (message) => {
  let executed = 0;
  let activeEvents = 0;
  for (const block of message.blocks) {
    if (centerSelection === "active-dynamic") {
      const result = engine.stepRegionActiveDynamic(message.eventsPerBlock, block.x0, block.y0, block.x1, block.y1);
      executed += result.probes;
      activeEvents += result.activeEvents;
    } else {
      activeEvents += engine.stepRegion(message.eventsPerBlock, block.x0, block.y0, block.x1, block.y1);
      executed += message.eventsPerBlock;
    }
  }
  parentPort.postMessage({ epoch: message.epoch, executed, activeEvents });
});
