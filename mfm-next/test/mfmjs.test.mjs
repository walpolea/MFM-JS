import test from "node:test";
import assert from "node:assert/strict";
import {
  AntiForkBomb,
  Bein,
  BigSwapWorm,
  Bird,
  BlueSand,
  BubblyWater,
  Builder,
  DecayWall,
  DecayWall10,
  DecayWall25,
  DecayWall50,
  Director,
  DirectionalDirector,
  DirectionalDirectorOnce,
  DirectorWall,
  Empty,
  Engine,
  Flocker,
  FloatySand,
  Fly,
  ForkBomb,
  Goop,
  GoopGrid,
  GreenSand,
  HardCell3,
  HardCell3x4,
  HardCell3x8,
  HC3Goop,
  LifeGoop,
  LivingWall,
  LoopDirector,
  Looper,
  LoopWall,
  MeshNet,
  Mosquito,
  PinkSand,
  PurpleSand,
  MovableLivingWall,
  MovableWall,
  MovableWallGrid,
  RedSand,
  Res,
  Sand,
  SandGrid,
  Sentry,
  Signal,
  SmolSwapWorm,
  Swamp,
  SwampData,
  Swampling,
  SwampWorker,
  SwapLine,
  SwapWorm,
  Wall,
  WallGoop,
  Wanderer,
  WaterGrid,
  WaterLine,
  WonkyDirector,
  WonkyLooper,
  WormTrap,
  WormTrapWall,
} from "../dist/mfm-next.js";

const catalog = [
  Empty,
  Res,
  RedSand,
  PinkSand,
  FloatySand,
  GreenSand,
  BlueSand,
  PurpleSand,
  BubblyWater,
  ForkBomb,
  AntiForkBomb,
  SwapWorm,
  SmolSwapWorm,
  BigSwapWorm,
  SwapLine,
  Wall,
  MovableWall,
  DecayWall,
  DecayWall10,
  DecayWall25,
  DecayWall50,
  LivingWall,
  MovableLivingWall,
  Builder,
  MovableWallGrid,
  GoopGrid,
  SandGrid,
  WaterGrid,
  WaterLine,
  Goop,
  WallGoop,
  LifeGoop,
  HC3Goop,
  LoopDirector,
  Looper,
  LoopWall,
  WonkyDirector,
  WonkyLooper,
  Bein,
  Wanderer,
  Fly,
  Mosquito,
  Bird,
  Flocker,
  SwampData,
  Director,
  DirectorWall,
  DirectionalDirector,
  DirectionalDirectorOnce,
  Swamp,
  Swampling,
  SwampWorker,
  Sentry,
  HardCell3,
  HardCell3x8,
  HardCell3x4,
  WormTrap,
  WormTrapWall,
  MeshNet,
  Signal,
];

function positionsOfType(engine, element) {
  const type = engine.resolve(element);
  const positions = [];
  for (let y = 0; y < engine.height; y++) {
    for (let x = 0; x < engine.width; x++) {
      if (engine.typeAt(x, y) === type) positions.push([x, y]);
    }
  }
  return positions;
}

function countType(engine, element) {
  const type = engine.resolve(element);
  let count = 0;
  for (const cell of engine.grid.centers) if (engine.grid.arrays.types[cell] === type) count++;
  return count;
}

test("the legacy mfm-js element catalog registers beyond 32 types", () => {
  const engine = new Engine({ width: 8, height: 8, elements: catalog, seed: 1 });
  assert.equal(engine.registry.elements.length, catalog.length);
  assert.equal(catalog.length > 32, true);
});

test("bubbly legacy sand moves upward when sand occupies its lower quadrant", () => {
  const engine = new Engine({ width: 7, height: 7, elements: [Empty, Sand, RedSand], seed: 1 });
  engine.paint(2, 2, RedSand);
  for (const [x, y] of [[2, 3], [2, 4], [2, 5], [2, 6], [1, 3], [3, 3]]) {
    engine.paint(x, y, Sand);
  }

  engine.runEventAt(2, 2);
  const positions = positionsOfType(engine, RedSand);
  assert.equal(positions.length, 1);
  assert.equal(positions[0][1] < 2, true);
});

test("WonkyLooper preserves its heading through ordinary movement events", () => {
  const engine = new Engine({ width: 7, height: 7, elements: [Empty, WonkyLooper, WonkyDirector], seed: 1 });
  engine.paint(3, 3, WonkyLooper, { heading: 0, moves: 0 });

  engine.runEventAt(3, 3);

  assert.equal(engine.typeAt(4, 3), engine.resolve(WonkyLooper));
  assert.equal(engine.readStateAt(4, 3, "heading"), 0);
});

test("WonkyLooper can cross its decaying director trail", () => {
  const engine = new Engine({ width: 7, height: 7, elements: [Empty, WonkyLooper, WonkyDirector], seed: 1 });
  engine.paint(3, 3, WonkyLooper, { heading: 0, moves: 0 });
  engine.paint(4, 3, WonkyDirector, { pointing: 4, lifeSpan: 50 });

  engine.runEventAt(3, 3);

  assert.equal(engine.typeAt(4, 3), engine.resolve(WonkyLooper));
  assert.equal(engine.typeAt(3, 3), engine.resolve(WonkyDirector));
});

test("Looper trail directors decay without directing the looper", () => {
  const engine = new Engine({ width: 9, height: 9, elements: [Empty, Looper, LoopWall, LoopDirector], seed: 1 });
  engine.paint(4, 4, Looper, { heading: 0, moves: 1 });

  engine.runEventAt(4, 4);

  assert.equal(engine.typeAt(5, 4), engine.resolve(Looper));
  assert.equal(engine.typeAt(4, 4), engine.resolve(LoopDirector));
  engine.runEventAt(4, 4);
  assert.equal(engine.readStateAt(5, 4, "heading"), 0);
});

test("Looper moves through its exact wall and director trail types", () => {
  const engine = new Engine({ width: 9, height: 9, elements: [Empty, Looper, LoopWall, LoopDirector], seed: 1 });
  engine.paint(4, 4, Looper, { heading: 0, moves: 0 });
  engine.paint(5, 4, LoopWall);

  engine.runEventAt(4, 4);
  assert.equal(engine.typeAt(5, 4), engine.resolve(Looper));

  engine.paint(6, 4, LoopDirector);
  engine.runEventAt(5, 4);
  assert.equal(engine.typeAt(6, 4), engine.resolve(Looper));
});

test("SwapWorm size variants preserve their exact type while growing", () => {
  const engine = new Engine({ width: 5, height: 5, elements: [Empty, SwapWorm, SmolSwapWorm], seed: 1 });
  engine.paint(2, 2, SmolSwapWorm);

  engine.runEventAt(2, 2);
  assert.equal(countType(engine, SmolSwapWorm), 2);
  assert.equal(countType(engine, SwapWorm), 0);
});

test("Director writes its numeric pointing heading into directable neighbors", () => {
  const engine = new Engine({ width: 5, height: 5, elements: [Empty, Director, Wanderer], seed: 1 });
  engine.paint(2, 2, Director, { pointing: 0 });
  engine.paint(3, 2, Wanderer, { heading: 12 });

  engine.runEventAt(2, 2);
  assert.equal(engine.readStateAt(3, 2, "heading"), 0);
});

test("SwapLine build phase creates lateral segments and waits to swap", () => {
  const engine = new Engine({ width: 5, height: 5, elements: [Empty, SwapLine], seed: 1 });
  engine.paint(2, 2, SwapLine, { heading: 0 });

  engine.runEventAt(2, 2);
  assert.equal(engine.typeAt(2, 2), engine.resolve(SwapLine));
  assert.equal(engine.typeAt(2, 1), engine.resolve(SwapLine));
  assert.equal(engine.typeAt(2, 3), engine.resolve(SwapLine));
  assert.equal(engine.readStateAt(2, 2, "phase"), 1);
  assert.equal(engine.readStateAt(2, 1, "phase"), 0);
  assert.equal(engine.readStateAt(2, 3, "phase"), 0);
});

test("SwapLine is not blocked by a different trailing line", () => {
  const engine = new Engine({ width: 20, height: 12, elements: [Empty, SwapLine], seed: 1 });
  for (let y = 3; y <= 7; y++) {
    engine.paint(12, y, SwapLine, { heading: 0, phase: 2, lineId: 2 });
    engine.paint(10, y, SwapLine, { heading: 0, phase: 2, lineId: 1 });
  }

  engine.runEventAt(12, 3);

  assert.equal(engine.typeAt(13, 3), engine.resolve(SwapLine));
  assert.equal(engine.typeAt(12, 3), engine.resolve(Empty));
});

test("SwapLine follows another line after the immediate way is clear", () => {
  const engine = new Engine({ width: 20, height: 12, elements: [Empty, SwapLine], seed: 1 });
  for (let y = 3; y <= 7; y++) engine.paint(12, y, SwapLine, { heading: 0, phase: 2, lineId: 2 });
  engine.paint(10, 5, SwapLine, { heading: 0, phase: 2, lineId: 1 });

  engine.runEventAt(10, 5);

  assert.equal(engine.typeAt(11, 5), engine.resolve(SwapLine));
  assert.equal(engine.typeAt(10, 5), engine.resolve(Empty));
});

test("SwapLine waits instead of destroying itself behind an adjacent line", () => {
  const engine = new Engine({ width: 20, height: 12, elements: [Empty, SwapLine], seed: 1 });
  engine.paint(10, 5, SwapLine, { heading: 0, phase: 2, lineId: 1 });
  engine.paint(11, 5, SwapLine, { heading: 0, phase: 2, lineId: 2 });

  engine.runEventAt(10, 5);

  assert.equal(engine.typeAt(10, 5), engine.resolve(SwapLine));
  assert.equal(engine.typeAt(11, 5), engine.resolve(SwapLine));
});

test("SwapLine waits for a blocked leader and then follows it", () => {
  const engine = new Engine({ width: 20, height: 12, elements: [Empty, SwapLine], seed: 1 });
  engine.paint(10, 5, SwapLine, { heading: 0, phase: 2, lineId: 1 });
  engine.paint(11, 5, SwapLine, { heading: 0, phase: 2, lineId: 2 });

  engine.runEventAt(10, 5);
  assert.equal(engine.typeAt(10, 5), engine.resolve(SwapLine));
  assert.equal(engine.typeAt(11, 5), engine.resolve(SwapLine));

  engine.runEventAt(11, 5);
  assert.equal(engine.typeAt(12, 5), engine.resolve(SwapLine));

  engine.runEventAt(10, 5);
  assert.equal(engine.typeAt(11, 5), engine.resolve(SwapLine));
  assert.equal(engine.typeAt(10, 5), engine.resolve(Empty));
});

test("Swampling seeds its initial surrounding swamp", () => {
  const engine = new Engine({ width: 5, height: 5, elements: [Empty, Swamp, Swampling, SwampWorker], seed: 1 });
  engine.paint(2, 2, Swampling);

  engine.runEventAt(2, 2);
  assert.equal(countType(engine, Swamp), 8);
  const heading = engine.readStateAt(2, 2, "heading");
  assert.equal(Number.isInteger(heading), true);
  assert.equal(heading >= 0 && heading < 16, true);
});

test("HardCell3 initializes as a hop-count root when isolated", () => {
  const engine = new Engine({ width: 5, height: 5, elements: [Empty, HardCell3], seed: 1 });
  engine.paint(2, 2, HardCell3);

  engine.runEventAt(2, 2);
  assert.equal(engine.readStateAt(2, 2, "hops"), 0);
  assert.equal(engine.readStateAt(2, 2, "localId") >= 0, true);
});

test("MeshNet consumes adjacent RES once embedded in a sparse mesh", () => {
  const engine = new Engine({ width: 11, height: 11, elements: [Empty, MeshNet, Res], seed: 1 });
  engine.paint(5, 5, MeshNet);
  engine.paint(2, 5, MeshNet);
  engine.paint(8, 5, MeshNet);
  engine.paint(6, 5, Res);

  engine.runEventAt(5, 5);
  assert.equal(engine.typeAt(6, 5), engine.resolve(Empty));
  assert.equal(engine.readStateAt(5, 5, "hasData"), 1);
  assert.equal(engine.readStateAt(5, 5, "hadData"), 1);
});

test("Builder propagates diagonally and then becomes its configured element", () => {
  const engine = new Engine({ width: 5, height: 5, elements: [Empty, Builder, MovableWall], seed: 1 });
  engine.paint(2, 2, Builder, { totalSteps: 2, transitionAge: 2 });

  engine.runEventAt(2, 2);
  assert.equal(engine.typeAt(3, 3), engine.resolve(Builder));

  engine.runEventAt(2, 2);
  engine.runEventAt(2, 2);
  assert.equal(engine.typeAt(2, 2), engine.resolve(MovableWall));
});

test("GoopGrid builders preserve their variant while spreading and atomize into LifeGoop", () => {
  const engine = new Engine({ width: 5, height: 5, elements: [Empty, Builder, GoopGrid, Goop, LifeGoop], seed: 1 });
  engine.paint(2, 2, GoopGrid, { totalSteps: 2, transitionAge: 2 });

  engine.runEventAt(2, 2);
  assert.equal(engine.typeAt(3, 3), engine.resolve(GoopGrid));

  engine.runEventAt(2, 2);
  engine.runEventAt(2, 2);
  assert.equal(engine.typeAt(2, 2), engine.resolve(LifeGoop));
});

test("WormTrap captures a neighboring worm and builds exact trap walls", () => {
  const engine = new Engine({ width: 9, height: 9, elements: [Empty, Wall, SwapWorm, WormTrap, WormTrapWall], seed: 1 });
  engine.paint(2, 4, SwapWorm);
  engine.paint(3, 4, WormTrap);

  engine.runEventAt(3, 4);
  assert.equal(engine.readStateAt(3, 4, "status"), 1);
  assert.equal(engine.readStateAt(2, 4, "status"), 2);
  assert.equal(countType(engine, Wall) > 0, true);

  engine.runEventAt(3, 4);
  assert.equal(engine.typeAt(3, 3), engine.resolve(WormTrapWall));
  assert.equal(engine.typeAt(3, 5), engine.resolve(WormTrapWall));
  assert.equal(engine.readStateAt(3, 4, "status"), 2);
});

test("Looper and Signal initialize valid numeric headings", () => {
  const engine = new Engine({ width: 7, height: 7, elements: [Empty, Looper, Signal, DecayWall, Director], seed: 1 });
  engine.paint(2, 2, Looper);
  engine.paint(4, 4, Signal);

  engine.runEventAt(2, 2);
  engine.runEventAt(4, 4);
  for (const element of [Looper, Signal]) {
    const positions = positionsOfType(engine, element);
    assert.equal(positions.length, 1);
    const heading = engine.readStateAt(positions[0][0], positions[0][1], "heading");
    assert.equal(Number.isInteger(heading), true);
    assert.equal(heading >= 0 && heading < 16, true);
  }
});
