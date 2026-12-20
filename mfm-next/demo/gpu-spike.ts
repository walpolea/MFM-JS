/* WebGPU compute spike: phased block-parallel sand. Throwaway prototype. */

const out = document.getElementById("out") as HTMLPreElement;
const canvas = document.getElementById("view") as HTMLCanvasElement;
const log = (line: string) => { out.textContent += `\n${line}`; console.log(line); };

const shader = `
struct Params {
  ox: u32, oy: u32, px: u32, py: u32, epoch: u32,
  width: u32, height: u32, latticeWidth: u32,
}
@group(0) @binding(0) var<uniform> params: Params;
@group(0) @binding(1) var<storage, read_write> types: array<u32>;

fn hash(x: u32) -> u32 {
  var h = x;
  h ^= h >> 16u;
  h *= 0x7feb352du;
  h ^= h >> 15u;
  h *= 0x846ca68bu;
  h ^= h >> 16u;
  return h;
}

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let lx = gid.x % params.latticeWidth;
  let ly = gid.x / params.latticeWidth;
  let x = lx * 3u + ((params.ox + params.px) % 3u);
  let y = ly * 3u + ((params.oy + params.py) % 3u);
  if (x >= params.width || y >= params.height) { return; }

  let cell = y * params.width + x;
  if (types[cell] != 1u) { return; }

  if (y + 1u >= params.height) { return; }
  let below = cell + params.width;
  if (types[below] == 0u) {
    types[below] = 1u;
    types[cell] = 0u;
    return;
  }

  let rng = hash(cell ^ (params.epoch * 0x9e3779b9u));
  let firstLeft = (rng & 1u) == 0u;
  for (var attempt = 0u; attempt < 2u; attempt++) {
    let goLeft = (attempt == 0u) == firstLeft;
    if (goLeft && x == 0u) { continue; }
    if (!goLeft && x + 1u >= params.width) { continue; }
    let dx = select(1u, 0xffffffffu, goLeft); // -1 as u32 wraparound
    let nx = x + dx;
    let dest = below + dx;
    if (nx < params.width && types[dest] == 0u) {
      types[dest] = 1u;
      types[cell] = 0u;
      return;
    }
  }
}
`;

async function main() {
  out.textContent = "gpu spike";
  if (!navigator.gpu) { log("WebGPU unavailable"); return; }
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) { log("no adapter"); return; }
  const device = await adapter.requestDevice();
  log(`adapter acquired`);

  const width = 1024;
  const height = 512;
  const cellCount = width * height;

  const typesBuffer = device.createBuffer({
    size: cellCount * 4,
    usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC,
  });

  // dense-ish fill: top 60% sand over empty, with some noise gaps
  const initial = new Uint32Array(cellCount);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (y < height * 0.6 && (x * 7 + y * 13) % 11 > 0) initial[y * width + x] = 1;
    }
  }
  let sandCount = 0;
  for (const v of initial) sandCount += v;
  device.queue.writeBuffer(typesBuffer, 0, initial);
  log(`grid ${width}x${height}, initial sand ${sandCount}`);

  const stride = 256;
  const epochsPerSubmit = 10;
  const slotsPerSubmit = epochsPerSubmit * 9;
  const epochBuffer = device.createBuffer({ size: stride * slotsPerSubmit, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });

  const module = device.createShaderModule({ code: shader });
  const bindLayout = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: "uniform", hasDynamicOffset: true } },
      { binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: "storage" } },
    ],
  });
  const pipeline = device.createComputePipeline({
    layout: device.createPipelineLayout({ bindGroupLayouts: [bindLayout] }),
    compute: { module, entryPoint: "main" },
  });

  const latticeWidth = Math.ceil(width / 3);
  const latticeHeight = Math.ceil(height / 3);
  const latticeCells = latticeWidth * latticeHeight;
  const workgroups = Math.ceil(latticeCells / 64);

  const bindGroup = device.createBindGroup({
    layout: bindLayout,
    entries: [
      { binding: 0, resource: { buffer: epochBuffer, offset: 0, size: 32 } },
      { binding: 1, resource: { buffer: typesBuffer } },
    ],
  });

  const uniformScratch = new Uint32Array((stride * slotsPerSubmit) / 4);
  const writeBatchUniforms = (firstEpoch: number) => {
    for (let e = 0; e < epochsPerSubmit; e++) {
      const ox = (Math.random() * 3) | 0;
      const oy = (Math.random() * 3) | 0;
      const order = [0, 1, 2, 3, 4, 5, 6, 7, 8];
      for (let i = 8; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [order[i], order[j]] = [order[j], order[i]]; }
      for (let slot = 0; slot < 9; slot++) {
        const phase = order[slot];
        const base = ((e * 9 + slot) * stride) / 4;
        uniformScratch[base + 0] = ox;
        uniformScratch[base + 1] = oy;
        uniformScratch[base + 2] = phase % 3;
        uniformScratch[base + 3] = (phase / 3) | 0;
        uniformScratch[base + 4] = firstEpoch + e;
        uniformScratch[base + 5] = width;
        uniformScratch[base + 6] = height;
        uniformScratch[base + 7] = latticeWidth;
      }
    }
    device.queue.writeBuffer(epochBuffer, 0, uniformScratch);
  };

  const encodeEpoch = (pass: GPUComputePassEncoder, epochIndexInBatch: number) => {
    for (let slot = 0; slot < 9; slot++) {
      pass.setBindGroup(0, bindGroup, [(epochIndexInBatch * 9 + slot) * stride]);
      pass.dispatchWorkgroups(workgroups);
    }
  };

  const staging = device.createBuffer({ size: cellCount * 4, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  const ctx = canvas.getContext("2d")!;
  const render = async () => {
    const enc = device.createCommandEncoder();
    enc.copyBufferToBuffer(typesBuffer, 0, staging, 0, cellCount * 4);
    device.queue.submit([enc.finish()]);
    await staging.mapAsync(GPUMapMode.READ);
    const data = new Uint32Array(staging.getMappedRange().slice(0));
    staging.unmap();
    const image = ctx.createImageData(width, height);
    let count = 0;
    for (let i = 0; i < cellCount; i++) {
      const sand = data[i] === 1;
      if (sand) count++;
      const o = i * 4;
      image.data[o] = sand ? 255 : 20;
      image.data[o + 1] = sand ? 221 : 20;
      image.data[o + 2] = sand ? 0 : 30;
      image.data[o + 3] = 255;
    }
    const small = document.createElement("canvas");
    small.width = width; small.height = height;
    small.getContext("2d")!.putImageData(image, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(small, 0, 0, canvas.width, canvas.height);
    return count;
  };

  // warmup + correctness render
  writeBatchUniforms(0);
  let encoder = device.createCommandEncoder();
  {
    const pass = encoder.beginComputePass();
    pass.setPipeline(pipeline);
    encodeEpoch(pass, 0);
    pass.end();
  }
  device.queue.submit([encoder.finish()]);
  await device.queue.onSubmittedWorkDone();
  const afterOne = await render();
  log(`after 1 epoch: sand ${afterOne} (conservation ${afterOne === sandCount ? "OK" : "FAIL"})`);

  // measurement
  const measureSeconds = 3;
  let epochs = 0;
  const start = performance.now();
  let lastRender = start;
  let now = start;
  while ((now = performance.now()) - start < measureSeconds * 1000) {
    writeBatchUniforms(epochs);
    encoder = device.createCommandEncoder();
    const pass = encoder.beginComputePass();
    pass.setPipeline(pipeline);
    for (let e = 0; e < epochsPerSubmit; e++) encodeEpoch(pass, e);
    pass.end();
    device.queue.submit([encoder.finish()]);
    epochs += epochsPerSubmit;
    await device.queue.onSubmittedWorkDone();
    if (now - lastRender > 700) {
      lastRender = now;
      render();
    }
  }
  const elapsed = (performance.now() - start) / 1000;
  const events = epochs * cellCount;
  const mps = events / elapsed / 1e6;
  log(`measured: ${epochs} epochs in ${elapsed.toFixed(2)}s`);
  log(`events/sec: ${(mps).toFixed(1)}M  (centers x epochs)`);
  const finalCount = await render();
  log(`final sand ${finalCount} (conservation ${finalCount === sandCount ? "OK" : "FAIL"})`);
  log(`comparison: CPU dense sand currently ~90M probes/s on this machine`);
}

main().catch((error) => log(`error: ${error?.stack ?? error}`));
