import { defineElement } from "../../core/definition";
import { EW } from "../../core/offsets";
import type { AtomHandle, EventWindowView } from "../../core/runtime";
import { HEADING_E, HEADING_N, HEADING_S, HEADING_W, moveInHeading } from "./wayfinding";

const CELL_SITES = [21, 22, 23, 24];
const CELL_WANDER_MAP: Readonly<Record<number, readonly number[]>> = {
  0: [1, 2, 3, 4],
  21: [9, 29, 30, 37],
  22: [10, 31, 33, 38],
  23: [11, 32, 34, 39],
  24: [12, 35, 36, 40],
};
const CELL_DIRECTION_MAP: Readonly<Record<number, number>> = {
  2: HEADING_N, 11: HEADING_N, 29: HEADING_N, 35: HEADING_N, 38: HEADING_N,
  4: HEADING_E, 9: HEADING_E, 33: HEADING_E, 34: HEADING_E, 40: HEADING_E,
  1: HEADING_W, 12: HEADING_W, 31: HEADING_W, 32: HEADING_W, 37: HEADING_W,
  3: HEADING_S, 10: HEADING_S, 30: HEADING_S, 36: HEADING_S, 39: HEADING_S,
};
const COLORS = [0xff0000, 0xff7f00, 0xffff00, 0x00ff00, 0x0000ff, 0x4b0082, 0x9400d3];

const localNeighbors = (ew: EventWindowView, localId: number, indexes: readonly number[] = CELL_SITES): number[] =>
  ew.filter(indexes, "HARDCELL3").filter((index) => ew.read(index, "localId") === localId);

const hopsOf = (self: AtomHandle): number => self.read("hops") ?? -1;
const maxHopsOf = (self: AtomHandle): number => self.read("maxHops") ?? 16;
const isRoot = (self: AtomHandle): boolean => hopsOf(self) === 0;
const isEnd = (self: AtomHandle): boolean => hopsOf(self) === maxHopsOf(self);

function upstreams(self: AtomHandle, ew: EventWindowView, localId: number): number[] {
  return localNeighbors(ew, localId).filter((index) => (ew.read(index, "hops") ?? -1) > hopsOf(self));
}

function hasStasis(self: AtomHandle, ew: EventWindowView, localId: number): boolean {
  if (isEnd(self)) return true;
  const neighbors = localNeighbors(ew, localId);
  if (neighbors.length !== ew.count(CELL_SITES)) return false;
  return !upstreams(self, ew, localId).some((index) => (ew.read(index, "stasus") ?? 0) !== 1);
}

function hasBadStructure(self: AtomHandle, ew: EventWindowView, localId: number): boolean {
  const hops = hopsOf(self);
  return localNeighbors(ew, localId).some((index) => {
    const neighborHops = ew.read(index, "hops") ?? -1;
    return neighborHops < 0 || neighborHops > hops + 1 || neighborHops < hops - 1;
  });
}

function setHopColor(self: AtomHandle): void {
  const hops = Math.max(0, hopsOf(self));
  self.color = COLORS[hops % COLORS.length];
}

function figureHops(self: AtomHandle, ew: EventWindowView, localId: number): void {
  const neighbors = localNeighbors(ew, localId);
  if (neighbors.length === 0 || hopsOf(self) === 0) {
    self.write("hops", 0);
    setHopColor(self);
    return;
  }

  const neighborHops = neighbors
    .map((index) => ew.read(index, "hops") ?? -1)
    .filter((hops) => hops >= 0);
  if (!neighborHops.length) return;

  self.write("hops", Math.min(...neighborHops) + 1);
  setHopColor(self);
}

function shouldRegrow(self: AtomHandle, ew: EventWindowView, localId: number): boolean {
  if (isEnd(self)) return false;
  return localNeighbors(ew, localId, EW.ALLADJACENT).length !== 4;
}

function shouldMove(self: AtomHandle, ew: EventWindowView, localId: number): number {
  const empties = ew.filter(CELL_SITES, "EMPTY");
  if (!empties.length) return -1;

  const empty = empties[ew.random.below(empties.length)];
  const lookArounds = CELL_WANDER_MAP[empty];
  if (!lookArounds) return -1;

  const upstreamCells = localNeighbors(ew, localId, lookArounds)
    .filter((index) => (ew.read(index, "hops") ?? -1) < hopsOf(self));
  if (!upstreamCells.length) return -1;
  const chosen = upstreamCells[ew.random.below(upstreamCells.length)];
  return CELL_DIRECTION_MAP[chosen] ?? -1;
}

export const HardCell3 = defineElement({
  name: "HARDCELL3x16",
  symbol: "HC3",
  color: 0xbe146f,
  classes: ["HARDCELL3"],
  state: {
    maxHops: 16,
    stasus: 0,
    localId: -1,
    hops: -1,
  },
  behavior: (self, ew, runtime) => {
    let localId = self.read("localId") ?? -1;
    if (localId < 0) {
      localId = ew.random.below(255);
      self.write("localId", localId);
    }

    self.write("stasus", hasStasis(self, ew, localId) ? 1 : 0);

    if (hopsOf(self) < 0 || hasBadStructure(self, ew, localId)) {
      figureHops(self, ew, localId);
      return;
    }

    if (!isRoot(self)) {
      const heading = shouldMove(self, ew, localId);
      if (heading >= 0 && moveInHeading(ew, self, heading, "EMPTY") >= 0) return;
    }

    if (shouldRegrow(self, ew, localId)) {
      const empties = ew.filter(CELL_SITES, "EMPTY");
      if (empties.length) {
        ew.mutateMany(empties, runtime.registry.definitionForType(self.type) ?? HardCell3, {
          maxHops: maxHopsOf(self),
          localId,
          hops: -1,
        });
      }
    }

    if (isRoot(self) && (self.read("stasus") ?? 0) === 1 && ew.random.oneIn(4) && localNeighbors(ew, localId).length === CELL_SITES.length) {
      const wanderTo = ew.firstRandom(CELL_WANDER_MAP[0]);
      if (wanderTo >= 0) ew.swap(wanderTo);
    }

    if (isEnd(self)) self.classifyAs("HC3-END");
  },
});
