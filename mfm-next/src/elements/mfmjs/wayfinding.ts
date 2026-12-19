import type { ElementInput, TypeQuery } from "../../core/definition";
import type { AtomHandle, EventWindowView } from "../../core/runtime";

export const HEADING_E = 0;
export const HEADING_SE = 2;
export const HEADING_S = 4;
export const HEADING_SW = 6;
export const HEADING_W = 8;
export const HEADING_NW = 10;
export const HEADING_N = 12;
export const HEADING_NE = 14;
export const HEADING_COUNT = 16;

export const PRIMARY_HEADINGS = Object.freeze([HEADING_E, HEADING_S, HEADING_W, HEADING_N]);

// Sixteen clockwise headings. Cardinal/diagonal headings move directly; tertiary
// headings randomly choose one of their two nearest adjacent moves, mirroring the
// original Wayfinder behavior closely while keeping state numeric.
export const DIRECTION_MOVES: readonly (readonly number[])[] = [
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

export const DIRECTION_INDEXES: readonly number[] = Object.freeze([
  4, 20, 8, 18,
  3, 16, 6, 14,
  1, 13, 5, 15,
  2, 17, 7, 19,
]);

export const normalizeHeading = (heading: number): number => ((heading % HEADING_COUNT) + HEADING_COUNT) % HEADING_COUNT;
export const slightLeft = (heading: number): number => normalizeHeading(heading - 1);
export const slightRight = (heading: number): number => normalizeHeading(heading + 1);
export const veerLeft = (heading: number): number => normalizeHeading(heading - 2);
export const veerRight = (heading: number): number => normalizeHeading(heading + 2);
export const turnLeft = (heading: number): number => normalizeHeading(heading - 4);
export const turnRight = (heading: number): number => normalizeHeading(heading + 4);
export const reverseHeading = (heading: number): number => normalizeHeading(heading + 8);

export function randomHeading(random: { below(count: number): number }, headings: readonly number[] | undefined = undefined): number {
  if (headings?.length) return headings[random.below(headings.length)];
  return random.below(HEADING_COUNT);
}

export function slightRandomHeading(heading: number, random: { oneIn(oneIn: number): boolean }): number {
  return random.oneIn(2) ? slightRight(heading) : slightLeft(heading);
}

export function veerRandomHeading(heading: number, random: { oneIn(oneIn: number): boolean }): number {
  return random.oneIn(2) ? veerRight(heading) : veerLeft(heading);
}

export function directionIndex(heading: number): number {
  return DIRECTION_INDEXES[normalizeHeading(heading)];
}

export function directionalMoveIndex(heading: number, random: { below(count: number): number }): number {
  const moves = DIRECTION_MOVES[normalizeHeading(heading)];
  return moves[random.below(moves.length)];
}

const W_LINE = [1, 9, 21, 37];
const N_LINE = [2, 10, 22, 38];
const S_LINE = [3, 11, 23, 39];
const E_LINE = [4, 12, 24, 40];
const NW_LINE = [5, 25];
const SW_LINE = [6, 26];
const NE_LINE = [7, 27];
const SE_LINE = [8, 28];
const WNW_LINE = [13, 29];
const NNW_LINE = [15, 31];
const NNE_LINE = [17, 33];
const ENE_LINE = [19, 35];
const WSW_LINE = [14, 30];
const SSW_LINE = [16, 32];
const SSE_LINE = [18, 34];
const ESE_LINE = [20, 36];

export const FRONT_INDEXES: readonly (readonly number[])[] = Object.freeze([
  E_LINE, ESE_LINE, SE_LINE, SSE_LINE,
  S_LINE, SSW_LINE, SW_LINE, WSW_LINE,
  W_LINE, WNW_LINE, NW_LINE, NNW_LINE,
  N_LINE, NNE_LINE, NE_LINE, ENE_LINE,
]);

export const FRONT_QUADRANT_INDEXES: readonly (readonly number[])[] = Object.freeze([
  [4, 12, 19, 20, 24, 35, 36, 40],       // E
  [8, 20, 28, 36],                       // ESE
  [8, 18, 20, 28, 34, 36],               // SE
  [8, 18, 28, 34],                       // SSE
  [3, 11, 16, 18, 23, 32, 34, 39],       // S
  [6, 16, 26, 32],                       // SSW
  [6, 14, 16, 26, 30, 32],               // SW
  [6, 14, 26, 30],                       // WSW
  [1, 9, 13, 14, 21, 29, 30, 37],        // W
  [5, 13, 25, 29],                       // WNW
  [5, 13, 15, 25, 29, 31],               // NW
  [5, 15, 25, 31],                       // NNW
  [2, 10, 15, 17, 22, 31, 33, 38],       // N
  [7, 17, 27, 33],                       // NNE
  [7, 17, 19, 27, 33, 35],               // NE
  [7, 19, 27, 35],                       // ENE
]);

export const frontIndexes = (heading: number, quadrant: boolean = false): readonly number[] =>
  (quadrant ? FRONT_QUADRANT_INDEXES : FRONT_INDEXES)[normalizeHeading(heading)];
export const behindIndexes = (heading: number, quadrant: boolean = false): readonly number[] => frontIndexes(reverseHeading(heading), quadrant);
export const leftIndexes = (heading: number, quadrant: boolean = false): readonly number[] => frontIndexes(turnLeft(heading), quadrant);
export const rightIndexes = (heading: number, quadrant: boolean = false): readonly number[] => frontIndexes(turnRight(heading), quadrant);

export const INDEX_HEADINGS: readonly number[] = (() => {
  const headings = Array.from({ length: 41 }, () => -1);
  const assign = (indexes: readonly number[], heading: number): void => {
    for (const index of indexes) headings[index] = heading;
  };
  assign(E_LINE, HEADING_E);
  assign(ESE_LINE, 1);
  assign(SE_LINE, HEADING_SE);
  assign(SSE_LINE, 3);
  assign(S_LINE, HEADING_S);
  assign(SSW_LINE, 5);
  assign(SW_LINE, HEADING_SW);
  assign(WSW_LINE, 7);
  assign(W_LINE, HEADING_W);
  assign(WNW_LINE, 9);
  assign(NW_LINE, HEADING_NW);
  assign(NNW_LINE, 11);
  assign(N_LINE, HEADING_N);
  assign(NNE_LINE, 13);
  assign(NE_LINE, HEADING_NE);
  assign(ENE_LINE, 15);
  return headings;
})();

const matchesMovementQuery = (ew: EventWindowView, index: number, query: TypeQuery | "ANY"): boolean =>
  query === "ANY" || ew.is(index, query);

export function moveInHeading(
  ew: EventWindowView,
  self: AtomHandle,
  heading: number,
  query: TypeQuery | "ANY" = "EMPTY",
  leavingElement?: ElementInput,
  leavingState?: Record<string, number>
): number {
  const travelTo = directionalMoveIndex(heading, ew.random);
  if (!matchesMovementQuery(ew, travelTo, query)) return -1;
  return ew.move(travelTo, leavingElement, 0, leavingState) ? travelTo : -1;
}

export function moveDirectionally(
  ew: EventWindowView,
  self: AtomHandle,
  query: TypeQuery | "ANY" = "EMPTY",
  leavingElement?: ElementInput,
  leavingState?: Record<string, number>
): number {
  const heading = self.read("heading");
  if (heading === undefined || heading < 0) return -1;
  return moveInHeading(ew, self, heading, query, leavingElement, leavingState);
}

export function swapInHeading(ew: EventWindowView, heading: number, query: TypeQuery | "ANY" = "EMPTY"): number {
  const travelTo = directionalMoveIndex(heading, ew.random);
  if (!matchesMovementQuery(ew, travelTo, query)) return -1;
  return ew.swap(travelTo) ? travelTo : -1;
}

export function swapDirectionally(ew: EventWindowView, self: AtomHandle, query: TypeQuery | "ANY" = "EMPTY"): number {
  const heading = self.read("heading");
  if (heading === undefined || heading < 0) return -1;
  return swapInHeading(ew, heading, query);
}

export function direct(ew: EventWindowView, index: number, heading: number): boolean {
  return ew.write(index, "heading", normalizeHeading(heading));
}

export function headingAfterMove(self: AtomHandle, ew: EventWindowView, movedTo: number, heading: number): void {
  if (movedTo >= 0) ew.write(movedTo, "heading", normalizeHeading(heading));
  else self.write("heading", normalizeHeading(heading));
}
