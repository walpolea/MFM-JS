import { BrowserParallelEngine, DEFAULT_PARALLEL_ELEMENTS, DReg, Empty, Engine, Res, SandProgram, Water } from "../src/main";
import type { ElementDefinition } from "../src/main";

const width = 512;
const height = 256;
const options = new URLSearchParams(window.location.search);
const eventsPerBlock = Number(options.get("epb") ?? 1024);
const configuredBlockSize = Number(options.get("block") ?? 32);
const configuredWorkers = Number(options.get("workers") ?? 0);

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
const isolationNode = required(document.querySelector<HTMLElement>("#isolation"), "#isolation");
const errorNode = required(document.querySelector<HTMLElement>("#error"), "#error");

const context = required(canvas.getContext("2d", { alpha: false }), "2D canvas context");

const engine = new Engine({
  width,
  height,
  elements: DEFAULT_PARALLEL_ELEMENTS,
  seed: 1234,
  shared: true,
  activeOnly: false,
  skipDormant: true,
});

function paintRect(element: ElementDefinition, x0: number, y0: number, x1: number, y1: number, density = 1): void {
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      if (Math.random() <= density) engine.paint(x, y, element);
    }
  }
}

function resetScene(): void {
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) engine.paint(x, y, Empty);
  }

  paintRect(SandProgram, 170, 10, 340, 78, 0.72);
  paintRect(Water, 35, 188, 205, 246, 0.68);
  paintRect(DReg, 350, 40, 480, 150, 0.09);
  paintRect(Res, 246, 150, 266, 246);
}

resetScene();

const parallel = new BrowserParallelEngine({
  engine,
  workerCount: configuredWorkers || Math.max(2, Math.min(8, (navigator.hardwareConcurrency || 4) - 1)),
  blockSize: configuredBlockSize,
  eventsPerBlock,
  centerSelection: "active-dynamic",
});

parallelismNode.textContent = `${parallel.workerCount} workers`;

isolationNode.textContent = crossOriginIsolated
  ? "cross-origin isolated: SharedArrayBuffer enabled"
  : "not cross-origin isolated: SharedArrayBuffer may be unavailable";

let selected: ElementDefinition = SandProgram;
const paletteEntries = [
  ["sand", SandProgram],
  ["water", Water],
  ["dreg", DReg],
  ["res", Res],
  ["empty", Empty],
] as const;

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
  const rectangle = canvas.getBoundingClientRect();
  const x = Math.floor(((event.clientX - rectangle.left) / rectangle.width) * width);
  const y = Math.floor(((event.clientY - rectangle.top) / rectangle.height) * height);
  const element = selected;
  parallel.queueMutation(() => paintBrush(x, y, element));
}

canvas.addEventListener("pointerdown", (event) => {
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

let running = true;
pauseButton.addEventListener("click", () => {
  running = !running;
  pauseButton.textContent = running ? "Pause" : "Resume";
});
resetButton.addEventListener("click", () => parallel.queueMutation(() => resetScene()));
clearButton.addEventListener("click", () =>
  parallel.queueMutation(() => {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) engine.paint(x, y, Empty);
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

async function simulate(): Promise<void> {
  await parallel.init();

  let statProbes = 0;
  let statActive = 0;
  let statStarted = performance.now();

  for (;;) {
    if (!running) {
      parallel.flushMutations();
      await new Promise((resolve) => setTimeout(resolve, 80));
      statStarted = performance.now();
      statProbes = 0;
      statActive = 0;
      continue;
    }

    const result = await parallel.stepEpoch(eventsPerBlock);
    statProbes += result.probes;
    statActive += result.activeEvents;

    const elapsed = performance.now() - statStarted;
    if (elapsed >= 500) {
      probesNode.textContent = formatRate((statProbes * 1000) / elapsed);
      activeNode.textContent = formatRate((statActive * 1000) / elapsed);
      fractionNode.textContent = statProbes ? `${((statActive / statProbes) * 100).toFixed(1)}%` : "—";
      parallelismNode.textContent = `${parallel.workerCount} workers × ${result.blocks} blocks`;
      statStarted = performance.now();
      statProbes = 0;
      statActive = 0;
    }
  }
}

simulate().catch((error) => {
  errorNode.textContent = error instanceof Error ? error.stack ?? error.message : String(error);
});
