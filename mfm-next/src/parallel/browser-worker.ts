import { Engine } from "../core/engine";
import type { GridArrays } from "../core/grid";
import type { ElementDefinition } from "../core/definition";
import { DEFAULT_PARALLEL_ELEMENTS } from "./defaultElements";

interface InitMessage {
  type: "init";
  width: number;
  height: number;
  seed: number;
  arrays: GridArrays;
  elementModuleUrl?: string;
  centerSelection?: "site-probes" | "active-dynamic";
}

interface StepMessage {
  type: "step";
  epoch: number;
  eventsPerBlock: number;
  blocks: Array<{ x0: number; y0: number; x1: number; y1: number }>;
}

type WorkerMessage = InitMessage | StepMessage;

let engine: Engine | undefined;
let centerSelection: "site-probes" | "active-dynamic" = "site-probes";
const scope = self as unknown as {
  onmessage: (event: MessageEvent<WorkerMessage>) => void;
  postMessage: (message: unknown) => void;
};

async function elementsFromModule(url?: string): Promise<readonly ElementDefinition[]> {
  if (!url) return DEFAULT_PARALLEL_ELEMENTS;
  const module = await import(/* @vite-ignore */ url);
  if (!Array.isArray(module.elements)) throw new Error(`Element module ${url} must export an elements array`);
  return module.elements;
}

function withLocalActiveTracking(arrays: GridArrays): GridArrays {
  return {
    ...arrays,
    activeCenters: new Uint32Array(arrays.activeCenters.length),
    activeSlots: new Int32Array(arrays.activeSlots.length),
  };
}

scope.onmessage = (event) => {
  const message = event.data;

  if (message.type === "init") {
    elementsFromModule(message.elementModuleUrl)
      .then((elements) => {
        centerSelection = message.centerSelection ?? "site-probes";
        engine = new Engine({
          width: message.width,
          height: message.height,
          elements,
          seed: message.seed,
          arrays: message.centerSelection === "active-dynamic" ? withLocalActiveTracking(message.arrays) : message.arrays,
          initialize: false,
          activeOnly: message.centerSelection === "active-dynamic",
          skipDormant: true,
        });
        scope.postMessage({ type: "ready" });
      })
      .catch((error) => {
        scope.postMessage({ type: "error", error: error instanceof Error ? error.message : String(error) });
      });
    return;
  }

  if (!engine) {
    scope.postMessage({ type: "error", epoch: message.epoch, error: "Worker received step before initialization" });
    return;
  }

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
  scope.postMessage({ type: "done", epoch: message.epoch, executed, activeEvents });
};
