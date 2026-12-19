import { averageEventRate, BrowserParallelEngine, BrowserTileParallelEngine, DEFAULT_PARALLEL_ELEMENTS, DRegProgram, Empty, Engine, Res, SandProgram, WaterProgram } from "../src/main";
import type { ElementDefinition } from "../src/main";

const width = 512;
const height = 256;
const options = new URLSearchParams(window.location.search);
const eventsPerBlock = Number(options.get("epb") ?? 1024);
const configuredBlockSize = Number(options.get("block") ?? 32);
const configuredWorkers = Number(options.get("workers") ?? 0);
const configuredScheduler = options.get("scheduler") ?? "tile";
const configuredTileSize = Number(options.get("tile") ?? 128);
const eventsPerSlice = Number(options.get("slice") ?? 512);
const targetAer = Number(options.get("aer") ?? 0);
const requestedElementModuleUrl = options.get("elements");
const studioMode = requestedElementModuleUrl === "studio";
const studioStorageKey = "mfm-next:element-studio-source";

function required<T>(value: T | null, name: string): T {
  if (value === null) throw new Error(`Demo document is missing ${name}`);
  return value;
}

const canvas = required(document.querySelector<HTMLCanvasElement>("#view"), "#view");
const palette = required(document.querySelector<HTMLDivElement>("#palette"), "#palette");
const pauseButton = required(document.querySelector<HTMLButtonElement>("#pause"), "#pause");
const resetButton = required(document.querySelector<HTMLButtonElement>("#reset"), "#reset");
const clearButton = required(document.querySelector<HTMLButtonElement>("#clear"), "#clear");
const probesNode = required(document.querySelector<HTMLElement>("#probes"), "#probes");
const activeNode = required(document.querySelector<HTMLElement>("#active"), "#active");
const parallelismNode = required(document.querySelector<HTMLElement>("#parallelism"), "#parallelism");
const fractionNode = required(document.querySelector<HTMLElement>("#fraction"), "#fraction");
const aerNode = required(document.querySelector<HTMLElement>("#aer"), "#aer");
const isolationNode = required(document.querySelector<HTMLElement>("#isolation"), "#isolation");
const errorNode = required(document.querySelector<HTMLElement>("#error"), "#error");
const studioPanel = required(document.querySelector<HTMLElement>("#studio"), "#studio");
const studioSourceNode = required(document.querySelector<HTMLTextAreaElement>("#studio-source"), "#studio-source");
const studioToggleButton = required(document.querySelector<HTMLButtonElement>("#studio-toggle"), "#studio-toggle");
const studioApplyButton = required(document.querySelector<HTMLButtonElement>("#studio-apply"), "#studio-apply");
const studioResetButton = required(document.querySelector<HTMLButtonElement>("#studio-reset"), "#studio-reset");
const studioStatusNode = required(document.querySelector<HTMLElement>("#studio-status"), "#studio-status");
const cellInspectorNode = required(document.querySelector<HTMLElement>("#cell-inspector"), "#cell-inspector");

const context = required(canvas.getContext("2d", { alpha: false }), "2D canvas context");

function readStoredStudioSource(): string | null {
  try {
    return window.localStorage.getItem(studioStorageKey);
  } catch {
    return null;
  }
}

function writeStoredStudioSource(source: string): void {
  window.localStorage.setItem(studioStorageKey, source);
}

async function fetchStudioTemplate(): Promise<string> {
  const response = await fetch("/demo/studio-template.txt");
  if (!response.ok) throw new Error(`Could not load element studio template: HTTP ${response.status}`);
  return response.text();
}

function compileStudioSource(source: string): string {
  const apiUrl = new URL("/src/main.ts", window.location.origin).href;
  return source.replace(/(["'])\/src\/main\.ts[^"']*\1/g, (match, quote) => `${quote}${apiUrl}${quote}`);
}

let studioTemplateSource = "";
const storedStudioSource = readStoredStudioSource();
try {
  studioTemplateSource = await fetchStudioTemplate();
} catch (error) {
  if (!storedStudioSource) {
    errorNode.textContent = error instanceof Error ? error.stack ?? error.message : String(error);
  }
}
const studioSource = storedStudioSource ?? studioTemplateSource;
const configuredElementModuleUrl = studioMode
  ? studioSource
    ? URL.createObjectURL(new Blob([compileStudioSource(studioSource)], { type: "text/javascript" }))
    : null
  : requestedElementModuleUrl
    ? new URL(requestedElementModuleUrl, window.location.origin).href
    : null;

type PaintRect = (element: ElementDefinition, x0: number, y0: number, x1: number, y1: number, density?: number) => void;
type ElementModuleSetup = (engine: Engine, context: { width: number; height: number; paintRect: PaintRect }) => void;

interface LoadedElementModule {
  readonly elements: readonly ElementDefinition[];
  readonly setup?: ElementModuleSetup;
  readonly custom: boolean;
}

async function loadElementModule(url: string | null): Promise<LoadedElementModule> {
  if (!url) return { elements: DEFAULT_PARALLEL_ELEMENTS, custom: false };
  const module = await import(/* @vite-ignore */ url);
  if (!Array.isArray(module.elements)) throw new Error(`Element module ${url} must export an elements array`);
  if (module.elements.length === 0 || module.elements[0]?.name?.toUpperCase() !== "EMPTY") {
    throw new Error(`Element module ${url} must register EMPTY as elements[0]`);
  }
  return { elements: module.elements, setup: module.setup, custom: true };
}

let loadedElements: LoadedElementModule;
try {
  loadedElements = await loadElementModule(configuredElementModuleUrl);
} catch (error) {
  errorNode.textContent = error instanceof Error ? error.stack ?? error.message : String(error);
  loadedElements = { elements: DEFAULT_PARALLEL_ELEMENTS, custom: false };
}

const elementDefinitions = loadedElements.elements;
const emptyElement = elementDefinitions[0];
const activeElementModuleUrl = loadedElements.custom ? configuredElementModuleUrl ?? undefined : undefined;

const engine = new Engine({
  width,
  height,
  elements: elementDefinitions,
  seed: 1234,
  shared: true,
  activeOnly: false,
  skipDormant: true,
});

const paintRect: PaintRect = (element, x0, y0, x1, y1, density = 1) => {
  for (let y = Math.floor(y0); y < Math.floor(y1); y++) {
    for (let x = Math.floor(x0); x < Math.floor(x1); x++) {
      if (Math.random() <= density) engine.paint(x, y, element);
    }
  }
};

function resetScene(): void {
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) engine.paint(x, y, emptyElement);
  }

  if (loadedElements.custom) {
    try {
      loadedElements.setup?.(engine, { width, height, paintRect });
      if (!loadedElements.setup && elementDefinitions.length > 1) {
        paintRect(elementDefinitions[1], width * 0.25, height * 0.2, width * 0.75, height * 0.8, 0.25);
      }
    } catch (error) {
      errorNode.textContent = error instanceof Error ? error.stack ?? error.message : String(error);
    }
    return;
  }

  paintRect(SandProgram, 170, 10, 340, 78, 0.72);
  paintRect(WaterProgram, 35, 188, 205, 246, 0.68);
  paintRect(DRegProgram, 350, 40, 480, 150, 0.09);
  paintRect(Res, 246, 150, 266, 246);
}

resetScene();

const workerCount = configuredWorkers || Math.max(2, Math.min(8, (navigator.hardwareConcurrency || 4) - 1));
const parallel =
  configuredScheduler === "disjoint"
    ? new BrowserParallelEngine({
        engine,
        workerCount,
        blockSize: configuredBlockSize,
        eventsPerBlock,
        centerSelection: "active-dynamic",
        elementModuleUrl: activeElementModuleUrl,
      })
    : new BrowserTileParallelEngine({
        engine,
        workerCount,
        tileSize: configuredTileSize,
        eventsPerSlice,
        targetAer,
        elementModuleUrl: activeElementModuleUrl,
      });

let running = true;

const hot = (import.meta as ImportMeta & { hot?: { dispose(dispose: () => void): void } }).hot;
hot?.dispose(() => {
  running = false;
  parallel.terminate();
});
window.addEventListener("pagehide", () => parallel.terminate());

parallelismNode.textContent = `${parallel.workerCount} workers`;

isolationNode.textContent = crossOriginIsolated
  ? "cross-origin isolated: SharedArrayBuffer enabled"
  : "not cross-origin isolated: SharedArrayBuffer may be unavailable";

let selected: ElementDefinition = loadedElements.custom ? elementDefinitions[1] ?? emptyElement : SandProgram;
const paletteEntries: Array<readonly [string, ElementDefinition]> = loadedElements.custom
  ? [
      ...elementDefinitions.slice(1).map((element) => [element.name.toLowerCase(), element] as const),
      ["empty", emptyElement] as const,
    ]
  : [
      ["sand", SandProgram],
      ["water", WaterProgram],
      ["dreg", DRegProgram],
      ["res", Res],
      ["empty", Empty],
    ];

for (const [label, element] of paletteEntries) {
  const button = document.createElement("button");
  button.textContent = label;
  if (element === selected) button.classList.add("selected");
  button.addEventListener("click", () => {
    selected = element;
    for (const child of palette.children) child.classList.remove("selected");
    button.classList.add("selected");
  });
  palette.append(button);
}

studioSourceNode.value = studioSource;
studioPanel.hidden = !studioMode;
studioStatusNode.textContent = studioMode
  ? "Studio module active. Edit the source and choose Apply & reload to compile changes."
  : "Studio inactive. Apply & reload stores this source and restarts with ?elements=studio.";

studioToggleButton.addEventListener("click", () => {
  studioPanel.hidden = !studioPanel.hidden;
});

studioApplyButton.addEventListener("click", () => {
  writeStoredStudioSource(studioSourceNode.value);
  const next = new URL(window.location.href);
  next.searchParams.set("elements", "studio");
  window.location.href = next.href;
});

studioResetButton.addEventListener("click", () => {
  if (!window.confirm("Replace the current studio source with the template?")) return;
  studioSourceNode.value = studioTemplateSource;
  writeStoredStudioSource(studioTemplateSource);
  const next = new URL(window.location.href);
  next.searchParams.set("elements", "studio");
  window.location.href = next.href;
});

function implementationTier(element: ElementDefinition): string {
  if (element.kernel) return "kernel";
  if (element.program) return "compiled program";
  if (element.behavior) return "JavaScript behavior";
  return "data/dormant";
}

function pointerCell(event: PointerEvent): { x: number; y: number } | null {
  const rectangle = canvas.getBoundingClientRect();
  const x = Math.floor(((event.clientX - rectangle.left) / rectangle.width) * width);
  const y = Math.floor(((event.clientY - rectangle.top) / rectangle.height) * height);
  return x >= 0 && y >= 0 && x < width && y < height ? { x, y } : null;
}

function eventWindowDiagram(centerX: number, centerY: number): string {
  const rows: string[] = [];
  for (let dy = -4; dy <= 4; dy++) {
    let row = "";
    for (let dx = -4; dx <= 4; dx++) {
      if (Math.abs(dx) + Math.abs(dy) > 4) {
        row += "  ";
        continue;
      }
      const x = centerX + dx;
      const y = centerY + dy;
      let symbol = "·";
      if (x >= 0 && y >= 0 && x < width && y < height) {
        if (dx === 0 && dy === 0) {
          symbol = "@";
        } else {
          const type = engine.typeAt(x, y);
          symbol = type === engine.registry.emptyId ? "." : engine.registry.typeName(type).slice(0, 1);
        }
      }
      row += `${symbol} `;
    }
    rows.push(row.trimEnd());
  }
  return rows.join("\n");
}

function inspectCell(x: number, y: number): void {
  const cell = engine.grid.coordinateToIndex(x, y);
  const type = engine.typeAt(x, y);
  const compiled = engine.registry.elements[type];
  const definition = compiled?.definition;
  const stateEntries = Object.entries(compiled?.stateSlots ?? {}).map(
    ([field, slot]) => `  ${field}: ${engine.grid.arrays.state[cell * engine.grid.stateStride + slot]}`
  );
  const classifications = engine.registry.classificationNamesForBits(engine.grid.arrays.classBits[cell]);
  cellInspectorNode.textContent = [
    `cell (${x}, ${y}): ${engine.typeNameAt(x, y)} — ${definition ? implementationTier(definition) : "unknown"}`,
    `age: ${engine.grid.arrays.ages[cell]}`,
    `classes: ${classifications.length ? classifications.join(", ") : "none"}`,
    stateEntries.length ? `state:\n${stateEntries.join("\n")}` : "state: none",
    "",
    "event window (. empty, @ selected cell, · outside grid):",
    eventWindowDiagram(x, y),
  ].join("\n");
}

let painting = false;
function paintBrush(cx: number, cy: number, element: ElementDefinition): void {
  const radius = element === Empty ? 7 : 4;
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (dx * dx + dy * dy <= radius * radius && Math.random() < 0.85) engine.paint(cx + dx, cy + dy, element);
    }
  }
}

function paintFromPointer(event: PointerEvent): void {
  const point = pointerCell(event);
  if (!point) return;
  const element = selected;
  parallel.queueMutation(() => paintBrush(point.x, point.y, element));
}

canvas.addEventListener("pointerdown", (event) => {
  if (event.shiftKey) {
    const point = pointerCell(event);
    if (point) inspectCell(point.x, point.y);
    event.preventDefault();
    return;
  }
  painting = true;
  canvas.setPointerCapture(event.pointerId);
  paintFromPointer(event);
});
canvas.addEventListener("pointermove", (event) => {
  if (painting) paintFromPointer(event);
});
canvas.addEventListener("pointerup", () => {
  painting = false;
});

pauseButton.addEventListener("click", () => {
  running = !running;
  if (parallel instanceof BrowserTileParallelEngine) void parallel.setRunning(running);
  pauseButton.textContent = running ? "Pause" : "Resume";
});
resetButton.addEventListener("click", () => parallel.queueMutation(() => resetScene()));
clearButton.addEventListener("click", () =>
  parallel.queueMutation(() => {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) engine.paint(x, y, emptyElement);
    }
  })
);

const image = context.createImageData(width, height);
const output = new Uint32Array(image.data.buffer);
const colorScratch = new Uint32Array(width * height);

function render(): void {
  const colors = engine.interiorColors(colorScratch);
  for (let index = 0; index < colors.length; index++) {
    const color = colors[index];
    output[index] = 0xff000000 | ((color & 0xff) << 16) | (color & 0x00ff00) | ((color >> 16) & 0xff);
  }
  context.putImageData(image, 0, 0);
  requestAnimationFrame(render);
}
requestAnimationFrame(render);

function formatRate(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return value.toFixed(0);
}

function formatAer(value: number): string {
  if (value >= 1000) return formatRate(value);
  if (value >= 100) return value.toFixed(0);
  if (value >= 10) return value.toFixed(1);
  return value.toFixed(2);
}

function publishRates(probes: number, activeEvents: number, elapsed: number, units: string, aerDetail: string = ""): void {
  probesNode.textContent = formatRate((probes * 1000) / elapsed);
  activeNode.textContent = formatRate((activeEvents * 1000) / elapsed);
  fractionNode.textContent = probes ? `${((activeEvents / probes) * 100).toFixed(1)}%` : "—";
  aerNode.textContent = `${formatAer(averageEventRate(probes, width * height, elapsed))}/s${aerDetail}`;
  parallelismNode.textContent = `${parallel.workerCount} workers × ${units}${targetAer > 0 ? ` @ ${targetAer}/site/s` : ""}`;
}

function tileAerDetail(tileParallel: BrowserTileParallelEngine, current: Uint32Array, previous: Uint32Array, elapsed: number): string {
  let minimum = Infinity;
  let maximum = 0;
  for (const tile of tileParallel.layout.tiles) {
    const area = (tile.x1 - tile.x0) * (tile.y1 - tile.y0);
    const probes = (current[tile.id] - previous[tile.id]) >>> 0;
    const aer = averageEventRate(probes, area, elapsed);
    minimum = Math.min(minimum, aer);
    maximum = Math.max(maximum, aer);
  }
  return Number.isFinite(minimum) ? ` (${formatAer(minimum)}–${formatAer(maximum)} by tile)` : "";
}

async function simulateContinuousTiles(tileParallel: BrowserTileParallelEngine): Promise<void> {
  let lastStats = tileParallel.sampleStats();
  let lastTileStats = tileParallel.sampleTileProbes();
  let lastTime = performance.now();

  for (;;) {
    await tileParallel.flushMutations();
    await new Promise((resolve) => setTimeout(resolve, 100));

    const now = performance.now();
    const stats = tileParallel.sampleStats();
    const probes = (stats.probes - lastStats.probes) >>> 0;
    const activeEvents = (stats.activeEvents - lastStats.activeEvents) >>> 0;
    const tileStats = tileParallel.sampleTileProbes();
    const aerDetail = tileAerDetail(tileParallel, tileStats, lastTileStats, now - lastTime);
    publishRates(probes, activeEvents, now - lastTime, `${tileParallel.layout.tiles.length} tiles`, aerDetail);
    lastStats = stats;
    lastTileStats = tileStats;
    lastTime = now;
  }
}

async function simulateDisjointBlocks(blockParallel: BrowserParallelEngine): Promise<void> {
  let statProbes = 0;
  let statActive = 0;
  let statStarted = performance.now();

  for (;;) {
    if (!running) {
      blockParallel.flushMutations();
      await new Promise((resolve) => setTimeout(resolve, 80));
      statStarted = performance.now();
      statProbes = 0;
      statActive = 0;
      continue;
    }

    const result = await blockParallel.stepEpoch(eventsPerBlock);
    statProbes += result.probes;
    statActive += result.activeEvents;

    const elapsed = performance.now() - statStarted;
    if (elapsed >= 500) {
      publishRates(statProbes, statActive, elapsed, `${result.blocks} blocks`);
      statStarted = performance.now();
      statProbes = 0;
      statActive = 0;
    }
  }
}

async function simulate(): Promise<void> {
  await parallel.init();
  if (parallel instanceof BrowserTileParallelEngine) await simulateContinuousTiles(parallel);
  else await simulateDisjointBlocks(parallel);
}

simulate().catch((error) => {
  errorNode.textContent = error instanceof Error ? error.stack ?? error.message : String(error);
});
