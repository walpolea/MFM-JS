import { averageEventRate, BrowserParallelEngine, BrowserTileParallelEngine, DEFAULT_PARALLEL_ELEMENTS, DRegProgram, Empty, Engine, Res, SandProgram, WaterProgram } from "../src/main";
import type { ElementDefinition } from "../src/main";
import { createStudioController, readStoredStudioConfig, readStoredStudioSource } from "./studioController";
import { createDefaultStudioConfig, generateStudioModule, STUDIO_SOURCE_STORAGE_KEY } from "./studioModel";

const options = new URLSearchParams(window.location.search);

function numericOption(name: string, fallback: number, minimum: number, maximum: number): number {
  const value = options.get(name);
  if (value === null || value === "") return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(maximum, Math.max(minimum, parsed));
}

function integerOption(name: string, fallback: number, minimum: number, maximum: number): number {
  return Math.round(numericOption(name, fallback, minimum, maximum));
}

function parseTargetAer(value: string | null): number {
  if (value === null) return Number.POSITIVE_INFINITY;
  if (["best", "unbounded", "max", "infinity"].includes(value.toLowerCase())) return Number.POSITIVE_INFINITY;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : Number.POSITIVE_INFINITY;
}

const width = integerOption("width", 512, 16, 1024);
const height = integerOption("height", 256, 16, 1024);
const eventsPerBlock = Number(options.get("epb") ?? 1024);
const configuredBlockSize = Number(options.get("block") ?? 32);
const configuredWorkers = integerOption("workers", 0, 0, 32);
const configuredScheduler = options.get("scheduler") ?? "tile";
const configuredTileSize = integerOption("tile", 128, 1, 1024);
const configuredTileWidth = integerOption("tilew", configuredTileSize, 1, 1024);
const configuredTileHeight = integerOption("tileh", configuredTileWidth, 1, 1024);
const eventsPerSlice = Number(options.get("slice") ?? 512);
const configuredTargetAer = parseTargetAer(options.get("aer"));
const requestedZoom = options.get("zoom");
const configuredAutoZoom = requestedZoom !== null && ["auto", "fit"].includes(requestedZoom.toLowerCase());
const configuredZoom = configuredAutoZoom ? 2 : numericOption("zoom", 2, 0.5, 8);
const configuredBrushSize = integerOption("brush", 5, 1, 5);
const requestedElementModuleUrl = options.get("elements");
const studioMode = requestedElementModuleUrl === "studio";

declare const __MFM_NEXT_DEPLOYED_BASE__: string | undefined;

const deployedBasePath = typeof __MFM_NEXT_DEPLOYED_BASE__ === "string" ? __MFM_NEXT_DEPLOYED_BASE__ : null;

function deployedAssetUrl(fileName: string): string {
  return new URL(`${deployedBasePath}${fileName}`, window.location.origin).href;
}

function authoringApiUrl(): string {
  return deployedBasePath
    ? deployedAssetUrl("mfm-next-api.js")
    : new URL("/src/main.ts", window.location.origin).href;
}

function resolveElementModuleUrl(requestedUrl: string): string {
  const url = new URL(requestedUrl, window.location.origin);
  if (deployedBasePath) {
    const bundledModules: Record<string, string> = {
      "/demo/custom-elements.ts": "demo-custom-elements.js",
      "/demo/mfmjs-elements.ts": "demo-mfmjs-elements.js",
    };
    const bundled = bundledModules[url.pathname];
    if (bundled) return deployedAssetUrl(bundled);
  }
  return url.href;
}

function required<T>(value: T | null, name: string): T {
  if (value === null) throw new Error(`Demo document is missing ${name}`);
  return value;
}

const canvas = required(document.querySelector<HTMLCanvasElement>("#view"), "#view");
const palette = required(document.querySelector<HTMLDivElement>("#palette"), "#palette");
const pauseButton = required(document.querySelector<HTMLButtonElement>("#pause"), "#pause");
const resetButton = required(document.querySelector<HTMLButtonElement>("#reset"), "#reset");
const clearButton = required(document.querySelector<HTMLButtonElement>("#clear"), "#clear");
const aerNode = required(document.querySelector<HTMLElement>("#aer"), "#aer");
const isolationNode = required(document.querySelector<HTMLElement>("#isolation"), "#isolation");
const errorNode = required(document.querySelector<HTMLElement>("#error"), "#error");
const studioPanel = required(document.querySelector<HTMLElement>("#studio"), "#studio");
const studioSourceNode = required(document.querySelector<HTMLTextAreaElement>("#studio-source"), "#studio-source");
const studioToggleButton = required(document.querySelector<HTMLButtonElement>("#studio-toggle"), "#studio-toggle");
const mfmjsDemoButton = required(document.querySelector<HTMLButtonElement>("#mfmjs-demo"), "#mfmjs-demo");
const aerOverlayButton = required(document.querySelector<HTMLButtonElement>("#aer-overlay"), "#aer-overlay");
const studioApplyButton = required(document.querySelector<HTMLButtonElement>("#studio-apply"), "#studio-apply");
const studioApplySceneButton = required(document.querySelector<HTMLButtonElement>("#studio-apply-scene"), "#studio-apply-scene");
const studioResetButton = required(document.querySelector<HTMLButtonElement>("#studio-reset"), "#studio-reset");
const studioStatusNode = required(document.querySelector<HTMLElement>("#studio-status"), "#studio-status");
const studioElementList = required(document.querySelector<HTMLSelectElement>("#studio-element-list"), "#studio-element-list");
const studioElementAddButton = required(document.querySelector<HTMLButtonElement>("#studio-element-add"), "#studio-element-add");
const studioElementRemoveButton = required(document.querySelector<HTMLButtonElement>("#studio-element-remove"), "#studio-element-remove");
const studioElementUpButton = required(document.querySelector<HTMLButtonElement>("#studio-element-up"), "#studio-element-up");
const studioElementDownButton = required(document.querySelector<HTMLButtonElement>("#studio-element-down"), "#studio-element-down");
const studioElementNameInput = required(document.querySelector<HTMLInputElement>("#studio-element-name"), "#studio-element-name");
const studioElementColorInput = required(document.querySelector<HTMLInputElement>("#studio-element-color"), "#studio-element-color");
const studioElementVariableInput = required(document.querySelector<HTMLInputElement>("#studio-element-variable"), "#studio-element-variable");
const studioElementKindInput = required(document.querySelector<HTMLSelectElement>("#studio-element-kind"), "#studio-element-kind");
const studioClassChips = required(document.querySelector<HTMLElement>("#studio-class-chips"), "#studio-class-chips");
const studioClassInput = required(document.querySelector<HTMLInputElement>("#studio-class-input"), "#studio-class-input");
const studioElementStateInput = required(document.querySelector<HTMLTextAreaElement>("#studio-element-state"), "#studio-element-state");
const studioCodeLabel = required(document.querySelector<HTMLElement>("#studio-code-label"), "#studio-code-label");
const studioElementCodeInput = required(document.querySelector<HTMLTextAreaElement>("#studio-element-code"), "#studio-element-code");
const studioSetupCodeInput = required(document.querySelector<HTMLTextAreaElement>("#studio-setup-code"), "#studio-setup-code");
const studioSnapshotButton = required(document.querySelector<HTMLButtonElement>("#studio-snapshot"), "#studio-snapshot");
const studioClearSnapshotButton = required(document.querySelector<HTMLButtonElement>("#studio-clear-snapshot"), "#studio-clear-snapshot");
const studioSnapshotStatusNode = required(document.querySelector<HTMLElement>("#studio-snapshot-status"), "#studio-snapshot-status");
const studioRegenerateButton = required(document.querySelector<HTMLButtonElement>("#studio-regenerate"), "#studio-regenerate");
const inspectorPanel = required(document.querySelector<HTMLElement>("#inspector"), "#inspector");
const inspectorCloseButton = required(document.querySelector<HTMLButtonElement>("#inspector-close"), "#inspector-close");
const cellInspectorNode = required(document.querySelector<HTMLElement>("#cell-inspector"), "#cell-inspector");
const speedSlider = required(document.querySelector<HTMLInputElement>("#speed-slider"), "#speed-slider");
const speedValueNode = required(document.querySelector<HTMLElement>("#speed-value"), "#speed-value");
const zoomSlider = required(document.querySelector<HTMLInputElement>("#zoom-slider"), "#zoom-slider");
const zoomValueNode = required(document.querySelector<HTMLElement>("#zoom-value"), "#zoom-value");
const brushSizeSlider = required(document.querySelector<HTMLInputElement>("#brush-size-slider"), "#brush-size-slider");
const brushSizeValueNode = required(document.querySelector<HTMLElement>("#brush-size-value"), "#brush-size-value");
const autoZoomCheckbox = required(document.querySelector<HTMLInputElement>("#auto-zoom-checkbox"), "#auto-zoom-checkbox");
const layoutPresetSelect = required(document.querySelector<HTMLSelectElement>("#layout-preset-input"), "#layout-preset-input");
const gridWidthInput = required(document.querySelector<HTMLInputElement>("#grid-width-input"), "#grid-width-input");
const gridHeightInput = required(document.querySelector<HTMLInputElement>("#grid-height-input"), "#grid-height-input");
const tileWidthInput = required(document.querySelector<HTMLInputElement>("#tile-width-input"), "#tile-width-input");
const tileHeightInput = required(document.querySelector<HTMLInputElement>("#tile-height-input"), "#tile-height-input");
const tilesXInput = required(document.querySelector<HTMLInputElement>("#tiles-x-input"), "#tiles-x-input");
const tilesYInput = required(document.querySelector<HTMLInputElement>("#tiles-y-input"), "#tiles-y-input");
const workerCountInput = required(document.querySelector<HTMLInputElement>("#worker-count-input"), "#worker-count-input");
const applyLayoutButton = required(document.querySelector<HTMLButtonElement>("#apply-layout"), "#apply-layout");
const layoutSummaryNode = required(document.querySelector<HTMLElement>("#layout-summary"), "#layout-summary");
const canvasWrap = required(document.querySelector<HTMLElement>(".canvas-wrap"), ".canvas-wrap");
const mainContainer = required(document.querySelector<HTMLElement>("main"), "main");

function syncCanvasBreakout(): void {
  canvasWrap.style.width = `${document.documentElement.clientWidth}px`;
  canvasWrap.style.marginLeft = `${-mainContainer.getBoundingClientRect().left}px`;
}

syncCanvasBreakout();

canvas.width = width;
canvas.height = height;
const context = required(canvas.getContext("2d", { alpha: false }), "2D canvas context");

function writeStoredStudioSource(source: string): void {
  try {
    window.localStorage.setItem(STUDIO_SOURCE_STORAGE_KEY, source);
  } catch {
    // Applying still uses the in-memory source for this page when storage is unavailable.
  }
}

function compileStudioSource(source: string): string {
  const apiUrl = authoringApiUrl();
  return source.replace(/(["'])\/src\/main\.ts[^"']*\1/g, (match, quote) => `${quote}${apiUrl}${quote}`);
}

const studioConfig = readStoredStudioConfig() ?? createDefaultStudioConfig();
const generatedStudioSource = generateStudioModule(studioConfig);
const studioSource = readStoredStudioSource() ?? generatedStudioSource;
const configuredElementModuleUrl = studioMode
  ? studioSource
    ? URL.createObjectURL(new Blob([compileStudioSource(studioSource)], { type: "text/javascript" }))
    : null
  : requestedElementModuleUrl
    ? resolveElementModuleUrl(requestedElementModuleUrl)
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

  paintRect(SandProgram, width * 0.33, height * 0.04, width * 0.66, height * 0.31, 0.72);
  paintRect(WaterProgram, width * 0.07, height * 0.73, width * 0.4, height * 0.96, 0.68);
  paintRect(DRegProgram, width * 0.68, height * 0.16, width * 0.94, height * 0.59, 0.09);
  paintRect(Res, width * 0.48, height * 0.59, width * 0.52, height * 0.96);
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
        tileWidth: configuredTileWidth,
        tileHeight: configuredTileHeight,
        eventsPerSlice,
        targetAer: configuredTargetAer,
        elementModuleUrl: activeElementModuleUrl,
      });

let running = true;
let speedTargetAer = configuredTargetAer;

const hot = (import.meta as ImportMeta & { hot?: { dispose(dispose: () => void): void } }).hot;
hot?.dispose(() => {
  running = false;
  parallel.terminate();
});
window.addEventListener("pagehide", () => parallel.terminate());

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
  ? "Studio module active. Edit elements or source, then choose Apply & reload to compile changes."
  : "Studio inactive. Apply & reload stores this source and restarts with ?elements=studio.";

const studioController = createStudioController({
  config: studioConfig,
  engine,
  queueMutation: (mutator) => parallel.queueMutation(mutator),
  sourceEditor: studioSourceNode,
  statusNode: studioStatusNode,
  snapshotStatusNode: studioSnapshotStatusNode,
  elementList: studioElementList,
  addButton: studioElementAddButton,
  removeButton: studioElementRemoveButton,
  upButton: studioElementUpButton,
  downButton: studioElementDownButton,
  nameInput: studioElementNameInput,
  colorInput: studioElementColorInput,
  variableInput: studioElementVariableInput,
  kindInput: studioElementKindInput,
  classChips: studioClassChips,
  classInput: studioClassInput,
  stateInput: studioElementStateInput,
  codeLabel: studioCodeLabel,
  codeInput: studioElementCodeInput,
  setupInput: studioSetupCodeInput,
  snapshotButton: studioSnapshotButton,
  clearSnapshotButton: studioClearSnapshotButton,
  regenerateButton: studioRegenerateButton,
});

studioToggleButton.addEventListener("click", () => {
  studioPanel.hidden = !studioPanel.hidden;
});

function navigateToStudio(): void {
  const next = new URL(window.location.href);
  next.searchParams.set("elements", "studio");
  window.location.href = next.href;
}

function persistStudioAndNavigate(): void {
  studioController.flushPendingGeneration();
  writeStoredStudioSource(studioSourceNode.value);
  navigateToStudio();
}

studioApplyButton.addEventListener("click", persistStudioAndNavigate);

studioApplySceneButton.addEventListener("click", () => {
  studioStatusNode.textContent = "Capturing the live scene before applying the new module…";
  parallel.queueMutation(() => {
    studioController.captureSceneAsSetup("Live scene captured; applying the regenerated module…");
    persistStudioAndNavigate();
  });
});

mfmjsDemoButton.addEventListener("click", () => {
  const next = new URL(window.location.href);
  next.searchParams.set("elements", "/demo/mfmjs-elements.ts");
  window.location.href = next.href;
});

aerOverlayButton.addEventListener("click", () => {
  tileAerOverlayEnabled = !tileAerOverlayEnabled;
  aerOverlayButton.classList.toggle("selected", tileAerOverlayEnabled);
});

studioResetButton.addEventListener("click", () => {
  if (!window.confirm("Reset the structured studio template? Current element and source edits will be replaced.")) return;
  studioController.resetToDefault();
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
  inspectorPanel.hidden = false;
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

function brushRadius(): number {
  return Number(brushSizeSlider.value) - 1;
}

function brushSizeText(size: number): string {
  if (size === 1) return "1 site";
  const radius = size - 1;
  return radius === 4 ? "radius 4 (event window)" : `radius ${radius}`;
}

function applyBrushSize(persist: boolean = true): void {
  const size = Math.max(1, Math.min(5, Math.round(Number(brushSizeSlider.value) || 5)));
  brushSizeSlider.value = String(size);
  brushSizeValueNode.textContent = brushSizeText(size);
  if (persist) replaceQueryParameter("brush", size === 5 ? null : String(size));
}

brushSizeSlider.value = String(configuredBrushSize);
applyBrushSize(false);
brushSizeSlider.addEventListener("input", () => applyBrushSize());

function paintBrush(cx: number, cy: number, element: ElementDefinition): void {
  const radius = brushRadius();
  engine.paint(cx, cy, element);
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (dx === 0 && dy === 0) continue;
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
inspectorCloseButton.addEventListener("click", () => {
  inspectorPanel.hidden = true;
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

function replaceQueryParameter(name: string, value: string | null): void {
  const next = new URL(window.location.href);
  if (value === null) next.searchParams.delete(name);
  else next.searchParams.set(name, value);
  window.history.replaceState(null, "", next);
}

const unboundedSpeedPosition = 101;
const minimumFixedAer = 0.1;
const maximumFixedAer = 1000;

function sliderTargetAer(position: number): number {
  if (position <= 0) return 0;
  if (position >= unboundedSpeedPosition) return Number.POSITIVE_INFINITY;
  return minimumFixedAer * Math.pow(maximumFixedAer / minimumFixedAer, (position - 1) / (unboundedSpeedPosition - 2));
}

function targetAerSliderPosition(targetAer: number): number {
  if (targetAer === 0) return 0;
  if (!Number.isFinite(targetAer)) return unboundedSpeedPosition;
  const scaled = Math.log(targetAer / minimumFixedAer) / Math.log(maximumFixedAer / minimumFixedAer);
  return Math.max(1, Math.min(unboundedSpeedPosition - 1, Math.round(1 + scaled * (unboundedSpeedPosition - 2))));
}

function targetAerText(targetAer: number): string {
  if (targetAer === 0) return "paused";
  if (!Number.isFinite(targetAer)) return "best effort";
  return `${formatAer(targetAer)}/site/s`;
}

function setSpeedTarget(targetAer: number): void {
  speedTargetAer = targetAer;
  if (parallel instanceof BrowserTileParallelEngine) parallel.setTargetAer(targetAer);
  speedValueNode.textContent = targetAerText(targetAer);
  if (targetAer === 0) replaceQueryParameter("aer", "0");
  else if (Number.isFinite(targetAer)) replaceQueryParameter("aer", String(Number(targetAer.toFixed(3))));
  else replaceQueryParameter("aer", null);
}

speedSlider.value = String(targetAerSliderPosition(configuredTargetAer));
if (parallel instanceof BrowserTileParallelEngine) {
  speedValueNode.textContent = targetAerText(speedTargetAer);
  speedSlider.addEventListener("input", () => setSpeedTarget(sliderTargetAer(Number(speedSlider.value))));
} else {
  speedSlider.disabled = true;
  speedValueNode.textContent = "tile scheduler only";
}

function applyZoom(persist: boolean = true): void {
  const zoom = Number(zoomSlider.value);
  canvas.style.width = `${width * zoom}px`;
  canvas.style.height = "auto";
  zoomValueNode.textContent = `${zoom}× (${zoom} CSS px/site)`;
  if (persist) {
    replaceQueryParameter("zoom", autoZoomCheckbox.checked ? "auto" : zoom === 2 ? null : String(zoom));
  }
}

function bestFitZoom(): number {
  const horizontalBorderAllowance = 2;
  const availableWidth = Math.max(1, canvasWrap.clientWidth - horizontalBorderAllowance);
  const stepped = Math.floor((availableWidth / width) * 4 + 1e-9) / 4;
  return Math.min(8, Math.max(0.5, stepped));
}

function applyAutoZoom(persist: boolean = true): void {
  zoomSlider.value = String(bestFitZoom());
  applyZoom(persist);
}

function handleViewportResize(): void {
  syncCanvasBreakout();
  if (autoZoomCheckbox.checked) applyAutoZoom(false);
}

autoZoomCheckbox.checked = configuredAutoZoom;
zoomSlider.value = String(configuredZoom);
if (configuredAutoZoom) applyAutoZoom(false);
else applyZoom(false);

zoomSlider.addEventListener("input", () => {
  autoZoomCheckbox.checked = false;
  applyZoom();
});
autoZoomCheckbox.addEventListener("change", () => {
  if (autoZoomCheckbox.checked) applyAutoZoom();
  else applyZoom();
});

window.addEventListener("resize", handleViewportResize);
const viewportResizeObserver = "ResizeObserver" in window ? new ResizeObserver(handleViewportResize) : null;
viewportResizeObserver?.observe(document.documentElement);

interface LayoutPreset {
  readonly id: string;
  readonly name: string;
  readonly gridWidth: number;
  readonly gridHeight: number;
  readonly tileWidth: number;
  readonly tileHeight: number;
}

const layoutPresets: readonly LayoutPreset[] = [
  { id: "balanced", name: "Default balanced", gridWidth: 512, gridHeight: 256, tileWidth: 128, tileHeight: 128 },
  { id: "small-test", name: "Small test", gridWidth: 256, gridHeight: 128, tileWidth: 128, tileHeight: 128 },
  { id: "single-tile", name: "Single tile", gridWidth: 256, gridHeight: 256, tileWidth: 256, tileHeight: 256 },
  { id: "square", name: "Square", gridWidth: 512, gridHeight: 512, tileWidth: 128, tileHeight: 128 },
  { id: "wide", name: "Wide", gridWidth: 768, gridHeight: 256, tileWidth: 128, tileHeight: 128 },
  { id: "fine-grained", name: "Fine-grained tiles", gridWidth: 512, gridHeight: 256, tileWidth: 64, tileHeight: 64 },
  { id: "rectangular", name: "Rectangular tiles", gridWidth: 512, gridHeight: 256, tileWidth: 64, tileHeight: 128 },
  { id: "large-stress", name: "Large stress", gridWidth: 1024, gridHeight: 512, tileWidth: 128, tileHeight: 128 },
];

function presetTileCounts(preset: LayoutPreset): { tilesX: number; tilesY: number } {
  return {
    tilesX: Math.ceil(preset.gridWidth / preset.tileWidth),
    tilesY: Math.ceil(preset.gridHeight / preset.tileHeight),
  };
}

for (const preset of layoutPresets) {
  const counts = presetTileCounts(preset);
  const option = document.createElement("option");
  option.value = preset.id;
  option.textContent = `${preset.name} — ${preset.gridWidth}×${preset.gridHeight} grid, ${preset.tileWidth}×${preset.tileHeight} tiles (${counts.tilesX}×${counts.tilesY})`;
  layoutPresetSelect.append(option);
}

layoutPresetSelect.addEventListener("change", () => {
  const preset = layoutPresets.find((candidate) => candidate.id === layoutPresetSelect.value);
  if (!preset) return;
  gridWidthInput.value = String(preset.gridWidth);
  gridHeightInput.value = String(preset.gridHeight);
  tileWidthInput.value = String(preset.tileWidth);
  tileHeightInput.value = String(preset.tileHeight);
  const counts = presetTileCounts(preset);
  workerCountInput.value = String(Math.min(integerInputValue(workerCountInput, parallel.workerCount, 1, 32), counts.tilesX * counts.tilesY));
  synchronizeTileCountInputs();
});

function integerInputValue(input: HTMLInputElement, fallback: number, minimum: number, maximum: number): number {
  const parsed = Number(input.value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(minimum, Math.min(maximum, Math.round(parsed)));
}

function prospectiveTileCounts(): { tilesX: number; tilesY: number; tileWidth: number; tileHeight: number } {
  const gridWidth = integerInputValue(gridWidthInput, width, 16, 1024);
  const gridHeight = integerInputValue(gridHeightInput, height, 16, 1024);
  const tileWidth = integerInputValue(tileWidthInput, configuredTileWidth, 1, 1024);
  const tileHeight = integerInputValue(tileHeightInput, configuredTileHeight, 1, 1024);
  return {
    tilesX: Math.max(1, Math.ceil(gridWidth / tileWidth)),
    tilesY: Math.max(1, Math.ceil(gridHeight / tileHeight)),
    tileWidth,
    tileHeight,
  };
}

function updateLayoutSummary(): void {
  const counts = prospectiveTileCounts();
  const workers = integerInputValue(workerCountInput, parallel.workerCount, 1, 32);
  const tileCount = counts.tilesX * counts.tilesY;
  const effectiveWorkers = Math.min(workers, tileCount);
  const workerText = effectiveWorkers === workers ? `${workers} ${workers === 1 ? "worker" : "workers"}` : `${workers} requested, ${effectiveWorkers} active`;
  layoutSummaryNode.textContent = `${counts.tilesX} × ${counts.tilesY} = ${tileCount} tiles at ${counts.tileWidth}×${counts.tileHeight} sites, ${workerText}`;

  const gridWidth = integerInputValue(gridWidthInput, width, 16, 1024);
  const gridHeight = integerInputValue(gridHeightInput, height, 16, 1024);
  const matchingPreset = layoutPresets.find((preset) =>
    preset.gridWidth === gridWidth &&
    preset.gridHeight === gridHeight &&
    preset.tileWidth === counts.tileWidth &&
    preset.tileHeight === counts.tileHeight
  );
  layoutPresetSelect.value = matchingPreset?.id ?? "";
}

function synchronizeTileCountInputs(): void {
  const counts = prospectiveTileCounts();
  tilesXInput.value = String(counts.tilesX);
  tilesYInput.value = String(counts.tilesY);
  updateLayoutSummary();
}

function rewriteTileWidthFromCount(): void {
  const gridWidth = integerInputValue(gridWidthInput, width, 16, 1024);
  const tilesX = integerInputValue(tilesXInput, 1, 1, 128);
  tileWidthInput.value = String(Math.max(1, Math.ceil(gridWidth / tilesX)));
  synchronizeTileCountInputs();
}

function rewriteTileHeightFromCount(): void {
  const gridHeight = integerInputValue(gridHeightInput, height, 16, 1024);
  const tilesY = integerInputValue(tilesYInput, 1, 1, 128);
  tileHeightInput.value = String(Math.max(1, Math.ceil(gridHeight / tilesY)));
  synchronizeTileCountInputs();
}

const activeTileWidth = parallel instanceof BrowserTileParallelEngine ? parallel.tileWidth : configuredTileWidth;
const activeTileHeight = parallel instanceof BrowserTileParallelEngine ? parallel.tileHeight : configuredTileHeight;
gridWidthInput.value = String(width);
gridHeightInput.value = String(height);
tileWidthInput.value = String(activeTileWidth);
tileHeightInput.value = String(activeTileHeight);
workerCountInput.value = String(parallel.workerCount);
synchronizeTileCountInputs();

for (const input of [gridWidthInput, gridHeightInput, tileWidthInput, tileHeightInput]) {
  input.addEventListener("input", synchronizeTileCountInputs);
}
tilesXInput.addEventListener("change", rewriteTileWidthFromCount);
tilesYInput.addEventListener("change", rewriteTileHeightFromCount);
workerCountInput.addEventListener("input", updateLayoutSummary);

applyLayoutButton.addEventListener("click", () => {
  const gridWidth = integerInputValue(gridWidthInput, width, 16, 1024);
  const gridHeight = integerInputValue(gridHeightInput, height, 16, 1024);
  const tileWidth = integerInputValue(tileWidthInput, activeTileWidth, 1, 1024);
  const tileHeight = integerInputValue(tileHeightInput, activeTileHeight, 1, 1024);
  const workers = integerInputValue(workerCountInput, parallel.workerCount, 1, 32);
  gridWidthInput.value = String(gridWidth);
  gridHeightInput.value = String(gridHeight);
  tileWidthInput.value = String(tileWidth);
  tileHeightInput.value = String(tileHeight);
  workerCountInput.value = String(workers);

  const next = new URL(window.location.href);
  next.searchParams.set("width", String(gridWidth));
  next.searchParams.set("height", String(gridHeight));
  next.searchParams.set("tilew", String(tileWidth));
  next.searchParams.set("tileh", String(tileHeight));
  next.searchParams.set("workers", String(workers));
  next.searchParams.delete("tile");
  window.location.href = next.href;
});

const image = context.createImageData(width, height);
const output = new Uint32Array(image.data.buffer);
let tileAerOverlayEnabled = false;
let latestTileAers: readonly number[] = [];

function renderTileAerOverlay(tileParallel: BrowserTileParallelEngine): void {
  if (!latestTileAers.length) return;
  const maximum = Math.max(...latestTileAers, 1);
  context.save();
  context.font = "7px ui-monospace, monospace";
  context.textBaseline = "top";
  for (const tile of tileParallel.layout.tiles) {
    const aer = latestTileAers[tile.id] ?? 0;
    const intensity = Math.min(1, aer / maximum);
    context.fillStyle = `rgba(255, 72, 24, ${0.05 + intensity * 0.25})`;
    context.fillRect(tile.x0, tile.y0, tile.x1 - tile.x0, tile.y1 - tile.y0);
    context.strokeStyle = "rgba(190, 210, 255, 0.28)";
    context.strokeRect(tile.x0 + 0.5, tile.y0 + 0.5, tile.x1 - tile.x0 - 1, tile.y1 - tile.y0 - 1);
    context.fillStyle = "rgba(255, 255, 255, 0.82)";
    context.fillText(formatAer(aer), tile.x0 + 3, tile.y0 + 3);
  }
  context.restore();
}

function render(): void {
  const colors = engine.grid.arrays.colors;
  let outputIndex = 0;
  for (let y = 0; y < height; y++) {
    let cell = engine.grid.coordinateToIndex(0, y);
    for (let x = 0; x < width; x++, cell++, outputIndex++) {
      const color = colors[cell];
      output[outputIndex] = 0xff000000 | ((color & 0xff) << 16) | (color & 0x00ff00) | ((color >> 16) & 0xff);
    }
  }
  context.putImageData(image, 0, 0);
  if (tileAerOverlayEnabled && parallel instanceof BrowserTileParallelEngine) renderTileAerOverlay(parallel);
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

function publishRates(probes: number, elapsed: number, aerDetail: string = ""): void {
  const target = speedTargetAer === 0
    ? " @ paused"
    : Number.isFinite(speedTargetAer)
      ? ` @ ${formatAer(speedTargetAer)}/site/s target`
      : " @ best effort";
  aerNode.textContent = `${formatAer(averageEventRate(probes, width * height, elapsed))}/s${aerDetail}${target}`;
}

function measureTileAers(tileParallel: BrowserTileParallelEngine, current: Uint32Array, previous: Uint32Array, elapsed: number): readonly number[] {
  const values: number[] = [];
  for (const tile of tileParallel.layout.tiles) {
    const area = (tile.x1 - tile.x0) * (tile.y1 - tile.y0);
    const probes = (current[tile.id] - previous[tile.id]) >>> 0;
    values[tile.id] = averageEventRate(probes, area, elapsed);
  }
  return values;
}

function tileAerDetail(values: readonly number[]): string {
  if (!values.length) return "";
  const minimum = Math.min(...values);
  const maximum = Math.max(...values);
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
    const tileStats = tileParallel.sampleTileProbes();
    latestTileAers = measureTileAers(tileParallel, tileStats, lastTileStats, now - lastTime);
    publishRates(probes, now - lastTime, tileAerDetail(latestTileAers));
    lastStats = stats;
    lastTileStats = tileStats;
    lastTime = now;
  }
}

async function simulateDisjointBlocks(blockParallel: BrowserParallelEngine): Promise<void> {
  let statProbes = 0;
  let statStarted = performance.now();

  for (;;) {
    if (!running) {
      blockParallel.flushMutations();
      await new Promise((resolve) => setTimeout(resolve, 80));
      statStarted = performance.now();
      statProbes = 0;
      continue;
    }

    const result = await blockParallel.stepEpoch(eventsPerBlock);
    statProbes += result.probes;

    const elapsed = performance.now() - statStarted;
    if (elapsed >= 500) {
      publishRates(statProbes, elapsed);
      statStarted = performance.now();
      statProbes = 0;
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
