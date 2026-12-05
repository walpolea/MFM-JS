import test from "node:test";
import assert from "node:assert/strict";
import { DReg, Empty, EventWindow, Sand, Tile } from "../dist/mfm.js";

test("tile coordinates and event-window indexes map to the same sites", () => {
  const tile = new Tile(6, 5);
  const center = tile.getSiteByXY(3, 2);

  assert.equal(center.ew.getSite(0), center);
  assert.equal(center.ew.getSite(1), tile.getSiteByXY(2, 2));
  assert.equal(center.ew.getSite(2), tile.getSiteByXY(3, 1));
  assert.equal(center.ew.getSite(3), tile.getSiteByXY(3, 3));
  assert.equal(center.ew.getSite(4), tile.getSiteByXY(4, 2));
  assert.equal(center.ew.window.length, 41);
});

test("event-window edges expose undefined sites instead of wrapping", () => {
  const tile = new Tile(4, 4);
  const corner = tile.getSiteByXY(0, 0);

  assert.equal(corner.ew.getSite(1), undefined);
  assert.equal(corner.ew.getSite(2), undefined);
  assert.equal(corner.ew.getSite(3), tile.getSiteByXY(0, 1));
  assert.equal(corner.ew.getSite(4), tile.getSiteByXY(1, 0));
});

test("filter returns only valid matches and an empty random result when no type matches", () => {
  const tile = new Tile(5, 5);
  const center = tile.getSiteByXY(2, 2);

  assert.equal(center.ew.filter(EventWindow.ADJACENT4WAY, "EMPTY").length, 4);
  assert.deepEqual(center.ew.filter(EventWindow.ADJACENT4WAY, "SAND", true), []);

  for (const index of EventWindow.ADJACENT4WAY) {
    center.ew.mutate(index, Sand.CREATE);
  }

  assert.equal(center.ew.filter(EventWindow.ADJACENT4WAY, "EMPTY").length, 0);
  assert.equal(center.ew.filter(EventWindow.ADJACENT4WAY, "SAND").length, 4);
});

test("move, swap, and mutate update atoms through the event window", () => {
  const tile = new Tile(5, 5);
  const center = tile.getSiteByXY(2, 2);
  const south = tile.getSiteByXY(2, 3);

  center.atom = Sand.CREATE();
  assert.equal(center.ew.swap(3), true);
  assert.equal(south.atom.TYPE.name, "SAND");
  assert.equal(center.atom.TYPE.name, "EMPTY");

  assert.equal(center.ew.move(0, undefined, 3), true);
  assert.equal(center.atom.TYPE.name, "SAND");
  assert.equal(south.atom.TYPE.name, "EMPTY");

  assert.equal(center.ew.mutate(4, Sand.CREATE), true);
  assert.equal(tile.getSiteByXY(3, 2).atom.TYPE.name, "SAND");
});

test("element creators preserve default state and generate unique atom state", () => {
  const first = DReg.CREATE();
  const second = DReg.CREATE();

  assert.equal(first.state.pDREG_CREATE, 1000);
  assert.equal(first.state.color, 0xff2020);
  assert.notEqual(first.state.uid, second.state.uid);

  first.state.age++;
  assert.equal(second.state.age, 0);
});

test("type overrides do not mutate the base element type", () => {
  const override = Sand.CREATE({ color: 0x123456 });
  const standard = Sand.CREATE();

  assert.equal(override.TYPE.color, 0x123456);
  assert.equal(standard.TYPE.color, 0xffdd00);
  assert.equal(override.state.color, 0x123456);
});

test("classifications copy on write without affecting other atoms of the same type", () => {
  const first = Sand.CREATE();
  const second = Sand.CREATE();

  first.classifyAs("TEST-CLASSIFICATION");
  assert.equal(first.is("TEST-CLASSIFICATION"), true);
  assert.equal(second.is("TEST-CLASSIFICATION"), false);

  first.declassify("SAND");
  assert.equal(first.is("SAND"), false);
  assert.equal(second.is("SAND"), true);
});

test("base atoms are created lazily without changing the public API", () => {
  const tile = new Tile(2, 2);
  const site = tile.getSiteByXY(0, 0);

  assert.equal(site.baseAtom.TYPE.name, "EMPTY");
  site.baseAtom = Sand.CREATE();
  assert.equal(site.baseAtom.TYPE.name, "SAND");
});
