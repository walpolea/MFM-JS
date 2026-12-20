import test from "node:test";
import assert from "node:assert/strict";
import {
  assignTilesToWorkers,
  averageEventRate,
  boundaryLockIds,
  BrowserTileParallelEngine,
  chance,
  compileMegakernel,
  cornerLockId,
  createDisjointBlockPlan,
  createGridArrays,
  createTileGridLayout,
  createTileLocks,
  defineElement,
  destroySelf,
  DReg,
  DRegProgram,
  Empty,
  Engine,
  ForkBomb,
  EW,
  horizontalEdgeLockId,
  ifSelfState,
  moveAny,
  mutateTarget,
  neighborCount,
  programAccessRadius,
  Res,
  Sand,
  SandProgram,
  selectRandom,
  sequence,
  swapAny,
  targetAny,
  validateDisjointBlockPlan,
  verticalEdgeLockId,
  WaterProgram,
  WINDOW_OFFSETS,
  writeSelf,
  writeTarget,
  SwapWorm,
  ElementRegistry,
} from "../dist/mfm-next.js";

const elements = [Empty, Sand, Res, DReg];

test("grid exposes a 41-site event window with correct cardinal neighbors", () => {
  const engine = new Engine({ width: 6, height: 5, elements, seed: 1 });
  assert.equal(WINDOW_OFFSETS.length, 41);

  engine.runEventAt(3, 2);
  const center = engine.grid.coordinateToIndex(3, 2);
  assert.equal(engine.grid.windowCell(center, 0), center);
  assert.equal(engine.grid.windowCell(center, 1), engine.grid.coordinateToIndex(2, 2));
  assert.equal(engine.grid.windowCell(center, 2), engine.grid.coordinateToIndex(3, 1));
  assert.equal(engine.grid.windowCell(center, 3), engine.grid.coordinateToIndex(3, 3));
  assert.equal(engine.grid.windowCell(center, 4), engine.grid.coordinateToIndex(4, 2));
});

test("event-window edges are invalid but memory accesses remain safe", () => {
  const engine = new Engine({ width: 4, height: 4, elements, seed: 1 });
  const center = engine.grid.coordinateToIndex(0, 0);
  engine.runtime.reset(center);

  assert.equal(engine.runtime.ew.exists(1), false);
  assert.equal(engine.runtime.ew.exists(2), false);
  assert.equal(engine.runtime.ew.exists(3), true);
  assert.equal(engine.runtime.ew.exists(4), true);
  assert.equal(engine.runtime.ew.type(1), -1);
});

test("paint, state defaults, and state overrides use typed storage", () => {
  const engine = new Engine({ width: 3, height: 3, elements, seed: 1 });
  engine.paint(1, 1, DReg);
  assert.equal(engine.readStateAt(1, 1, "pDREG_CREATE"), 1000);

  engine.paint(1, 1, DReg, { pDREG_CREATE: 7 });
  assert.equal(engine.readStateAt(1, 1, "pDREG_CREATE"), 7);
  assert.equal(engine.readStateAt(1, 1, "pRES_CREATE"), 200);
});

test("swap moves complete atom state rather than only the type", () => {
  const engine = new Engine({ width: 5, height: 5, elements, seed: 1 });
  engine.paint(2, 1, DReg, { pDREG_CREATE: 7 });
  const center = engine.grid.coordinateToIndex(2, 1);
  engine.runtime.reset(center);

  assert.equal(engine.runtime.ew.swap(3), true);
  assert.equal(engine.typeNameAt(2, 1), "EMPTY");
  assert.equal(engine.typeNameAt(2, 2), "DREG");
  assert.equal(engine.readStateAt(2, 2, "pDREG_CREATE"), 7);
});

test("move copies the origin and writes the requested leaving element", () => {
  const engine = new Engine({ width: 5, height: 5, elements, seed: 1 });
  engine.paint(2, 1, DReg, { pDREG_CREATE: 9 });
  const center = engine.grid.coordinateToIndex(2, 1);
  engine.runtime.reset(center);

  assert.equal(engine.runtime.ew.move(3, Res), true);
  assert.equal(engine.typeNameAt(2, 1), "RES");
  assert.equal(engine.typeNameAt(2, 2), "DREG");
  assert.equal(engine.readStateAt(2, 2, "pDREG_CREATE"), 9);
});

test("sand falls into empty space through the public behavior API", () => {
  const engine = new Engine({ width: 5, height: 5, elements, seed: 4 });
  engine.paint(2, 1, Sand);
  engine.runEventAt(2, 1);

  assert.equal(engine.typeNameAt(2, 1), "EMPTY");
  assert.equal(engine.typeNameAt(2, 2), "SAND");
});

test("classification queries use names and dynamic class bits", () => {
  const engine = new Engine({ width: 3, height: 3, elements, seed: 1 });
  engine.paint(1, 1, Sand);
  const cell = engine.grid.coordinateToIndex(1, 1);
  engine.runtime.reset(cell);

  assert.equal(engine.runtime.self.is("SAND"), true);
  assert.equal(engine.runtime.self.is("MOVABLE"), true);
  engine.runtime.self.classifyAs("FLOATS");
  assert.equal(engine.runtime.self.is("FLOATS"), true);
  engine.runtime.self.declassify("FLOATS");
  assert.equal(engine.runtime.self.is("FLOATS"), false);
});

test("active scheduling tracks active atoms through swaps and destruction", () => {
  const engine = new Engine({ width: 5, height: 5, elements, seed: 1 });
  assert.equal(engine.grid.activeCount, 0);

  engine.paint(2, 1, Sand);
  assert.equal(engine.grid.activeCount, 1);

  const center = engine.grid.coordinateToIndex(2, 1);
  engine.runtime.reset(center);
  engine.runtime.ew.swap(3);
  assert.equal(engine.grid.activeCount, 1);
  assert.equal(engine.grid.isActive(engine.grid.coordinateToIndex(2, 2)), true);
  assert.equal(engine.grid.isActive(engine.grid.coordinateToIndex(2, 1)), false);

  engine.runtime.reset(engine.grid.coordinateToIndex(2, 2));
  engine.runtime.ew.destroy(0);
  assert.equal(engine.grid.activeCount, 0);
});


test("dynamic regional active scheduling follows moving atoms and clears its worker-local list", () => {
  const engine = new Engine({ width: 5, height: 5, elements, seed: 4 });
  engine.paint(2, 1, Sand);

  const result = engine.stepRegionActiveDynamic(100, 0, 0, 5, 2);
  assert.equal(result.probes, 1);
  assert.equal(result.activeEvents, 1);
  assert.equal(engine.typeNameAt(2, 1), "EMPTY");
  assert.equal(engine.typeNameAt(2, 2), "SAND");
  assert.equal(engine.grid.activeCount, 0);
});

test("dynamic regional active scheduling performs no probes when a region is dormant", () => {
  const engine = new Engine({ width: 5, height: 5, elements, seed: 4 });
  const result = engine.stepRegionActiveDynamic(100, 0, 0, 5, 5);
  assert.deepEqual(result, { probes: 0, activeEvents: 0 });
});

test("disjoint block plans keep concurrent center regions conservatively separated", () => {
  for (let epoch = 0; epoch < 25; epoch++) {
    const plan = createDisjointBlockPlan(256, 128, epoch, 32, 4);
    assert.equal(validateDisjointBlockPlan(plan), true);
    assert.ok(plan.blocks.length > 0);
  }
});

test("disjoint block phases use a full randomly shuffled lattice cycle", () => {
  const first = createDisjointBlockPlan(256, 128, 0, 32, 4);
  const xPhases = new Set();
  const yPhases = new Set();
  const pairs = new Set();
  for (let epoch = 0; epoch < first.pitch * first.pitch; epoch++) {
    const plan = createDisjointBlockPlan(256, 128, epoch, 32, 4);
    xPhases.add(plan.offsetX);
    yPhases.add(plan.offsetY);
    pairs.add(`${plan.offsetX},${plan.offsetY}`);
  }
  assert.equal(xPhases.size, first.pitch);
  assert.equal(yPhases.size, first.pitch);
  assert.equal(pairs.size, first.pitch * first.pitch);
});



test("average event rate is center selections per site per second", () => {
  assert.equal(averageEventRate(1000, 100, 2000), 5);
  assert.equal(averageEventRate(0, 100, 2000), 0);
});

test("shared grids keep active-center metadata worker-local", () => {
  const arrays = createGridArrays(16, 8, true);
  assert.equal(arrays.types.buffer instanceof SharedArrayBuffer, true);
  assert.equal(arrays.activeCenters.buffer instanceof SharedArrayBuffer, false);
  assert.equal(arrays.activeSlots.buffer instanceof SharedArrayBuffer, false);
});

test("tile boundary lock selection covers edges and corners in sorted order", () => {
  const layout = createTileGridLayout(384, 256, 128);
  const tile = layout.tiles.find((candidate) => candidate.column === 1 && candidate.row === 1);
  assert.ok(tile);
  const ids = new Int32Array(8);
  const count = boundaryLockIds(layout, tile, tile.x0, tile.y0, 4, ids);
  const selected = Array.from(ids.slice(0, count));
  assert.deepEqual(selected, [...selected].sort((a, b) => a - b));
  assert.equal(selected.includes(verticalEdgeLockId(layout, tile.column - 1, tile.row)), true);
  assert.equal(selected.includes(horizontalEdgeLockId(layout, tile.column, tile.row - 1)), true);
  assert.equal(selected.includes(cornerLockId(layout, tile.column, tile.row)), true);
});


test("rectangular tile layouts use independent width and height", () => {
  const layout = createTileGridLayout(100, 60, 32, 16);
  assert.equal(layout.tilesX, 4);
  assert.equal(layout.tilesY, 4);
  assert.equal(layout.tiles.length, 16);
  assert.equal(layout.tileWidth, 32);
  assert.equal(layout.tileHeight, 16);
  const last = layout.tiles.at(-1);
  assert.deepEqual([last.x0, last.y0, last.x1, last.y1], [96, 48, 100, 60]);
  assert.throws(() => createTileGridLayout(100, 60, 0, 16), /positive integers/);
});

test("tile assignment balances owned area across workers", () => {
  const layout = createTileGridLayout(300, 200, 128);
  const assignments = assignTilesToWorkers(layout, 3);
  const areas = assignments.map((tiles) => tiles.reduce((sum, tile) => sum + (tile.x1 - tile.x0) * (tile.y1 - tile.y0), 0));
  assert.deepEqual(assignments.flat().map((tile) => tile.id).sort((a, b) => a - b), layout.tiles.map((tile) => tile.id));
  assert.ok(Math.max(...areas) - Math.min(...areas) <= 4096);
});


test("overlapping cross-tile event windows always share a boundary lock", () => {
  const layout = createTileGridLayout(48, 32, 16);
  const firstIds = new Int32Array(8);
  const secondIds = new Int32Array(8);

  for (const first of layout.tiles) {
    for (const second of layout.tiles) {
      if (first === second || Math.abs(first.column - second.column) > 1 || Math.abs(first.row - second.row) > 1) continue;
      for (let firstX = first.x0; firstX < first.x1; firstX++) {
        for (let firstY = first.y0; firstY < first.y1; firstY++) {
          if (boundaryLockIds(layout, first, firstX, firstY, 4, firstIds) === 0) continue;
          const firstLocks = new Set(Array.from(firstIds.slice(0, boundaryLockIds(layout, first, firstX, firstY, 4, firstIds))));
          for (let secondX = second.x0; secondX < second.x1; secondX++) {
            for (let secondY = second.y0; secondY < second.y1; secondY++) {
              if (Math.max(Math.abs(firstX - secondX), Math.abs(firstY - secondY)) > 8) continue;
              const secondCount = boundaryLockIds(layout, second, secondX, secondY, 4, secondIds);
              const overlapping = Array.from(secondIds.slice(0, secondCount)).some((id) => firstLocks.has(id));
              assert.equal(overlapping, true, `unlocked overlap between (${firstX},${firstY}) and (${secondX},${secondY})`);
            }
          }
        }
      }
    }
  }
});

test("browser tile engines expose dynamic fixed-AER control states", () => {
  const engine = new Engine({ width: 16, height: 16, elements, seed: 1, shared: true });
  const parallel = new BrowserTileParallelEngine({ engine, workerCount: 1, tileWidth: 16, tileHeight: 16, targetAer: Number.POSITIVE_INFINITY });
  assert.equal(parallel.control[6], -1);

  parallel.setTargetAer(20.5);
  assert.equal(parallel.targetAer, 20.5);
  assert.equal(parallel.control[6], 20500);

  parallel.setTargetAer(0.0001);
  assert.equal(parallel.control[6], 1);

  parallel.setTargetAer(0);
  assert.equal(parallel.targetAer, 0);
  assert.equal(parallel.control[6], 0);
  assert.throws(() => parallel.setTargetAer(-1), /Invalid target AER/);
});

test("tile interiors beyond the event-window guard require no locks", () => {
  const layout = createTileGridLayout(384, 256, 128);
  const tile = layout.tiles.find((candidate) => candidate.column === 1 && candidate.row === 1);
  assert.ok(tile);
  const ids = new Int32Array(8);
  assert.equal(boundaryLockIds(layout, tile, tile.x0 + 32, tile.y0 + 32, 4, ids), 0);
  assert.equal(boundaryLockIds(layout, tile, tile.x0 + 8, tile.y0 + 32, 4, ids), 0);
  assert.equal(boundaryLockIds(layout, tile, tile.x0 + 7, tile.y0 + 32, 4, ids), 1);
  const locks = createTileLocks(layout, true);
  assert.equal(locks.length, layout.lockCount);
});

test("declarative programs certify exact access radii and imperative elements default conservatively", () => {
  assert.equal(programAccessRadius(SandProgram.program), 1);
  assert.equal(programAccessRadius(DRegProgram.program), 1);
  assert.equal(programAccessRadius(WaterProgram.program), 4);
  assert.equal(programAccessRadius([swapAny(EW.ADJACENT8WAY)]), 1);
  assert.equal(programAccessRadius([moveAny(EW.LAYER3, "EMPTY")]), 3);

  const certified = new Engine({ width: 4, height: 4, elements: [Empty, SandProgram, Res, DReg], seed: 1 }).registry;
  assert.equal(certified.maxAccessRadius, 1);
  assert.equal(certified.elements[certified.resolveType(Empty)].accessRadius, 0);
  assert.equal(certified.elements[certified.resolveType(Res)].accessRadius, 1);
  assert.equal(certified.elements[certified.resolveType(DReg)].accessRadius, 1);

  const Uncertified = defineElement({
    name: "UNCERTIFIED_PROBE",
    behavior: () => {},
  });
  const mixed = new Engine({ width: 4, height: 4, elements: [Empty, SandProgram, Uncertified], seed: 1 }).registry;
  assert.equal(mixed.elements[mixed.resolveType(Uncertified)].accessRadius, 4);
  assert.equal(mixed.maxAccessRadius, 4);

  assert.throws(
    () => new Engine({ width: 4, height: 4, elements: [Empty, defineElement({ name: "BAD_RADIUS", accessRadius: 5, behavior: () => {} })], seed: 1 }),
    /access radius/
  );
});

test("radius-aware interior classification keeps foreign centers beyond conflict range", () => {
  const layout = createTileGridLayout(40, 24, 16);
  for (const guard of [1, 2, 5, 8]) {
    for (const tile of layout.tiles) {
      const width = tile.x1 - tile.x0;
      const height = tile.y1 - tile.y0;
      for (let y = tile.y0; y < tile.y1; y++) {
        for (let x = tile.x0; x < tile.x1; x++) {
          const localX = x - tile.x0;
          const localY = y - tile.y0;
          const nearVertical =
            (localX < guard && tile.x0 > 0) ||
            (width - 1 - localX < guard && tile.x1 < layout.width);
          const nearHorizontal =
            (localY < guard && tile.y0 > 0) ||
            (height - 1 - localY < guard && tile.y1 < layout.height);
          if (nearVertical || nearHorizontal) continue;
          for (const foreign of layout.tiles) {
            if (foreign.id === tile.id) continue;
            const dx = x < foreign.x0 ? foreign.x0 - x : x >= foreign.x1 ? x - foreign.x1 + 1 : 0;
            const dy = y < foreign.y0 ? foreign.y0 - y : y >= foreign.y1 ? y - foreign.y1 + 1 : 0;
            assert.ok(Math.max(dx, dy) > guard, `interior (${x},${y}) guard ${guard} too close to tile ${foreign.id}`);
          }
        }
      }
    }
  }
});


function countType(engine, element) {
  const type = engine.resolve(element);
  let count = 0;
  for (const cell of engine.grid.centers) if (engine.grid.arrays.types[cell] === type) count++;
  return count;
}


test("compiled state arithmetic and comparisons support elementary decay rules", () => {
  const Decaying = defineElement({
    name: "DECAYING",
    state: { energy: 3 },
    program: [
      ifSelfState("energy", "lte", 1, [destroySelf()]),
      writeSelf("energy", -1, "add"),
    ],
  });
  const engine = new Engine({ width: 3, height: 3, elements: [Empty, Decaying], seed: 1 });
  assert.equal(engine.registry.elements[engine.resolve(Decaying)].kernel.name, "fastProgram");
  engine.paint(1, 1, Decaying);

  engine.runEventAt(1, 1);
  assert.equal(engine.readStateAt(1, 1, "energy"), 2);
  engine.runEventAt(1, 1);
  assert.equal(engine.readStateAt(1, 1, "energy"), 1);
  engine.runEventAt(1, 1);
  assert.equal(engine.typeNameAt(1, 1), "EMPTY");
});


test("compiled target mutation and target state writes use the selected event-window site", () => {
  const Battery = defineElement({
    name: "BATTERY",
    state: { charge: 0 },
  });
  const Charger = defineElement({
    name: "CHARGER",
    program: [selectRandom(EW.S, [writeTarget("charge", 5)])],
  });
  const Spawner = defineElement({
    name: "SPAWNER",
    program: [selectRandom(EW.S, [mutateTarget("RES")])],
  });
  const engine = new Engine({ width: 3, height: 3, elements: [Empty, Res, Battery, Charger, Spawner], seed: 1 });
  assert.equal(engine.registry.elements[engine.resolve(Charger)].kernel.name, "fastProgram");

  engine.paint(1, 0, Charger);
  engine.paint(1, 1, Battery);
  engine.runEventAt(1, 0);
  assert.equal(engine.readStateAt(1, 1, "charge"), 5);

  for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) engine.paint(x, y, Empty);
  engine.paint(1, 0, Spawner);
  engine.runEventAt(1, 0);
  assert.equal(engine.typeNameAt(1, 1), "RES");
});

test("generated mutation kernels apply numeric state overrides after type defaults", () => {
  const Battery = defineElement({
    name: "OVERRIDE_BATTERY",
    color: 0x123456,
    classes: ["POWERED"],
    state: { charge: 2 },
  });
  const Spawner = defineElement({
    name: "OVERRIDE_SPAWNER",
    program: [targetAny(EW.S).is("EMPTY").mutate(Battery, { charge: 9 })],
  });
  const engine = new Engine({ width: 3, height: 3, elements: [Empty, Spawner, Battery], seed: 1 });
  assert.equal(engine.registry.elements[engine.resolve(Spawner)].kernel.name, "fastProgram");

  engine.paint(1, 0, Spawner);
  engine.runEventAt(1, 0);
  assert.equal(engine.typeAt(1, 1), engine.resolve(Battery));
  assert.equal(engine.readStateAt(1, 1, "charge"), 9);
  const batteryCell = engine.grid.coordinateToIndex(1, 1);
  assert.equal(engine.grid.arrays.colors[batteryCell], 0x123456);
  assert.equal(engine.grid.arrays.classBits[batteryCell], engine.registry.bitForClassification("POWERED"));
  assert.equal(engine.grid.arrays.ages[batteryCell], 0);
});

test("generated movement kernels match interpreted state, metadata, and active tracking", () => {
  const definitions = (programImplementation) => ({
    Mover: defineElement({
      name: "STATEFUL_DIFFERENTIAL_MOVER",
      state: { charge: 3, mode: 1 },
      programImplementation,
      program: [moveAny(EW.ADJACENT8WAY, "EMPTY", Empty, 1.3)],
    }),
    Swapper: defineElement({
      name: "STATEFUL_DIFFERENTIAL_SWAPPER",
      state: { energy: 2 },
      programImplementation,
      program: [swapAny(EW.S_TRIAD, undefined, 1.7)],
    }),
  });
  const fastDefinitions = definitions("auto");
  const interpretedDefinitions = definitions("interpreted");
  const fastEngine = new Engine({ width: 9, height: 9, elements: [Empty, Res, fastDefinitions.Mover, fastDefinitions.Swapper], seed: 31, activeOnly: true });
  const interpretedEngine = new Engine({ width: 9, height: 9, elements: [Empty, Res, interpretedDefinitions.Mover, interpretedDefinitions.Swapper], seed: 31, activeOnly: true });
  assert.equal(fastEngine.registry.elements[fastEngine.resolve(fastDefinitions.Mover)].kernel.name, "fastProgram");
  assert.notEqual(interpretedEngine.registry.elements[interpretedEngine.resolve(interpretedDefinitions.Mover)].kernel.name, "fastProgram");

  for (let y = 1; y < 8; y++) {
    for (let x = 1; x < 8; x++) {
      const value = (x * 7 + y * 11) % 17;
      const fastElement = value < 2 ? fastDefinitions.Mover : value < 4 ? fastDefinitions.Swapper : value < 6 ? Res : Empty;
      const interpretedElement = value < 2 ? interpretedDefinitions.Mover : value < 4 ? interpretedDefinitions.Swapper : value < 6 ? Res : Empty;
      fastEngine.paint(x, y, fastElement);
      interpretedEngine.paint(x, y, interpretedElement);
    }
  }

  for (let step = 0; step < 200; step++) {
    const x = 1 + ((step * 5 + 2) % 7);
    const y = 1 + ((step * 3 + 1) % 7);
    fastEngine.runEventAt(x, y);
    interpretedEngine.runEventAt(x, y);
  }

  assert.equal(interpretedEngine.grid.activeCount, fastEngine.grid.activeCount);
  for (const cell of fastEngine.grid.centers) {
    for (const arrayName of ["types", "ages", "colors", "classBits", "activeSlots"]) {
      assert.equal(
        interpretedEngine.grid.arrays[arrayName][cell],
        fastEngine.grid.arrays[arrayName][cell],
        `${arrayName} at cell ${cell}`
      );
    }
    for (let slot = 0; slot < fastEngine.grid.stateStride; slot++) {
      const stateIndex = cell * fastEngine.grid.stateStride + slot;
      assert.equal(interpretedEngine.grid.arrays.state[stateIndex], fastEngine.grid.arrays.state[stateIndex], `state ${slot} at cell ${cell}`);
    }
  }
});

test("generated origin movement semantics match interpreted swap and move behavior", () => {
  const definitions = (programImplementation) => ({
    SelfSwapper: defineElement({
      name: "ORIGIN_SWAPPER",
      programImplementation,
      program: [swapAny([0])],
    }),
    SelfMover: defineElement({
      name: "ORIGIN_MOVER",
      programImplementation,
      program: [moveAny([0], undefined, Res)],
    }),
    TargetSwapper: defineElement({
      name: "ORIGIN_TARGET_SWAPPER",
      programImplementation,
      program: [targetAny([0]).swap()],
    }),
  });
  const fastDefinitions = definitions("auto");
  const interpretedDefinitions = definitions("interpreted");
  const fastEngine = new Engine({ width: 3, height: 3, elements: [Empty, Res, fastDefinitions.SelfSwapper, fastDefinitions.SelfMover, fastDefinitions.TargetSwapper], seed: 37 });
  const interpretedEngine = new Engine({ width: 3, height: 3, elements: [Empty, Res, interpretedDefinitions.SelfSwapper, interpretedDefinitions.SelfMover, interpretedDefinitions.TargetSwapper], seed: 37 });
  assert.equal(fastEngine.registry.elements[fastEngine.resolve(fastDefinitions.SelfMover)].kernel.name, "fastProgram");
  assert.notEqual(interpretedEngine.registry.elements[interpretedEngine.resolve(interpretedDefinitions.SelfMover)].kernel.name, "fastProgram");

  fastEngine.paint(0, 0, fastDefinitions.SelfSwapper);
  fastEngine.paint(1, 0, fastDefinitions.SelfMover);
  fastEngine.paint(2, 0, fastDefinitions.TargetSwapper);
  interpretedEngine.paint(0, 0, interpretedDefinitions.SelfSwapper);
  interpretedEngine.paint(1, 0, interpretedDefinitions.SelfMover);
  interpretedEngine.paint(2, 0, interpretedDefinitions.TargetSwapper);

  for (let x = 0; x < 3; x++) {
    fastEngine.runEventAt(x, 0);
    interpretedEngine.runEventAt(x, 0);
  }

  assert.equal(fastEngine.typeAt(1, 0), fastEngine.resolve(Res));
  assert.equal(interpretedEngine.typeAt(1, 0), interpretedEngine.resolve(Res));
  assert.equal(fastEngine.typeAt(2, 0), fastEngine.resolve(fastDefinitions.TargetSwapper));
  for (let x = 0; x < 3; x++) {
    const fastCell = fastEngine.grid.coordinateToIndex(x, 0);
    const interpretedCell = interpretedEngine.grid.coordinateToIndex(x, 0);
    assert.equal(interpretedEngine.grid.arrays.types[interpretedCell], fastEngine.grid.arrays.types[fastCell], `type at ${x}`);
    assert.equal(interpretedEngine.grid.arrays.activeSlots[interpretedCell], fastEngine.grid.arrays.activeSlots[fastCell], `active slot at ${x}`);
  }
});

test("generated aggregate movement kernels preserve selection and move semantics", () => {
  const Swapper = defineElement({
    name: "AGGREGATE_SWAPPER",
    program: [swapAny(EW.S_TRIAD, "EMPTY")],
  });
  const Mover = defineElement({
    name: "AGGREGATE_MOVER",
    program: [moveAny(EW.ADJACENT8WAY, "EMPTY", Res)],
  });
  const engine = new Engine({ width: 5, height: 5, elements: [Empty, Res, Swapper, Mover], seed: 3 });
  assert.equal(engine.registry.elements[engine.resolve(Swapper)].kernel.name, "fastProgram");
  assert.equal(engine.registry.elements[engine.resolve(Mover)].kernel.name, "fastProgram");

  engine.paint(2, 1, Swapper);
  engine.runEventAt(2, 1);
  assert.equal(engine.typeAt(2, 1), 0);
  assert.equal(countType(engine, Swapper), 1);

  for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) engine.paint(x, y, Empty);
  engine.paint(2, 2, Mover);
  engine.runEventAt(2, 2);
  assert.equal(engine.typeAt(2, 2), engine.resolve(Res));
  assert.equal(countType(engine, Mover), 1);
  assert.equal(countType(engine, Res), 1);
});

test("compiled water falls through the declarative program path", () => {
  const engine = new Engine({ width: 5, height: 5, elements: [Empty, WaterProgram], seed: 4 });
  engine.paint(2, 1, WaterProgram);
  engine.runEventAt(2, 1);

  assert.equal(engine.typeNameAt(2, 1), "EMPTY");
  assert.equal(engine.typeNameAt(2, 2), "WATER_PROGRAM");
});

test("simple declarative movement programs use generated fast kernels across control and counting nodes", () => {
  const fastEngine = new Engine({ width: 5, height: 5, elements: [Empty, WaterProgram], seed: 4 });
  assert.equal(fastEngine.registry.elements[fastEngine.resolve(WaterProgram)].kernel.name, "fastProgram");

  const dregEngine = new Engine({ width: 5, height: 5, elements: [Empty, DRegProgram, Res], seed: 4 });
  assert.equal(dregEngine.registry.elements[dregEngine.resolve(DRegProgram)].kernel.name, "fastProgram");

  const CountingReactor = defineElement({
    name: "COUNTING_REACTOR",
    program: [neighborCount(EW.ADJACENT4WAY, Res).gte(2, [destroySelf()])],
  });
  const countingEngine = new Engine({ width: 5, height: 5, elements: [Empty, CountingReactor, Res], seed: 4 });
  assert.equal(countingEngine.registry.elements[countingEngine.resolve(CountingReactor)].kernel.name, "fastProgram");
});

test("fluent target rules support queries and state-driven chances", () => {
  const CarefulHopper = defineElement({
    name: "CAREFUL_HOPPER",
    state: { pMove: 1 },
    program: [targetAny(EW.S).is("EMPTY").chance({ selfState: "pMove" }).swap()],
  });
  const engine = new Engine({ width: 5, height: 5, elements: [Empty, CarefulHopper], seed: 1 });
  engine.paint(2, 1, CarefulHopper);
  engine.runEventAt(2, 1);
  assert.equal(engine.typeAt(2, 1), 0);
  assert.equal(engine.typeAt(2, 2), 1);
});

test("program sequences execute independent actions without fallthrough", () => {
  const Reactor = defineElement({
    name: "REACTOR",
    state: { fired: 0 },
    program: [sequence([targetAny(EW.S).is(Res).destroy(), writeSelf("fired", 1)])],
  });
  const engine = new Engine({ width: 5, height: 5, elements: [Empty, Reactor, Res], seed: 1 });
  assert.equal(engine.registry.elements[engine.resolve(Reactor)].kernel.name, "fastProgram");
  engine.paint(2, 1, Reactor);
  engine.paint(2, 2, Res);
  engine.runEventAt(2, 1);

  assert.equal(engine.typeAt(2, 2), 0);
  assert.equal(engine.readStateAt(2, 1, "fired"), 1);
});

test("definition queries match exact types while strings match classifications", () => {
  const BaseType = defineElement({ name: "BASE_TYPE" });
  const Impostor = defineElement({ name: "IMPOSTOR", classes: ["BASE_TYPE"] });
  const Seeker = defineElement({
    name: "SEEKER",
    program: [targetAny(EW.S).is(BaseType).swap()],
  });
  const engine = new Engine({ width: 5, height: 5, elements: [Empty, Seeker, BaseType, Impostor], seed: 1 });
  engine.paint(2, 1, Seeker);
  engine.paint(2, 2, Impostor);

  const center = engine.grid.coordinateToIndex(2, 1);
  engine.runtime.reset(center);
  assert.equal(engine.runtime.ew.is(3, "BASE_TYPE"), true);
  assert.equal(engine.runtime.ew.is(3, BaseType), false);

  engine.runEventAt(2, 1);
  assert.equal(engine.typeAt(2, 1), 1);
  assert.equal(engine.typeAt(2, 2), 3);

  engine.paint(2, 2, BaseType);
  engine.runEventAt(2, 1);
  assert.equal(engine.typeAt(2, 1), 2);
  assert.equal(engine.typeAt(2, 2), 1);
});

test("compiled neighbor counts gate declarative reactions", () => {
  const Counter = defineElement({
    name: "COUNTER",
    state: { ignited: 0 },
    program: [neighborCount(EW.ADJACENT4WAY, Res).gte(2, [writeSelf("ignited", 1)])],
  });
  const engine = new Engine({ width: 5, height: 5, elements: [Empty, Counter, Res], seed: 1 });
  assert.equal(engine.registry.elements[engine.resolve(Counter)].kernel.name, "fastProgram");
  engine.paint(2, 2, Counter);
  engine.paint(2, 1, Res);
  engine.runEventAt(2, 2);
  assert.equal(engine.readStateAt(2, 2, "ignited"), 0);

  engine.paint(1, 2, Res);
  engine.runEventAt(2, 2);
  assert.equal(engine.readStateAt(2, 2, "ignited"), 1);
});

test("compiled DReg replication binds the selected target and preserves movement semantics", () => {
  const engine = new Engine({ width: 5, height: 5, elements: [Empty, DRegProgram, Res], seed: 2 });
  engine.paint(2, 2, DRegProgram, { pDREG_CREATE: 1, pRES_CREATE: 0, pDREG_DESTROY: 0, pANY_DESTROY: 0 });
  engine.runEventAt(2, 2);

  assert.equal(engine.typeNameAt(2, 2), "DREG_PROGRAM");
  assert.equal(countType(engine, DRegProgram), 2);
});

test("compiled DReg resource creation moves DReg and leaves RES at the origin", () => {
  const engine = new Engine({ width: 5, height: 5, elements: [Empty, DRegProgram, Res], seed: 2 });
  engine.paint(2, 2, DRegProgram, { pDREG_CREATE: 0, pRES_CREATE: 1, pDREG_DESTROY: 0, pANY_DESTROY: 0 });
  engine.runEventAt(2, 2);

  assert.equal(engine.typeNameAt(2, 2), "RES");
  assert.equal(countType(engine, DRegProgram), 1);
  assert.equal(countType(engine, Res), 1);
});

test("compiled DReg destruction replaces the selected neighbor through move semantics", () => {
  const engine = new Engine({ width: 5, height: 5, elements: [Empty, DRegProgram, Res], seed: 2 });
  engine.paint(2, 2, DRegProgram, { pDREG_CREATE: 0, pRES_CREATE: 0, pDREG_DESTROY: 0, pANY_DESTROY: 1 });
  engine.paint(1, 2, Res);
  engine.paint(3, 2, Res);
  engine.paint(2, 1, Res);
  engine.paint(2, 3, Res);
  engine.runEventAt(2, 2);

  assert.equal(engine.typeNameAt(2, 2), "EMPTY");
  assert.equal(countType(engine, DRegProgram), 1);
  assert.equal(countType(engine, Res), 3);
});

test("state-driven program chances are validated against the owning element schema", () => {
  const Bad = defineElement({
    name: "BAD",
    program: [chance({ selfState: "missing" }, [destroySelf()])],
  });
  assert.throws(() => new Engine({ width: 1, height: 1, elements: [Empty, Bad], seed: 1 }), /undeclared self state/);
});

test("custom elements retain unrestricted imperative behavior over the typed event API", () => {
  const Probe = defineElement({
    name: "PROBE",
    color: 0xffffff,
    state: { energy: 3 },
    behavior: (self, ew) => {
      const energy = self.read("energy") ?? 0;
      if (energy <= 1) {
        ew.destroy(0);
        return;
      }
      self.write("energy", energy - 1);
      const target = ew.firstRandom(EW.ADJACENT4WAY, "EMPTY");
      if (target >= 0) ew.mutate(target, Probe, { energy: energy - 1 });
    },
  });

  const engine = new Engine({ width: 5, height: 5, elements: [Empty, Probe], seed: 2 });
  engine.paint(2, 2, Probe);
  engine.runEventAt(2, 2);

  assert.equal(engine.readStateAt(2, 2, "energy"), 2);
  assert.equal(engine.grid.activeCount > 1, true);
});

test("generated and interpreted sand programs produce identical deterministic trajectories", () => {
  const InterpretedSandProgram = defineElement({
    ...SandProgram,
    name: "SAND_PROGRAM_INTERPRETED",
    programImplementation: "interpreted",
  });
  const fastEngine = new Engine({ width: 12, height: 12, elements: [Empty, SandProgram, WaterProgram], seed: 19 });
  const interpretedEngine = new Engine({ width: 12, height: 12, elements: [Empty, InterpretedSandProgram, WaterProgram], seed: 19 });
  assert.equal(fastEngine.registry.elements[fastEngine.resolve(SandProgram)].kernel.name, "fastProgram");
  assert.notEqual(interpretedEngine.registry.elements[interpretedEngine.resolve(InterpretedSandProgram)].kernel.name, "fastProgram");

  for (let y = 1; y < 11; y++) {
    for (let x = 1; x < 11; x++) {
      if ((x * 3 + y * 5) % 11 < 4) {
        fastEngine.paint(x, y, SandProgram);
        interpretedEngine.paint(x, y, InterpretedSandProgram);
      } else if ((x * 7 + y * 2) % 17 < 2) {
        fastEngine.paint(x, y, WaterProgram);
        interpretedEngine.paint(x, y, WaterProgram);
      }
    }
  }

  for (let step = 0; step < 240; step++) {
    const x = 1 + ((step * 5 + 3) % 10);
    const y = 1 + ((step * 7 + 2) % 10);
    fastEngine.runEventAt(x, y);
    interpretedEngine.runEventAt(x, y);
    if (step % 40 === 39) {
      for (let yy = 0; yy < 12; yy++) {
        for (let xx = 0; xx < 12; xx++) {
          assert.equal(interpretedEngine.typeAt(xx, yy), fastEngine.typeAt(xx, yy), `step ${step} at ${xx},${yy}`);
        }
      }
    }
  }
});

test("interior kernel variants match interpreted execution across edges and interior", () => {
  const InterpretedSandProgram = defineElement({
    ...SandProgram,
    name: "SAND_PROGRAM_INTERIOR_INTERPRETED",
    programImplementation: "interpreted",
  });
  const fastEngine = new Engine({ width: 24, height: 24, elements: [Empty, SandProgram, WaterProgram], seed: 77 });
  const interpretedEngine = new Engine({ width: 24, height: 24, elements: [Empty, InterpretedSandProgram, WaterProgram], seed: 77 });
  const fastId = fastEngine.resolve(SandProgram);
  assert.notEqual(fastEngine.registry.kernels[fastId], fastEngine.registry.interiorKernels[fastId]);

  for (let y = 0; y < 24; y++) {
    for (let x = 0; x < 24; x++) {
      if ((x * 5 + y * 3) % 9 < 3) {
        fastEngine.paint(x, y, SandProgram);
        interpretedEngine.paint(x, y, InterpretedSandProgram);
      } else if ((x * 2 + y * 7) % 13 < 2) {
        fastEngine.paint(x, y, WaterProgram);
        interpretedEngine.paint(x, y, WaterProgram);
      }
    }
  }

  let interiorEvents = 0;
  for (const cell of fastEngine.grid.centers) interiorEvents += fastEngine.grid.windowInterior[cell];
  assert.ok(interiorEvents > 0, "test grid must contain window-interior centers");
  assert.ok(interiorEvents < 24 * 24, "test grid must contain edge centers");

  for (let round = 0; round < 4; round++) {
    fastEngine.stepProbes(24 * 24);
    interpretedEngine.stepProbes(24 * 24);
    for (let yy = 0; yy < 24; yy++) {
      for (let xx = 0; xx < 24; xx++) {
        assert.equal(interpretedEngine.typeAt(xx, yy), fastEngine.typeAt(xx, yy), `round ${round} at ${xx},${yy}`);
      }
    }
  }
});

test("generated aggregate kernels match interpreted deterministic trajectories", () => {
  const definitions = (programImplementation) => {
    const Mover = defineElement({
      name: "DIFFERENTIAL_MOVER",
      programImplementation,
      program: [moveAny(EW.ADJACENT8WAY, "EMPTY", Empty, 2)],
    });
    const Swapper = defineElement({
      name: "DIFFERENTIAL_SWAPPER",
      programImplementation,
      program: [swapAny(EW.S_TRIAD, "EMPTY", 1.5)],
    });
    return { Mover, Swapper };
  };
  const fastDefinitions = definitions("auto");
  const interpretedDefinitions = definitions("interpreted");
  const fastEngine = new Engine({ width: 12, height: 12, elements: [Empty, Res, fastDefinitions.Mover, fastDefinitions.Swapper], seed: 23 });
  const interpretedEngine = new Engine({ width: 12, height: 12, elements: [Empty, Res, interpretedDefinitions.Mover, interpretedDefinitions.Swapper], seed: 23 });
  assert.equal(fastEngine.registry.elements[fastEngine.resolve(fastDefinitions.Mover)].kernel.name, "fastProgram");
  assert.notEqual(interpretedEngine.registry.elements[interpretedEngine.resolve(interpretedDefinitions.Mover)].kernel.name, "fastProgram");

  for (let y = 1; y < 11; y++) {
    for (let x = 1; x < 11; x++) {
      if ((x * 7 + y * 11) % 13 < 2) {
        fastEngine.paint(x, y, fastDefinitions.Mover);
        interpretedEngine.paint(x, y, interpretedDefinitions.Mover);
      } else if ((x * 5 + y * 3) % 17 < 2) {
        fastEngine.paint(x, y, fastDefinitions.Swapper);
        interpretedEngine.paint(x, y, interpretedDefinitions.Swapper);
      }
    }
  }

  for (let step = 0; step < 180; step++) {
    const x = 1 + ((step * 5 + 1) % 10);
    const y = 1 + ((step * 7 + 4) % 10);
    fastEngine.runEventAt(x, y);
    interpretedEngine.runEventAt(x, y);
    if (step % 30 === 29) {
      for (let yy = 0; yy < 12; yy++) {
        for (let xx = 0; xx < 12; xx++) {
          assert.equal(interpretedEngine.typeAt(xx, yy), fastEngine.typeAt(xx, yy), `step ${step} at ${xx},${yy}`);
        }
      }
    }
  }
});

test("generated state and counting kernels match interpreted deterministic trajectories", () => {
  const definitions = (programImplementation) => {
    const Battery = defineElement({
      name: "DIFFERENTIAL_BATTERY",
      state: { charge: 0 },
    });
    const Reactor = defineElement({
      name: "DIFFERENTIAL_REACTOR",
      state: { energy: 2 },
      programImplementation,
      program: [
        neighborCount(EW.ADJACENT4WAY, Res).gte(2, [writeSelf("energy", 1, "add")]),
        ifSelfState("energy", "lte", 0, [destroySelf()], [
          sequence([
            writeSelf("energy", -1, "add"),
            selectRandom(EW.S, [writeTarget("charge", 1, "add")], Battery),
          ]),
        ]),
      ],
    });
    return { Battery, Reactor };
  };
  const fastDefinitions = definitions("auto");
  const interpretedDefinitions = definitions("interpreted");
  const fastEngine = new Engine({ width: 7, height: 7, elements: [Empty, Res, fastDefinitions.Battery, fastDefinitions.Reactor], seed: 29 });
  const interpretedEngine = new Engine({ width: 7, height: 7, elements: [Empty, Res, interpretedDefinitions.Battery, interpretedDefinitions.Reactor], seed: 29 });
  assert.equal(fastEngine.registry.elements[fastEngine.resolve(fastDefinitions.Reactor)].kernel.name, "fastProgram");
  assert.notEqual(interpretedEngine.registry.elements[interpretedEngine.resolve(interpretedDefinitions.Reactor)].kernel.name, "fastProgram");

  for (const [x, y] of [[2, 1], [4, 1], [2, 4], [4, 4]]) {
    fastEngine.paint(x, y, fastDefinitions.Reactor);
    interpretedEngine.paint(x, y, interpretedDefinitions.Reactor);
    fastEngine.paint(x, y + 1, fastDefinitions.Battery);
    interpretedEngine.paint(x, y + 1, interpretedDefinitions.Battery);
  }
  for (const [x, y] of [[2, 0], [1, 1], [4, 0], [5, 1], [1, 4]]) {
    fastEngine.paint(x, y, Res);
    interpretedEngine.paint(x, y, Res);
  }

  const eventCenters = [[2, 1], [4, 1], [2, 4], [4, 4], [3, 3]];
  for (let step = 0; step < 40; step++) {
    const [x, y] = eventCenters[step % eventCenters.length];
    fastEngine.runEventAt(x, y);
    interpretedEngine.runEventAt(x, y);
  }

  for (const cell of fastEngine.grid.centers) {
    assert.equal(interpretedEngine.grid.arrays.types[cell], fastEngine.grid.arrays.types[cell], `type at cell ${cell}`);
    for (let slot = 0; slot < fastEngine.grid.stateStride; slot++) {
      const stateIndex = cell * fastEngine.grid.stateStride + slot;
      assert.equal(interpretedEngine.grid.arrays.state[stateIndex], fastEngine.grid.arrays.state[stateIndex], `state ${slot} at cell ${cell}`);
    }
  }
});

test("compiled programs execute through the same atomic mutation semantics", () => {
  const engine = new Engine({ width: 5, height: 5, elements: [Empty, SandProgram], seed: 4 });
  engine.paint(2, 1, SandProgram);
  engine.runEventAt(2, 1);

  assert.equal(engine.typeNameAt(2, 1), "EMPTY");
  assert.equal(engine.typeNameAt(2, 2), "SAND_PROGRAM");
});

test("ForkBomb replicates into a random adjacent site and preserves itself", () => {
  const engine = new Engine({ width: 5, height: 5, elements: [Empty, ForkBomb], seed: 1 });
  engine.paint(2, 2, ForkBomb);
  engine.runEventAt(2, 2);

  assert.equal(engine.typeAt(2, 2), engine.resolve(ForkBomb));
  assert.equal(countType(engine, ForkBomb), 2);
});

test("SwapWorm initial growth creates linked head and tail segments", () => {
  const engine = new Engine({ width: 5, height: 5, elements: [Empty, SwapWorm], seed: 1 });
  engine.paint(2, 2, SwapWorm);
  engine.runEventAt(2, 2);

  assert.equal(engine.typeAt(2, 2), engine.resolve(SwapWorm));
  assert.equal(engine.typeAt(1, 2), engine.resolve(SwapWorm));
  assert.equal(engine.readStateAt(2, 2, "ahead"), 1);
  assert.equal(engine.readStateAt(2, 2, "behind"), -1);
  assert.equal(engine.readStateAt(1, 2, "ahead"), -1);
  assert.equal(engine.readStateAt(1, 2, "behind"), 4);
  assert.equal(engine.readStateAt(1, 2, "growCount"), 7);
});

test("SwapWorm heads initialize a valid heading after growth", () => {
  const engine = new Engine({ width: 5, height: 5, elements: [Empty, SwapWorm], seed: 1 });
  engine.paint(2, 2, SwapWorm, { growCount: 1 });
  engine.runEventAt(2, 2);

  assert.equal(engine.typeAt(1, 2), engine.resolve(SwapWorm));
  assert.equal(engine.readStateAt(1, 2, "growCount"), 0);

  engine.runEventAt(1, 2);
  const heading = engine.readStateAt(1, 2, "heading");
  assert.equal(Number.isInteger(heading), true);
  assert.equal(heading >= 0 && heading < 16, true);
});

test("registry decodes atom classification bits for inspection tools", () => {
  const Tagged = defineElement({ name: "TAGGED", classes: ["SOLID"] });
  const engine = new Engine({ width: 2, height: 2, elements: [Empty, Tagged], seed: 1 });
  engine.paint(1, 1, Tagged);
  const cell = engine.grid.coordinateToIndex(1, 1);
  assert.deepEqual(engine.registry.classificationNamesForBits(engine.grid.arrays.classBits[cell]), ["SOLID"]);
  assert.equal(engine.runtime.registry.matches(engine.typeAt(1, 1), engine.grid.arrays.classBits[cell], "TAGGED"), true);
});

test("compiled emitter-style rules mutate adjacent empty targets without moving self", () => {
  const FizzTest = defineElement({ name: "FIZZ_TEST" });
  const EmitterTest = defineElement({
    name: "EMITTER_TEST",
    program: [targetAny(EW.ADJACENT4WAY).is("EMPTY").chance(1).mutate(FizzTest)],
  });
  const engine = new Engine({ width: 5, height: 5, elements: [Empty, FizzTest, EmitterTest], seed: 1 });
  engine.paint(2, 2, EmitterTest);
  engine.runEventAt(2, 2);

  assert.equal(engine.typeAt(2, 2), engine.resolve(EmitterTest));
  assert.equal(countType(engine, FizzTest), 1);
});

test("type names do not consume the limited classification bits", () => {
  const manyElements = [
    Empty,
    ...Array.from({ length: 40 }, (_, index) => defineElement({ name: `SCALING_TYPE_${index}` })),
  ];
  const engine = new Engine({ width: 2, height: 2, elements: manyElements, seed: 1 });
  assert.equal(engine.registry.elements.length, 41);
  engine.paint(1, 1, manyElements[40]);
  assert.equal(engine.runtime.registry.matches(engine.typeAt(1, 1), 0, "SCALING_TYPE_39"), true);
});

test("registry requires EMPTY as type zero", () => {
  assert.throws(() => new Engine({ width: 1, height: 1, elements: [Sand], seed: 1 }), /EMPTY/);
});

test("compileMegakernel compiles the core declarative registry", () => {
  const registry = new ElementRegistry([Empty, Res, SandProgram, WaterProgram, DRegProgram]);
  const result = compileMegakernel(registry);

  // water reaches radius 4 through EW.EQUATOR, forcing 9x9 phasing
  assert.equal(result.spacing, 9);
  assert.equal(result.phases, 81);
  // sand/water/dreg are gpu-supported; imperative res is reported unsupported
  assert.deepEqual(result.unsupportedTypes, ["RES"]);
  assert.equal(result.activeTypeCount, 3);

  // every active declarative type gets a switch case in the megakernel
  for (const name of ["SAND_PROGRAM", "WATER_PROGRAM", "DREG_PROGRAM"]) {
    const id = registry.resolveType(name);
    assert.ok(result.wgsl.includes(`case ${id}u: {`), `missing dispatch case for ${name}`);
  }
  assert.ok(result.wgsl.includes("fn swap_cells"));
  assert.ok(result.wgsl.includes("fn copy_cell"));
});

test("compileMegakernel uses radius-1 spacing for sand-only registries", () => {
  const registry = new ElementRegistry([Empty, SandProgram]);
  const result = compileMegakernel(registry);
  assert.equal(result.spacing, 3);
  assert.equal(result.phases, 9);
});

test("compileMegakernel compiles classification queries to static type-set masks", () => {
  const registry = new ElementRegistry([Empty, SandProgram]);
  const result = compileMegakernel(registry);
  // EMPTY has no classifications; the EMPTY exact-type query in sand's rules
  // must compile to a mask containing only the EMPTY bit (type id 0 -> mask 1)
  assert.ok(result.wgsl.includes("& 1u) != 0u"), "expected exact-empty type mask test in generated wgsl");
});

test("compileMegakernel rejects registries with more than 32 types", () => {
  const extra = Array.from({ length: 33 }, (_, i) => defineElement({ name: `X${i}`, program: [] }));
  assert.throws(() => compileMegakernel(new ElementRegistry([Empty, ...extra.slice(0, 33)])), /at most 32/);
});
