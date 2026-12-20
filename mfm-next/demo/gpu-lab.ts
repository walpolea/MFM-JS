import { Engine, ElementRegistry, Empty, Res, SandProgram, WaterProgram, DRegProgram, DReg, defineElement, i32 } from "../src/main";
import { selectRandom, ifTarget, chance, moveTarget, swapTarget, sequence, writeSelf, ifSelfState, destroySelf, neighborCount, targetAny } from "../src/main";
import { EW } from "../src/main";
import { GpuEngine } from "../src/gpu/engine";
import { GpuHybridEngine } from "../src/gpu/hybrid";
import type { ElementDefinition } from "../src/main";

const out = document.getElementById("out")!;
const lines: string[] = [];
const log = (line: string) => {
  lines.push(line);
  out.textContent = lines.join("\n");
  console.log(line);
};

const mean = (values: number[]): number => values.reduce((a, b) => a + b, 0) / values.length;
const variance = (values: number[]): number => {
  const m = mean(values);
  return values.reduce((a, b) => a + (b - m) * (b - m), 0) / Math.max(1, values.length - 1);
};

function countTypes(types: ArrayLike<number>, width: number, height: number, ids: Record<string, number>) {
  const counts: Record<string, number> = {};
  const comY: Record<string, number> = {};
  const ySum: Record<string, number> = {};
  for (const name of Object.keys(ids)) {
    counts[name] = 0;
    ySum[name] = 0;
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const t = types[y * width + x];
      for (const [name, id] of Object.entries(ids)) {
        if (t === id) {
          counts[name]++;
          ySum[name] += y;
        }
      }
    }
  }
  for (const name of Object.keys(ids)) comY[name] = counts[name] ? ySum[name] / counts[name] : 0;
  return { counts, comY };
}

function xorshift(seed: number) {
  let s = seed >>> 0;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 0xffffffff;
  };
}

interface ScenarioResult {
  label: string;
  zscores: number[];
  conservationFailures: string[];
}

async function runScenario(config: {
  label: string;
  elements: ElementDefinition[];
  width: number;
  height: number;
  epochs: number;
  replicas: number;
  scene: (rand: () => number, ids: Record<string, number>) => Uint16Array;
  ids: Record<string, string>; // stat name -> type name
  conserved: string[]; // stat names that must be exactly conserved
  zstats: string[]; // stat names whose com-y is z-compared
  countZstats?: string[]; // stat names whose COUNT is z-compared (non-conserved types)
}): Promise<ScenarioResult> {
  const { width, height, epochs, replicas } = config;
  const registry = new ElementRegistry(config.elements);
  const ids: Record<string, number> = {};
  for (const [stat, typeName] of Object.entries(config.ids)) ids[stat] = registry.resolveType(typeName);

  const initialScenes: Uint16Array[] = [];
  const initialStats: ReturnType<typeof countTypes>[] = [];
  for (let r = 0; r < replicas; r++) {
    const scene = config.scene(xorshift(1000 + r * 77), ids);
    initialScenes.push(scene);
    initialStats.push(countTypes(scene, width, height, ids));
  }

  const gpu = await GpuEngine.create({ width, height, elements: config.elements, seed: 12345 });
  const gpuStats: ReturnType<typeof countTypes>[] = [];
  for (let r = 0; r < replicas; r++) {
    gpu.uploadScene(initialScenes[r]);
    await gpu.runEpochs(epochs);
    const download = await gpu.downloadScene();
    gpuStats.push(countTypes(download.types, width, height, ids));
  }
  gpu.destroy();

  const cpuStats: ReturnType<typeof countTypes>[] = [];
  const cpuEpochStats: ReturnType<typeof countTypes>[] = [];
  for (let r = 0; r < replicas; r++) {
    const engine = new Engine({ width, height, elements: config.elements, seed: 5000 + r, activeOnly: false });
    for (let i = 0; i < width * height; i++) {
      if (initialScenes[r][i] !== 0) engine.paint(i % width, Math.floor(i / width), initialScenes[r][i]);
    }
    engine.stepProbes(epochs * width * height);
    const types = new Uint16Array(width * height);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) types[y * width + x] = engine.typeAt(x, y);
    cpuStats.push(countTypes(types, width, height, ids));

    // without-replacement epoch probing: shuffle centers, probe each exactly once per epoch.
    // this matches the GPU probing model and isolates compiler semantics from probing statistics.
    const engine2 = new Engine({ width, height, elements: config.elements, seed: 5000 + r, activeOnly: false });
    for (let i = 0; i < width * height; i++) {
      if (initialScenes[r][i] !== 0) engine2.paint(i % width, Math.floor(i / width), initialScenes[r][i]);
    }
    const order = Array.from({ length: width * height }, (_, i) => i);
    const rand2 = xorshift(9100 + r);
    for (let epoch = 0; epoch < epochs; epoch++) {
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(rand2() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      for (const ordinal of order) engine2.runEventAt(ordinal % width, Math.floor(ordinal / width));
    }
    const types2 = new Uint16Array(width * height);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) types2[y * width + x] = engine2.typeAt(x, y);
    cpuEpochStats.push(countTypes(types2, width, height, ids));
  }

  const conservationFailures: string[] = [];
  for (const stat of config.conserved) {
    for (let r = 0; r < replicas; r++) {
      if (gpuStats[r].counts[stat] !== initialStats[r].counts[stat]) conservationFailures.push(`gpu ${stat} replica ${r}: ${initialStats[r].counts[stat]} -> ${gpuStats[r].counts[stat]}`);
      if (cpuStats[r].counts[stat] !== initialStats[r].counts[stat]) conservationFailures.push(`cpu ${stat} replica ${r}: ${initialStats[r].counts[stat]} -> ${cpuStats[r].counts[stat]}`);
    }
  }

  const zscores: number[] = [];
  const compare = (name: string, pick: (s: ReturnType<typeof countTypes>) => number) => {
    const g = gpuStats.map(pick);
    const c = cpuStats.map(pick);
    const ce = cpuEpochStats.map(pick);
    const gm = mean(g), cm = mean(c), cem = mean(ce);
    const se = Math.sqrt(variance(g) / g.length + variance(c) / c.length);
    const z = se > 1e-9 ? (gm - cm) / se : Math.abs(gm - cm) < 1e-9 ? 0 : 99;
    const se2 = Math.sqrt(variance(g) / g.length + variance(ce) / ce.length);
    const z2 = se2 > 1e-9 ? (gm - cem) / se2 : Math.abs(gm - cem) < 1e-9 ? 0 : 99;
    zscores.push(Math.abs(z2));
    log(`  ${name}: gpu ${gm.toFixed(2)}, cpu-random ${cm.toFixed(2)} (z ${z.toFixed(2)}), cpu-epoch ${cem.toFixed(2)} (z ${z2.toFixed(2)})${Math.abs(z2) >= 4 ? " MISMATCH" : ""}`);
  };
  for (const stat of config.zstats) compare(`${stat} com-y`, (s) => s.comY[stat]);
  for (const stat of config.countZstats ?? []) compare(`${stat} count`, (s) => s.counts[stat]);

  if (conservationFailures.length === 0) log(`  conservation exact: OK`);
  else log(`  conservation FAILURES: ${conservationFailures.slice(0, 3).join("; ")}`);

  return { label: config.label, zscores, conservationFailures };
}

// test-only element exercising state, sequence, counting, destruction IR nodes
const CounterBug = defineElement({
  name: "COUNTERBUG",
  color: 0x00ff88,
  state: { energy: i32(30) },
  program: [
    neighborCount(EW.ADJACENT8WAY, "COUNTERBUG").gte(5, [destroySelf()]),
    targetAny(EW.ADJACENT4WAY).is("EMPTY").chance(3).mutate("COUNTERBUG"),
    sequence([
      writeSelf("energy", 1, "subtract"),
      ifSelfState("energy", "lte", 0, [destroySelf()]),
    ]),
  ],
});

// dreg variant with res creation disabled so GPU/CPU scenes don't diverge on
// imperative RES behavior (RES is inert on GPU)
const DRegNoRes = defineElement({
  name: "DREG_PROGRAM",
  color: 0xff2020,
  classes: ["DREG"],
  state: {
    pDREG_CREATE: i32(1000),
    pRES_CREATE: i32(0),
    pDREG_DESTROY: i32(10),
    pANY_DESTROY: i32(100),
  },
  program: DRegProgram.program,
});

async function validate() {
  log("== gpu validation harness ==");
  const results: ScenarioResult[] = [];

  results.push(
    await runScenario({
      label: "sand settling",
      elements: [Empty, SandProgram],
      width: 64,
      height: 64,
      epochs: 150,
      replicas: 8,
      ids: { sand: "SAND_PROGRAM" },
      conserved: ["sand"],
      zstats: ["sand"],
      scene: (rand, ids) => {
        const types = new Uint16Array(64 * 64);
        for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (y < 32 && rand() < 0.7) types[y * 64 + x] = ids.sand;
        return types;
      },
    })
  );
  log("scenario sand settling done");

  results.push(
    await runScenario({
      label: "sand+water mixing",
      elements: [Empty, SandProgram, WaterProgram],
      width: 64,
      height: 64,
      epochs: 200,
      replicas: 8,
      ids: { sand: "SAND_PROGRAM", water: "WATER_PROGRAM" },
      conserved: ["sand", "water"],
      zstats: ["sand", "water"],
      scene: (rand, ids) => {
        const types = new Uint16Array(64 * 64);
        for (let y = 0; y < 64; y++) {
          for (let x = 0; x < 64; x++) {
            if (y >= 16 && y < 48) {
              const r = rand();
              if (r < 0.4) types[y * 64 + x] = ids.sand;
              else if (r < 0.8) types[y * 64 + x] = ids.water;
            }
          }
        }
        return types;
      },
    })
  );
  log("scenario sand+water mixing done");

  results.push(
    await runScenario({
      label: "dreg replication/destruction",
      elements: [Empty, Res, DRegNoRes],
      width: 64,
      height: 64,
      epochs: 150,
      replicas: 8,
      ids: { dreg: "DREG_PROGRAM" },
      conserved: [],
      zstats: [],
      countZstats: ["dreg"],
      scene: (rand, ids) => {
        const types = new Uint16Array(64 * 64);
        for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (rand() < 0.05) types[y * 64 + x] = ids.dreg;
        return types;
      },
    })
  );
  log("scenario dreg done");

  results.push(
    await runScenario({
      label: "state/counting/sequence (counterbug)",
      elements: [Empty, CounterBug],
      width: 64,
      height: 64,
      epochs: 100,
      replicas: 8,
      ids: { bug: "COUNTERBUG" },
      conserved: [],
      zstats: [],
      countZstats: ["bug"],
      scene: (rand, ids) => {
        const types = new Uint16Array(64 * 64);
        for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (rand() < 0.15) types[y * 64 + x] = ids.bug;
        return types;
      },
    })
  );
  log("scenario counterbug done");

  let allOk = true;
  for (const result of results) {
    const worst = Math.max(0, ...result.zscores);
    const ok = worst < 4 && result.conservationFailures.length === 0;
    if (!ok) allOk = false;
    log(`${result.label}: worst |z| ${worst.toFixed(2)}, conservation ${result.conservationFailures.length === 0 ? "ok" : "FAIL"} -> ${ok ? "PASS" : "FAIL"}`);
  }
  log(allOk ? "VALIDATION PASSED" : "VALIDATION FAILED");
  return allOk;
}

async function bench() {
  log("== gpu throughput benchmark ==");
  const width = 1024, height = 512;

  for (const config of [
    { label: "sand-only registry (radius 1, 9 phases)", elements: [Empty, SandProgram] as ElementDefinition[] },
    { label: "mixed registry (water radius 4, 81 phases)", elements: [Empty, Res, SandProgram, WaterProgram, DRegProgram] as ElementDefinition[] },
  ]) {
    const gpu = await GpuEngine.create({ width, height, elements: config.elements, seed: 999 });
    const registry = gpu.registry;
    const sandId = registry.resolveType("SAND_PROGRAM");
    const types = new Uint16Array(width * height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (y < height * 0.6 && (x * 7 + y * 13) % 11 > 0) types[y * width + x] = sandId;
      }
    }
    gpu.uploadScene(types);

    await gpu.runEpochs(20);

    const startEpochs = gpu.epochsRun;
    const start = performance.now();
    while (performance.now() - start < 3000) {
      await gpu.runEpochs(300);
    }
    const epochs = gpu.epochsRun - startEpochs;
    const seconds = (performance.now() - start) / 1000;
    const eventsPerSec = (epochs * width * height) / seconds / 1e6;
    log(`${config.label}: ${(epochs / seconds).toFixed(0)} epochs/sec -> ${eventsPerSec.toFixed(1)}M events/sec`);

    const download = await gpu.downloadScene();
    let delta = 0;
    let initialSand = 0;
    for (let i = 0; i < types.length; i++) {
      if (types[i] === sandId) initialSand++;
      if (download.types[i] === sandId) delta++;
    }
    log(`  conservation: ${initialSand} -> ${delta} (${initialSand === delta ? "OK" : "FAIL"})`);
    gpu.destroy();
  }
  log("comparison: cpu dense sand ~90M probes/sec on this machine");

  // scaling test: is throughput dispatch-encode-bound or gpu-work-bound?
  log("== grid-size scaling (mixed radius-4 registry) ==");
  const mixedElements: ElementDefinition[] = [Empty, Res, SandProgram, WaterProgram, DRegProgram];
  for (const [w, h] of [[256, 256], [1024, 512], [2048, 1024], [4096, 2048]] as const) {
    const gpu = await GpuEngine.create({ width: w, height: h, elements: mixedElements, seed: 7 });
    const registry = gpu.registry;
    const sandId = registry.resolveType("SAND_PROGRAM");
    const types = new Uint16Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (y < h * 0.6 && (x * 7 + y * 13) % 11 > 0) types[y * w + x] = sandId;
    gpu.uploadScene(types);
    await gpu.runEpochs(10);
    const startEpochs = gpu.epochsRun;
    const start = performance.now();
    while (performance.now() - start < 2000) {
      await gpu.runEpochs(300);
    }
    const epochs = gpu.epochsRun - startEpochs;
    const seconds = (performance.now() - start) / 1000;
    log(`${w}x${h}: ${(epochs / seconds).toFixed(0)} epochs/sec -> ${((epochs * w * h) / seconds / 1e9).toFixed(2)}B events/sec`);
    gpu.destroy();
  }
}

async function validateHybrid() {
  log("== hybrid validation: imperative dreg + declarative sand ==");
  const elements: ElementDefinition[] = [Empty, Res, SandProgram, DReg];
  const width = 48, height = 48, epochs = 120, replicas = 6;

  const registry = new ElementRegistry(elements);
  const sandId = registry.resolveType("SAND_PROGRAM");
  const dregId = registry.resolveType("DREG");

  const makeHybridScene = (seed: number): Uint16Array => {
    const rand = xorshift(seed);
    const types = new Uint16Array(width * height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        if (rand() < 0.35) types[i] = sandId;
        else if (rand() < 0.04) types[i] = dregId;
      }
    }
    return types;
  };

  const ids = { sand: sandId, dreg: dregId };
  const hybridStats: { sand: number; dreg: number }[] = [];
  const cpuStats: { sand: number; dreg: number }[] = [];

  for (let r = 0; r < replicas; r++) {
    const scene = makeHybridScene(3000 + r * 31);
    const hybrid = await GpuHybridEngine.create({ width, height, elements, seed: 100 + r });
    hybrid.uploadScene(scene);
    await hybrid.runHybridEpochs(epochs);
    const download = await hybrid.gpu.downloadScene();
    let sand = 0, dreg = 0;
    for (let i = 0; i < width * height; i++) {
      if (download.types[i] === sandId) sand++;
      else if (download.types[i] === dregId) dreg++;
    }
    hybridStats.push({ sand, dreg });
    hybrid.destroy();
  }
  log(`hybrid: ${replicas} replicas x ${epochs} epochs done`);

  for (let r = 0; r < replicas; r++) {
    const scene = makeHybridScene(3000 + r * 31);
    const engine = new Engine({ width, height, elements, seed: 200 + r, activeOnly: false });
    for (let i = 0; i < width * height; i++) {
      if (scene[i] !== 0) engine.paint(i % width, Math.floor(i / width), scene[i]);
    }
    // without-replacement epoch probing to match hybrid semantics
    const order = Array.from({ length: width * height }, (_, i) => i);
    const rand = xorshift(8100 + r);
    for (let epoch = 0; epoch < epochs; epoch++) {
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      for (const ordinal of order) engine.runEventAt(ordinal % width, Math.floor(ordinal / width));
    }
    let sand = 0, dreg = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const t = engine.typeAt(x, y);
        if (t === sandId) sand++;
        else if (t === dregId) dreg++;
      }
    }
    cpuStats.push({ sand, dreg });
  }
  log(`cpu: ${replicas} replicas done`);

  for (const key of ["sand", "dreg"] as const) {
    const g = hybridStats.map((s) => s[key]);
    const c = cpuStats.map((s) => s[key]);
    const gm = mean(g), cm = mean(c);
    const se = Math.sqrt(variance(g) / g.length + variance(c) / c.length);
    const z = se > 1e-9 ? (gm - cm) / se : Math.abs(gm - cm) < 1e-9 ? 0 : 99;
    log(`  ${key} count: hybrid ${gm.toFixed(1)}, cpu-epoch ${cm.toFixed(1)}, z ${z.toFixed(2)}${Math.abs(z) >= 4 ? " MISMATCH" : " ok"}`);
  }
}

async function benchHybrid() {
  log("== hybrid throughput benchmark ==");
  const width = 1024, height = 512;
  const elements: ElementDefinition[] = [Empty, Res, SandProgram, WaterProgram, DReg];
  const registry = new ElementRegistry(elements);
  const sandId = registry.resolveType("SAND_PROGRAM");
  const dregId = registry.resolveType("DREG");

  const types = new Uint16Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (y < height * 0.6 && (x * 7 + y * 13) % 11 > 0) types[y * width + x] = sandId;
    }
  }
  // sparse imperative agents
  for (let i = 0; i < 20; i++) {
    types[(height / 2) * width + 100 + i * 40] = dregId;
  }

  const hybrid = await GpuHybridEngine.create({ width, height, elements, seed: 5 });
  (window as unknown as { debugHybrid: GpuHybridEngine }).debugHybrid = hybrid;
  hybrid.uploadScene(types);
  await hybrid.runHybridEpochs(3);

  const start = performance.now();
  let epochs = 0;
  while (performance.now() - start < 3000) {
    await hybrid.runHybridEpochs(5);
    epochs += 5;
  }
  const seconds = (performance.now() - start) / 1000;
  const eps = epochs / seconds;
  log(`hybrid (20 imperative dreg in dense sand): ${eps.toFixed(0)} epochs/sec -> ${((eps * width * height) / 1e6).toFixed(0)}M events/sec`);
  // bisection: measure with individual stages disabled (physics-breaking, measurement only)
  for (const stage of ["writeback", "corridorDownload", "gpuRound"] as const) {
    const h2 = await GpuHybridEngine.create({ width, height, elements, seed: 5 });
    h2.uploadScene(types);
    h2.debugDisable[stage] = true;
    await h2.runHybridEpochs(2);
    const s2 = performance.now();
    let e2 = 0;
    while (performance.now() - s2 < 1500) {
      await h2.runHybridEpochs(5);
      e2 += 5;
    }
    const eps2 = e2 / ((performance.now() - s2) / 1000);
    log(`  bisect no-${stage}: ${eps2.toFixed(0)} epochs/sec`);
    h2.destroy();
  }

  const tm = hybrid.epochTiming;
  const n = Math.max(1, tm.epochs);
  log(`  epoch phase ms: typesDl ${(tm.downloadTypes / n).toFixed(1)} scan ${(tm.scan / n).toFixed(1)} corrDl ${(tm.downloadCorridors / n).toFixed(1)} populate ${(tm.populate / n).toFixed(1)} sweep ${(tm.sweep / n).toFixed(1)} writeback ${(tm.writeback / n).toFixed(1)}`);
  // intentionally not destroyed: exposed as window.debugHybrid for interactive analysis

  // pure-cpu reference for comparison
  const engine = new Engine({ width, height, elements, seed: 5, activeOnly: false });
  const cpuStart = performance.now();
  let probes = 0;
  while (performance.now() - cpuStart < 1500) {
    engine.stepProbes(20000);
    probes += 20000;
  }
  const cpuSeconds = (performance.now() - cpuStart) / 1000;
  log(`cpu sequential reference: ${(probes / cpuSeconds / 1e6).toFixed(0)}M probes/sec`);
}

(async () => {
  try {
    if (!navigator.gpu) {
      log("WebGPU NOT available");
      return;
    }
    if (!location.search.includes("benchonly") && !location.search.includes("hybridonly")) {
      await validate();
      await validateHybrid();
    }
    if (!location.search.includes("hybridonly")) await bench();
    await benchHybrid();
    log("== done ==");
  } catch (error) {
    log(`ERROR: ${error instanceof Error ? error.message : String(error)}`);
    console.error(error);
  }
})();
