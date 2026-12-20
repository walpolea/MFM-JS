import { Empty, Res, SandProgram, WaterProgram, DReg, Looper, LoopWall, LoopDirector, WonkyDirector } from "../src/main";
import { GpuHybridEngine } from "../src/gpu/hybrid";
import type { ElementDefinition } from "../src/main";

const canvas = document.getElementById("view") as HTMLCanvasElement;
const status = document.getElementById("status")!;
const paletteEl = document.getElementById("palette")!;
const brushEl = document.getElementById("brush") as HTMLInputElement;
const pauseEl = document.getElementById("pause") as HTMLButtonElement;
const clearEl = document.getElementById("clear") as HTMLButtonElement;

const WIDTH = 1024;
const HEIGHT = 512;

const renderShader = `
struct VertexOut {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
}
@group(0) @binding(0) var<storage, read> types: array<u32>;
@group(0) @binding(1) var<storage, read> colors: array<u32>;

@vertex
fn vs(@builtin(vertex_index) vi: u32) -> VertexOut {
  var positions = array<vec2f, 6>(
    vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(-1.0, 1.0),
    vec2f(-1.0, 1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0)
  );
  var out: VertexOut;
  let p = positions[vi];
  out.pos = vec4f(p, 0.0, 1.0);
  out.uv = vec2f((p.x + 1.0) * 0.5, (1.0 - p.y) * 0.5);
  return out;
}

@fragment
fn fs(in: VertexOut) -> @location(0) vec4f {
  let x = u32(in.uv.x * ${WIDTH}.0);
  let y = u32(in.uv.y * ${HEIGHT}.0);
  let cell = y * ${WIDTH}u + x;
  let packed = colors[types[cell]];
  let r = f32((packed >> 16u) & 0xffu) / 255.0;
  let g = f32((packed >> 8u) & 0xffu) / 255.0;
  let b = f32(packed & 0xffu) / 255.0;
  return vec4f(r, g, b, 1.0);
}
`;

async function start() {
  if (!navigator.gpu) {
    status.textContent = "WebGPU not available";
    return;
  }
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) throw new Error("no adapter");
  const device = await adapter.requestDevice();

  const elements: ElementDefinition[] = [Empty, Res, SandProgram, WaterProgram, DReg, Looper, LoopWall, LoopDirector, WonkyDirector];
  const hybrid = await GpuHybridEngine.create({ width: WIDTH, height: HEIGHT, elements, seed: 42, device });
  const gpu = hybrid.gpu;
  const registry = gpu.registry;

  status.textContent = `ready: spacing ${gpu.compiled.spacing}, ${gpu.compiled.phases} phases/epoch`;

  // --- color table ---
  const colorData = new Uint32Array(registry.elements.length);
  registry.elements.forEach((element, id) => {
    colorData[id] = element.color >>> 0;
  });
  const colorBuffer = device.createBuffer({ size: Math.max(4, colorData.byteLength), usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
  device.queue.writeBuffer(colorBuffer, 0, colorData);

  // --- render pipeline ---
  const context = canvas.getContext("webgpu")!;
  const format = navigator.gpu.getPreferredCanvasFormat();
  context.configure({ device, format, alphaMode: "opaque" });

  const module = device.createShaderModule({ code: renderShader });
  const renderPipeline = device.createRenderPipeline({
    layout: "auto",
    vertex: { module, entryPoint: "vs" },
    fragment: { module, entryPoint: "fs", targets: [{ format }] },
    primitive: { topology: "triangle-list" },
  });
  const renderBind = device.createBindGroup({
    layout: renderPipeline.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: { buffer: gpu.typesBuffer } },
      { binding: 1, resource: { buffer: colorBuffer } },
    ],
  });

  function render() {
    const encoder = device.createCommandEncoder();
    const pass = encoder.beginRenderPass({
      colorAttachments: [
        {
          view: context.getCurrentTexture().createView(),
          loadOp: "clear",
          storeOp: "store",
          clearValue: { r: 0, g: 0, b: 0, a: 1 },
        },
      ],
    });
    pass.setPipeline(renderPipeline);
    pass.setBindGroup(0, renderBind);
    pass.draw(6);
    pass.end();
    device.queue.submit([encoder.finish()]);
  }

  // --- palette ---
  const paintables: { name: string; imperative: boolean }[] = [
    { name: "SAND_PROGRAM", imperative: false },
    { name: "WATER_PROGRAM", imperative: false },
    { name: "DREG", imperative: true },
    { name: "LOOPER", imperative: true },
    { name: "EMPTY", imperative: false },
  ];
  let paintType = registry.resolveType("LOOPER");
  for (const { name, imperative } of paintables) {
    const id = registry.resolveType(name);
    const button = document.createElement("button");
    button.textContent = name.replace("_PROGRAM", "").replace("EMPTY", "ERASE");
    if (imperative) button.classList.add("imp");
    if (id === paintType) button.classList.add("active");
    button.onclick = () => {
      paintType = id;
      paletteEl.querySelectorAll("button").forEach((b) => b.classList.remove("active"));
      button.classList.add("active");
    };
    paletteEl.appendChild(button);
  }

  // --- painting ---
  let painting = false;
  const paintAt = (clientX: number, clientY: number) => {
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor(((clientX - rect.left) / rect.width) * WIDTH);
    const y = Math.floor(((clientY - rect.top) / rect.height) * HEIGHT);
    const size = parseInt(brushEl.value, 10);
    hybrid.paintRect(x - size / 2, y - size / 2, size, size, paintType);
  };
  canvas.addEventListener("pointerdown", (e) => {
    painting = true;
    paintAt(e.clientX, e.clientY);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (painting) paintAt(e.clientX, e.clientY);
  });
  window.addEventListener("pointerup", () => (painting = false));

  // --- initial scene: sand hill, water pool, a few loopers and dreg ---
  const initial = new Uint16Array(WIDTH * HEIGHT);
  const sandId = registry.resolveType("SAND_PROGRAM");
  const waterId = registry.resolveType("WATER_PROGRAM");
  const looperId = registry.resolveType("LOOPER");
  const dregId = registry.resolveType("DREG");
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const i = y * WIDTH + x;
      if (y < HEIGHT / 3 && x < WIDTH / 2 && (x * 7 + y * 13) % 11 > 0) initial[i] = sandId;
      else if (y < HEIGHT / 3 && x >= WIDTH / 2) initial[i] = waterId;
    }
  }
  for (let i = 0; i < 6; i++) {
    initial[(HEIGHT / 2 + 40) * WIDTH + 150 + i * 140] = looperId;
  }
  for (let i = 0; i < 3; i++) {
    initial[(HEIGHT / 2 + 100) * WIDTH + 300 + i * 200] = dregId;
  }
  hybrid.uploadScene(initial);

  const reset = () => hybrid.uploadScene(initial);
  clearEl.onclick = reset;

  // --- main loops: rendering on rAF, simulation in an independent async loop ---
  let paused = false;
  pauseEl.onclick = () => {
    paused = !paused;
    pauseEl.textContent = paused ? "play" : "pause";
  };

  let statEpochs = 0;
  let statTime = performance.now();
  let lastImperativeCount = 0;

  function frame() {
    render();
    const now = performance.now();
    if (now - statTime > 1000) {
      const eps = (statEpochs / (now - statTime)) * 1000;
      const events = (eps * WIDTH * HEIGHT) / 1e6;
      lastImperativeCount = hybrid.lastSweepCount;
      status.textContent = `${eps.toFixed(1)} epochs/sec — ${events.toFixed(0)}M events/sec — epoch ${hybrid.epochsRun} — ${lastImperativeCount} imperative atoms swept/epoch`;
      statEpochs = 0;
      statTime = now;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // simulation loop: epochs are inherently async (readback round trips), so run
  // them back-to-back as fast as they complete rather than tied to frame rate
  (async () => {
    for (;;) {
      if (paused) {
        await new Promise((resolve) => setTimeout(resolve, 60));
        continue;
      }
      await hybrid.runHybridEpoch();
      statEpochs++;
    }
  })().catch((error) => {
    status.textContent = `SIM ERROR: ${error instanceof Error ? error.message : String(error)}`;
    console.error(error);
  });
}

start().catch((error) => {
  status.textContent = `ERROR: ${error instanceof Error ? error.message : String(error)}`;
  console.error(error);
});
