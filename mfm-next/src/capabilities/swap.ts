import { TypeQuery } from "../core/definition";
import { EW } from "../core/offsets";
import { EventWindowView } from "../core/runtime";

export function swapRandom(ew: EventWindowView, indexes: readonly number[], query: TypeQuery = "EMPTY", chance: number = 1): boolean {
  if (chance !== 1 && !ew.random.oneIn(chance)) return false;
  const to = ew.firstRandom(indexes, query);
  return to >= 0 ? ew.swap(to) : false;
}

export const swap = Object.freeze({
  random: swapRandom,
  down: (ew: EventWindowView, chance: number = 1) => swapRandom(ew, EW.S, "EMPTY", chance),
  side: (ew: EventWindowView, chance: number = 1) => swapRandom(ew, [6, 8], "EMPTY", chance),
  slip: (ew: EventWindowView, chance: number = 1) => swapRandom(ew, EW.EQUATOR, "EMPTY", chance),
  patrol: (ew: EventWindowView, chance: number = 1) => swapRandom(ew, EW.ADJACENT4WAY, "EMPTY", chance),
  patrol8: (ew: EventWindowView, chance: number = 1) => swapRandom(ew, EW.ADJACENT8WAY, "EMPTY", chance),
  sink: (ew: EventWindowView, chance: number = 1) => swapRandom(ew, [3, 6, 8], "WATER", chance),
  float: (ew: EventWindowView, chance: number = 1) => swapRandom(ew, [2, 5, 7], "WATER", chance),
});
