import { performance } from "node:perf_hooks";
import { averageEventRate, DReg, DRegProgram, Empty, Engine, Res, Sand, SandKernel, SandProgram, Water, WaterProgram } from "../dist/mfm-next.js";

function mb(bytes) {
  return (bytes / 1024 / 1024).toFixed(1);
}

function elementsFor(element) {
  const elements = [Empty, element, Res, DReg, Water];
  return elements.filter((candidate, index) => elements.findIndex((other) => other.name === candidate.name) === index);
}

function fillSparse(engine, element, every = 4) {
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

function measureCreation(width, height, iterations = 5) {
  globalThis.gc?.();
  const start = performance.now();
  for (let i = 0; i < iterations; i++) {
    new Engine({ width, height, elements: [Empty, Sand, Res, DReg, Water], seed: 1 });
  }
  const elapsed = performance.now() - start;

  globalThis.gc?.();
  const retained = new Engine({ width, height, elements: [Empty, Sand, Res, DReg, Water], seed: 1 });
  console.log(`create ${width}x${height}: ${(elapsed / iterations).toFixed(1)}ms avg, grid storage ${mb(retained.grid.storageBytes)}MB`);
  return retained;
}

function measureSimulation(label, element, fill, frames = 60) {
  const engine = new Engine({ width: 256, height: 128, elements: elementsFor(element), seed: 0xdecafbad });
  fill(engine, element);

  const updatesPerFrame = engine.width * engine.height;
  const start = performance.now();
  for (let frame = 0; frame < frames; frame++) {
    engine.step(updatesPerFrame);
  }
  const elapsed = performance.now() - start;
  const updates = frames * updatesPerFrame;
  console.log(`${label}: ${(updates / elapsed / 1000).toFixed(2)}M events/s, AER ${averageEventRate(updates, engine.width * engine.height, elapsed).toFixed(1)}/site/s`);
}

function measureProbeSimulation(label, element, fill, frames = 60) {
  const engine = new Engine({ width: 256, height: 128, elements: elementsFor(element), seed: 0xdecafbad });
  fill(engine, element);

  const probesPerFrame = engine.width * engine.height;
  const start = performance.now();
  for (let frame = 0; frame < frames; frame++) {
    engine.stepProbes(probesPerFrame);
  }
  const elapsed = performance.now() - start;
  const probes = frames * probesPerFrame;
  console.log(`${label}: ${(probes / elapsed / 1000).toFixed(2)}M probes/s, AER ${averageEventRate(probes, engine.width * engine.height, elapsed).toFixed(1)}/site/s`);
}

for (const [width, height] of [[64, 64], [256, 128], [512, 256]]) {
  measureCreation(width, height);
}

measureSimulation("high-level sparse sand 256x128", Sand, (e, el) => fillSparse(e, el));
measureSimulation("program sparse sand 256x128", SandProgram, (e, el) => fillSparse(e, el));
measureSimulation("kernel sparse sand 256x128", SandKernel, (e, el) => fillSparse(e, el));
measureSimulation("high-level dense sand 256x128", Sand, fillDense);
measureSimulation("program dense sand 256x128", SandProgram, fillDense);
measureSimulation("kernel dense sand 256x128", SandKernel, fillDense);
measureSimulation("high-level sparse dreg 256x128", DReg, (e, el) => fillSparse(e, el));
measureSimulation("program sparse dreg 256x128", DRegProgram, (e, el) => fillSparse(e, el));
measureSimulation("program sparse water 256x128", WaterProgram, (e, el) => fillSparse(e, el));

measureProbeSimulation("probe-comparable sparse sand 256x128", Sand, (e, el) => fillSparse(e, el));
measureProbeSimulation("probe-comparable sparse dreg 256x128", DReg, (e, el) => fillSparse(e, el));
measureProbeSimulation("probe-comparable sparse compiled-dreg 256x128", DRegProgram, (e, el) => fillSparse(e, el));
measureProbeSimulation("probe-comparable dense sand 256x128", Sand, fillDense);
