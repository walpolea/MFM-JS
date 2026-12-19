import test from "node:test";
import assert from "node:assert/strict";
import {
  Element,
  ElementRegistry,
  EventWindow,
  ScopedElementRegistry,
  SeededRandomSource,
  SimulationController,
  Tile,
  captureTileSnapshot,
  createTileFromSnapshot,
  restoreTileSnapshot,
} from "../dist/mfm.js";

class Mover extends Element {
  static CREATE = Mover.CREATOR(
    { name: "TEST_MOVER", symbol: "TMV", class: Mover, color: 0x00ffff, classifications: ["MOVER"] },
    { energy: 5 },
    { registerGlobal: false }
  );

  behave(ew) {
    super.behave(ew);
    const east = ew.getSite(4);
    if (east && east.atom.is("EMPTY")) {
      ew.swap(4);
      return;
    }
    const empty = ew.filter(EventWindow.ADJACENT4WAY, "EMPTY", true);
    if (empty.length > 0) {
      ew.swap(empty[0]);
    }
  }
}

class Spawner extends Element {
  static CREATE = Spawner.CREATOR(
    { name: "TEST_SPAWNER", symbol: "TSP", class: Spawner, color: 0xff00ff },
    {},
    { registerGlobal: false }
  );

  behave(ew) {
    super.behave(ew);
    if (ew.is(3, "EMPTY")) {
      ew.mutate(3, Decayer.CREATE);
    }
  }
}

class Decayer extends Element {
  static CREATE = Decayer.CREATOR(
    { name: "TEST_DECAYER", symbol: "TDC", class: Decayer, color: 0xffaa00 },
    {},
    { registerGlobal: false }
  );

  behave(ew) {
    super.behave(ew);
    ew.destroy(0);
  }
}

const TEST_PHYSICS = {
  name: "Test Physics",
  elements: [Mover.CREATE.TYPE, Spawner.CREATE.TYPE, Decayer.CREATE.TYPE],
};

test("scoped physics elements do not pollute the global ElementRegistry", () => {
  assert.equal(ElementRegistry.getType("TEST_MOVER"), undefined);
  assert.equal(ElementRegistry.getType("TEST_SPAWNER"), undefined);

  const scoped = ScopedElementRegistry.fromPhysicsSet(TEST_PHYSICS);
  assert.equal(scoped.hasType("TEST_MOVER"), true);
  assert.equal(scoped.hasType("EMPTY"), true);
});

test("snapshots preserve atom coordinates, state, and custom classifications", () => {
  const registry = ScopedElementRegistry.fromPhysicsSet(TEST_PHYSICS);
  const tile = new Tile(5, 5);
  const mover = Mover.CREATE(undefined, { energy: 42, tag: "alpha" });
  mover.classifyAs("SPECIAL");
  mover.declassify("MOVER");

  tile.getSiteByXY(2, 3).atom = mover;

  const snapshot = captureTileSnapshot(tile);
  assert.equal(snapshot.version, 1);
  assert.equal(snapshot.width, 5);
  assert.equal(snapshot.height, 5);
  assert.equal(snapshot.atoms.length, 1);
  assert.equal(snapshot.atoms[0].type, "TEST_MOVER");
  assert.equal(snapshot.atoms[0].state.energy, 42);
  assert.equal(snapshot.atoms[0].state.tag, "alpha");

  const restoredTile = createTileFromSnapshot(snapshot, registry);
  const restoredAtom = restoredTile.getSiteByXY(2, 3).atom;
  assert.equal(restoredAtom.TYPE.name, "TEST_MOVER");
  assert.equal(restoredAtom.state.energy, 42);
  assert.equal(restoredAtom.state.tag, "alpha");
  assert.equal(restoredAtom.is("SPECIAL"), true);
  assert.equal(restoredAtom.is("MOVER"), false);
});

test("snapshots preserve saved state even when an element's init() writes default fields", () => {
  class PhasedAtom extends Element {
    static CREATE = PhasedAtom.CREATOR(
      { name: "TEST_PHASED", symbol: "TPH", class: PhasedAtom, color: 0x112233 },
      {},
      { registerGlobal: false }
    );

    constructor(type, state) {
      super(type, state);
      this.wr("phase", "BUILD");
    }
  }

  const registry = new ScopedElementRegistry([PhasedAtom.CREATE.TYPE]);
  const tile = new Tile(3, 3);
  const atom = PhasedAtom.CREATE();
  atom.wr("phase", "RUNNING");
  tile.getSiteByXY(1, 1).atom = atom;

  const snapshot = captureTileSnapshot(tile);
  const restored = createTileFromSnapshot(snapshot, registry);
  assert.equal(restored.getSiteByXY(1, 1).atom.rd("phase"), "RUNNING");
});

test("restoring a snapshot fails clearly when an element type is missing from the registry", () => {
  const tile = new Tile(4, 4);
  const badSnapshot = {
    version: 1,
    width: 4,
    height: 4,
    atoms: [{ x: 1, y: 1, type: "NONEXISTENT_ATOM" }],
  };

  const emptyScoped = new ScopedElementRegistry([]);
  assert.throws(() => restoreTileSnapshot(tile, badSnapshot, emptyScoped), /Unknown element type "NONEXISTENT_ATOM"/);
});

test("SimulationController reproduces exact trajectories from the same seed", () => {
  const registry = ScopedElementRegistry.fromPhysicsSet(TEST_PHYSICS);
  const initialSnapshot = {
    version: 1,
    width: 6,
    height: 6,
    atoms: [
      { x: 1, y: 2, type: "TEST_MOVER", state: { energy: 10 } },
      { x: 3, y: 2, type: "TEST_SPAWNER" },
    ],
  };

  const runWithSeed = (seed) => {
    const tile = createTileFromSnapshot(initialSnapshot, registry, new SeededRandomSource(seed));
    const controller = new SimulationController(tile, {
      random: new SeededRandomSource(seed),
      registry,
    });
    const events = controller.step(40);
    return {
      tick: controller.tick,
      events: events.map((e) => ({
        tick: e.tick,
        origin: e.origin,
        originTypeBefore: e.originTypeBefore,
        operations: e.operations,
        explanation: e.explanation,
      })),
      finalSnapshot: captureTileSnapshot(controller.tile).atoms.map((a) => ({
        x: a.x,
        y: a.y,
        type: a.type,
        age: a.state.age,
      })),
    };
  };

  const runA = runWithSeed("lesson-seed-1");
  const runB = runWithSeed("lesson-seed-1");
  const runC = runWithSeed("lesson-seed-2");

  assert.equal(runA.tick, 40);
  assert.deepEqual(runA, runB);
  assert.notDeepEqual(runA.events, runC.events);
});

test("SimulationController captures swap, mutate, destroy, and no-op event records with explanations", () => {
  const registry = ScopedElementRegistry.fromPhysicsSet(TEST_PHYSICS);
  const initialSnapshot = {
    version: 1,
    width: 5,
    height: 5,
    atoms: [
      { x: 1, y: 1, type: "TEST_MOVER" },
      { x: 3, y: 1, type: "TEST_SPAWNER" },
    ],
  };

  const tile = createTileFromSnapshot(initialSnapshot, registry, new SeededRandomSource(7));
  const controller = new SimulationController(tile, {
    random: new SeededRandomSource(7),
    registry,
  });

  // 1. No-op on EMPTY
  const emptyEvent = controller.stepAt({ x: 0, y: 0 });
  assert.equal(emptyEvent.tick, 1);
  assert.equal(emptyEvent.operations.length, 0);
  assert.match(emptyEvent.explanation, /EMPTY at \(0,0\) took no action/);

  // 2. Swap on TEST_MOVER moving East (1,1) -> (2,1)
  const swapEvent = controller.stepAt({ x: 1, y: 1 });
  assert.equal(swapEvent.tick, 2);
  assert.equal(swapEvent.originTypeBefore, "TEST_MOVER");
  assert.equal(swapEvent.originTypeAfter, "EMPTY");
  assert.equal(swapEvent.operations.length, 1);
  assert.equal(swapEvent.operations[0].kind, "swap");
  assert.deepEqual(swapEvent.operations[0].from, { x: 1, y: 1 });
  assert.deepEqual(swapEvent.operations[0].to, { x: 2, y: 1 });
  assert.match(swapEvent.explanation, /TEST_MOVER at \(1,1\) swapped with EMPTY at \(2,1\)/);

  // 3. Mutate on TEST_SPAWNER creating TEST_DECAYER South at (3,2)
  const mutateEvent = controller.stepAt({ x: 3, y: 1 });
  assert.equal(mutateEvent.operations.length, 1);
  assert.equal(mutateEvent.operations[0].kind, "mutate");
  assert.equal(mutateEvent.operations[0].toTypeAfter, "TEST_DECAYER");
  assert.match(mutateEvent.explanation, /EMPTY at \(3,2\) mutated into TEST_DECAYER/);

  // 4. Destroy on TEST_DECAYER at (3,2)
  const destroyEvent = controller.stepAt({ x: 3, y: 2 });
  assert.equal(destroyEvent.operations.length, 1);
  assert.equal(destroyEvent.operations[0].kind, "destroy");
  assert.equal(destroyEvent.operations[0].toTypeBefore, "TEST_DECAYER");
  assert.equal(destroyEvent.operations[0].toTypeAfter, "EMPTY");
  assert.match(destroyEvent.explanation, /TEST_DECAYER at \(3,2\) was destroyed/);

  // 5. Reset restores initial state and tick = 0
  controller.reset(initialSnapshot, new SeededRandomSource(7));
  assert.equal(controller.tick, 0);
  assert.equal(controller.lastEvent, null);
  assert.equal(controller.tile.getSiteByXY(1, 1).atom.TYPE.name, "TEST_MOVER");
  assert.equal(controller.tile.getSiteByXY(2, 1).atom.TYPE.name, "EMPTY");
});
