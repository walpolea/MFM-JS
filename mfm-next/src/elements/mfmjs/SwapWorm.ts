import { defineElement } from "../../core/definition";
import type { ElementDefinition } from "../../core/definition";
import { EW, WINDOW_OFFSETS } from "../../core/offsets";
import type { EventWindowView } from "../../core/runtime";

const OPPOSITES = WINDOW_OFFSETS.map((offset) =>
  WINDOW_OFFSETS.findIndex((candidate) => candidate.x === -offset.x && candidate.y === -offset.y)
);

// Sixteen clockwise headings. Cardinal/diagonal headings move directly; tertiary
// headings randomly choose one of their two nearest adjacent moves, mirroring the
// original Wayfinder behavior closely while keeping state numeric.
const DIRECTION_MOVES: readonly (readonly number[])[] = [
  [4],     // E
  [4, 8],  // ESE
  [8],     // SE
  [8, 3],  // SSE
  [3],     // S
  [3, 6],  // SSW
  [6],     // SW
  [6, 1],  // WSW
  [1],     // W
  [1, 5],  // WNW
  [5],     // NW
  [5, 2],  // NNW
  [2],     // N
  [2, 7],  // NNE
  [7],     // NE
  [7, 4],  // ENE
];

const readLink = (value: number | undefined): number => (value === undefined ? -1 : value);

function validSwapWormSegment(ew: EventWindowView, index: number): boolean {
  return index > 0 && index < WINDOW_OFFSETS.length && ew.is(index, "SWAPWORM");
}

function confirmSwapWormLinks(self: { read(field: string): number | undefined; write(field: string, value: number): void }, ew: EventWindowView): void {
  const behind = readLink(self.read("behind"));
  if (!validSwapWormSegment(ew, behind)) self.write("behind", -1);
  const ahead = readLink(self.read("ahead"));
  if (!validSwapWormSegment(ew, ahead)) self.write("ahead", -1);
}

function swapWormType(self: { read(field: string): number | undefined; color: number; write(field: string, value: number): void }, ew: EventWindowView): "HEAD" | "MIDDLE" | "TAIL" | undefined {
  confirmSwapWormLinks(self, ew);
  const ahead = readLink(self.read("ahead"));
  const behind = readLink(self.read("behind"));
  if (ahead < 0 && behind >= 0) {
    self.color = 0xddeeff;
    return "HEAD";
  }
  if (ahead >= 0 && behind < 0) return "TAIL";
  if (ahead >= 0 && behind >= 0) return "MIDDLE";
  return undefined;
}

function isAheadTemp(self: { read(field: string): number | undefined }, ew: EventWindowView): boolean {
  const ahead = readLink(self.read("ahead"));
  return validSwapWormSegment(ew, ahead) && ew.read(ahead, "temp") === 1;
}

function swapSegments(self: { read(field: string): number | undefined; write(field: string, value: number): void }, ew: EventWindowView, segmentIndex: number): boolean {
  const selfAhead = readLink(self.read("ahead"));
  const selfBehind = readLink(self.read("behind"));
  const segmentAhead = readLink(ew.read(segmentIndex, "ahead"));
  const segmentBehind = readLink(ew.read(segmentIndex, "behind"));

  self.write("ahead", segmentAhead);
  self.write("behind", segmentBehind);
  ew.write(segmentIndex, "ahead", selfAhead);
  ew.write(segmentIndex, "behind", selfBehind);
  return ew.swap(segmentIndex);
}

function growSwapWorm(self: { read(field: string): number | undefined }, ew: EventWindowView, element: ElementDefinition): boolean {
  const emptyTargets = ew.filter(EW.ADJACENT8WAY, "EMPTY");
  if (!emptyTargets.length) return false;
  const moveSite = Math.min(...emptyTargets);
  const growCount = self.read("growCount") ?? 0;
  const behind = readLink(self.read("behind"));
  const moved = ew.move(moveSite, element, 0, {
    growCount: 0,
    ahead: moveSite,
    behind,
    temp: 0,
    heading: -1,
    status: 0,
  });
  if (!moved) return false;

  ew.write(moveSite, "growCount", Math.max(0, growCount - 1));
  ew.write(moveSite, "behind", OPPOSITES[moveSite]);
  return true;
}

function slightRandomHeading(heading: number, random: { oneIn(oneIn: number): boolean }): number {
  return (heading + (random.oneIn(2) ? 1 : -1) + DIRECTION_MOVES.length) % DIRECTION_MOVES.length;
}

const STATUS_HELD = 1;
const STATUS_DIRECTED = 2;

function moveSwapWormHead(self: { read(field: string): number | undefined; write(field: string, value: number): void }, ew: EventWindowView, element: ElementDefinition): boolean {
  if ((self.read("status") ?? 0) === STATUS_HELD) return false;
  let heading = self.read("heading") ?? -1;
  if (heading < 0) {
    self.write("heading", ew.random.below(DIRECTION_MOVES.length));
    return false;
  }
  if (!ew.random.oneIn(2)) return false;

  const moves = DIRECTION_MOVES[heading % DIRECTION_MOVES.length];
  const travelTo = moves[ew.random.below(moves.length)];
  const behind = readLink(self.read("behind"));
  let moved = false;
  if (ew.is(travelTo, "EMPTY")) {
    moved = ew.move(travelTo, element, 0, {
      growCount: 0,
      ahead: travelTo,
      behind,
      temp: 1,
      heading: -1,
      status: 0,
    });
  }

  let nextHeading = heading;
  if ((self.read("status") ?? 0) !== STATUS_DIRECTED && ew.random.oneIn(10)) nextHeading = slightRandomHeading(nextHeading, ew.random);
  if (!moved) nextHeading = slightRandomHeading(nextHeading, ew.random);

  if (moved) {
    ew.write(travelTo, "behind", OPPOSITES[travelTo]);
    ew.write(travelTo, "heading", nextHeading);
  } else {
    self.write("heading", nextHeading);
  }
  return moved;
}

export const SwapWorm = defineElement({
  name: "SWAPWORM",
  symbol: "SWP",
  color: 0xbe146f,
  classes: ["DIRECTIONAL", "DIRECTABLE", "WORM"],
  state: {
    growCount: 8,
    ahead: -1,
    behind: -1,
    temp: 0,
    heading: -1,
    status: 0,
  },
  behavior: (self, ew, runtime) => {
    const element = runtime.registry.definitionForType(self.type) ?? SwapWorm;
    const type = swapWormType(self, ew);
    if (!type && self.age > 1) {
      ew.destroy(0);
      return;
    }

    if ((self.read("growCount") ?? 0) > 0 && growSwapWorm(self, ew, element)) return;

    if (type === "HEAD") {
      moveSwapWormHead(self, ew, element);
      return;
    }

    if (type === "TAIL" && self.read("temp") === 1) {
      const ahead = readLink(self.read("ahead"));
      if (validSwapWormSegment(ew, ahead)) ew.write(ahead, "behind", -1);
      ew.destroy(0);
      return;
    }

    if ((type === "MIDDLE" || type === "TAIL") && isAheadTemp(self, ew)) {
      swapSegments(self, ew, readLink(self.read("ahead")));
    }
  },
});
