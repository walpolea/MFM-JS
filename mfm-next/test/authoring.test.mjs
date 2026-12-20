import test from "node:test";
import assert from "node:assert/strict";
import {
  defineElement,
  diffuseInto,
  Empty,
  Engine,
  EW,
  fallInto,
  floatInto,
  HEADING_E,
  makeAvoider,
  makeDecay,
  moveDirectionally,
  Res,
  riseInto,
  sinkInto,
  targetAny,
} from "../dist/mfm-next.js";

function countType(engine, element) {
  const type = engine.resolve(element);
  let count = 0;
  for (const cell of engine.grid.centers) if (engine.grid.arrays.types[cell] === type) count++;
  return count;
}

test("move with an explicit leaving type replicates instead of merely relocating", () => {
  const Replicator = defineElement({
    name: "AUTHORING_REPLICATOR",
    program: [targetAny(EW.S).is("EMPTY").move("AUTHORING_REPLICATOR")],
  });
  const engine = new Engine({ width: 3, height: 3, elements: [Empty, Replicator], seed: 1 });
  engine.paint(1, 0, Replicator);
  engine.runEventAt(1, 0);

  assert.equal(engine.typeAt(1, 0), engine.resolve(Replicator));
  assert.equal(engine.typeAt(1, 1), engine.resolve(Replicator));
});

test("fallInto composes prioritized declarative falling rules", () => {
  const Falling = defineElement({
    name: "AUTHORING_FALLING",
    program: [...fallInto()],
  });
  const engine = new Engine({ width: 5, height: 5, elements: [Empty, Falling], seed: 1 });
  engine.paint(2, 1, Falling);
  engine.runEventAt(2, 1);

  assert.equal(engine.typeAt(2, 1), engine.resolve(Empty));
  assert.equal(engine.typeAt(2, 2), engine.resolve(Falling));
});

test("multi-rule physics helpers compile when chance wraps the whole chain", () => {
  const MeasuredFall = defineElement({
    name: "AUTHORING_MEASURED_FALL",
    program: [...fallInto("EMPTY", 1)],
  });
  const engine = new Engine({ width: 5, height: 5, elements: [Empty, MeasuredFall], seed: 1 });
  assert.equal(engine.registry.elements[engine.resolve(MeasuredFall)].kernel.name, "fastProgram");
  engine.paint(2, 1, MeasuredFall);
  engine.runEventAt(2, 1);

  assert.equal(engine.typeAt(2, 1), engine.resolve(Empty));
  assert.equal(countType(engine, MeasuredFall), 1);
});

test("riseInto prefers upward space and never selects downward space", () => {
  const Bubble = defineElement({
    name: "AUTHORING_BUBBLE",
    program: [...riseInto()],
  });
  const engine = new Engine({ width: 5, height: 6, elements: [Empty, Bubble], seed: 1 });
  engine.paint(2, 4, Bubble);
  engine.runEventAt(2, 4);

  assert.equal(engine.typeAt(2, 4), engine.resolve(Empty));
  assert.equal(engine.typeAt(2, 3), engine.resolve(Bubble));
  assert.equal(countType(engine, Bubble), 1);
});

test("riseInto spreads horizontally when direct upward movement is blocked", () => {
  const BlockedBubble = defineElement({
    name: "AUTHORING_BLOCKED_BUBBLE",
    program: [...riseInto()],
  });
  const engine = new Engine({ width: 7, height: 5, elements: [Empty, BlockedBubble, Res], seed: 2 });
  engine.paint(3, 3, BlockedBubble);
  engine.paint(3, 2, Res);
  engine.runEventAt(3, 3);

  let bubblePosition;
  for (const cell of engine.grid.centers) {
    if (engine.grid.arrays.types[cell] === engine.resolve(BlockedBubble)) {
      const { x, y } = engine.grid.indexToLogical(cell);
      bubblePosition = [x, y];
    }
  }
  assert.equal(engine.typeAt(3, 3), engine.resolve(Empty));
  assert.equal(countType(engine, BlockedBubble), 1);
  assert.equal(bubblePosition?.[1], 3);
  assert.notEqual(bubblePosition?.[0], 3);
});

test("diffuseInto relocates one atom into empty adjacent space", () => {
  const Drifter = defineElement({
    name: "AUTHORING_DRIFTER",
    program: [diffuseInto()],
  });
  const engine = new Engine({ width: 5, height: 5, elements: [Empty, Drifter], seed: 3 });
  engine.paint(2, 2, Drifter);
  engine.runEventAt(2, 2);

  assert.equal(engine.typeAt(2, 2), engine.resolve(Empty));
  assert.equal(countType(engine, Drifter), 1);
});

test("sinkInto and floatInto displace matching fluid in their directional triads", () => {
  const Sinking = defineElement({
    name: "AUTHORING_SINKING",
    program: [sinkInto(Res)],
  });
  const Floating = defineElement({
    name: "AUTHORING_FLOATING",
    program: [floatInto(Res)],
  });
  const engine = new Engine({ width: 3, height: 5, elements: [Empty, Sinking, Floating, Res], seed: 1 });
  engine.paint(1, 1, Sinking);
  engine.paint(1, 2, Res);
  engine.runEventAt(1, 1);
  assert.equal(engine.typeAt(1, 1), engine.resolve(Res));
  assert.equal(engine.typeAt(1, 2), engine.resolve(Sinking));

  engine.paint(1, 3, Floating);
  engine.paint(1, 2, Res);
  engine.runEventAt(1, 3);
  assert.equal(engine.typeAt(1, 2), engine.resolve(Floating));
  assert.equal(engine.typeAt(1, 3), engine.resolve(Res));
});

test("public wayfinding moves a heading-state agent without duplication", () => {
  const Walker = defineElement({
    name: "AUTHORING_WALKER",
    state: { heading: HEADING_E },
    behavior: (self, ew) => {
      moveDirectionally(self, ew, "EMPTY");
    },
  });
  const engine = new Engine({ width: 5, height: 5, elements: [Empty, Walker], seed: 1 });
  engine.paint(1, 2, Walker);
  engine.runEventAt(1, 2);

  assert.equal(engine.typeAt(1, 2), engine.resolve(Empty));
  assert.equal(engine.typeAt(2, 2), engine.resolve(Walker));
  assert.equal(engine.readStateAt(2, 2, "heading"), HEADING_E);
});

test("makeDecay destroys atoms after their configured lifespan", () => {
  const decayAfterTwo = makeDecay(2, 1);
  const Temporary = defineElement({
    name: "AUTHORING_TEMPORARY",
    behavior: (self, ew) => {
      decayAfterTwo(self, ew);
    },
  });
  const engine = new Engine({ width: 3, height: 3, elements: [Empty, Temporary], seed: 1 });
  engine.paint(1, 1, Temporary);

  engine.runEventAt(1, 1);
  engine.runEventAt(1, 1);
  assert.equal(engine.typeAt(1, 1), engine.resolve(Temporary));
  engine.runEventAt(1, 1);
  assert.equal(engine.typeAt(1, 1), engine.resolve(Empty));
});

test("makeAvoider relocates self away from nearby repellers", () => {
  const avoidRepellers = makeAvoider("AUTHORING_REPELLER");
  const Repeller = defineElement({ name: "AUTHORING_REPELLER" });
  const Avoider = defineElement({
    name: "AUTHORING_AVOIDER",
    behavior: (self, ew) => {
      avoidRepellers(self, ew);
    },
  });
  const engine = new Engine({ width: 9, height: 9, elements: [Empty, Avoider, Repeller, Res], seed: 2 });
  engine.paint(4, 4, Avoider);
  engine.paint(4, 3, Repeller);
  engine.runEventAt(4, 4);

  assert.equal(engine.typeAt(4, 4), engine.resolve(Empty));
  assert.equal(countType(engine, Avoider), 1);
  assert.equal(countType(engine, Repeller), 1);
});
