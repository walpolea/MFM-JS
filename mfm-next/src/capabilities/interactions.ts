import type { TypeQuery } from "../core/definition";
import type { AtomHandle, EventWindowView } from "../core/runtime";
import { frontIndexes, INDEX_HEADINGS } from "./wayfinding";

export type InteractionCapability = (self: AtomHandle, ew: EventWindowView) => boolean;

export function makeRepeller(
  repelTypes: TypeQuery,
  fromIndexes: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8],
  toIndexes: readonly number[] = [37, 38, 39, 40, 25, 26, 27, 28]
): InteractionCapability {
  if (fromIndexes.length > toIndexes.length) throw new Error("fromIndexes must not be longer than toIndexes");
  const repelMap = new Map<number, number>();
  fromIndexes.forEach((fromIndex, index) => repelMap.set(fromIndex, toIndexes[index]));

  return (_self, ew) => {
    const repellers = ew.filter(fromIndexes, repelTypes);
    const emptyDestinations = ew.filter(toIndexes, "EMPTY");
    if (!repellers.length || !emptyDestinations.length) return false;

    for (const target of repellers) {
      const opposing = repelMap.get(target);
      const destination = opposing !== undefined && emptyDestinations.includes(opposing)
        ? opposing
        : emptyDestinations[ew.random.below(emptyDestinations.length)];
      if (destination !== undefined && ew.move(destination, undefined, target)) return true;
    }
    return false;
  };
}

export function makeAvoider(
  repelTypes: TypeQuery,
  fromIndexes: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8],
  toIndexes: readonly number[] = [40, 39, 38, 37, 28, 27, 26, 25]
): InteractionCapability {
  return (_self, ew) => {
    const repellers = ew.filter(fromIndexes, repelTypes);
    const emptyDestinations = ew.filter(toIndexes, "EMPTY");
    if (!repellers.length || !emptyDestinations.length) return false;
    const destination = emptyDestinations[ew.random.below(emptyDestinations.length)];
    return ew.move(destination);
  };
}

export function makeAttractor(
  attractTypes: TypeQuery,
  view: readonly number[],
  swapTypes: TypeQuery = "EMPTY"
): InteractionCapability {
  return (_self, ew) => {
    const attractor = ew.firstRandom(view, attractTypes);
    if (attractor < 0) return false;
    const heading = INDEX_HEADINGS[attractor];
    if (heading < 0) return false;
    const destinations = ew.filter(frontIndexes(heading, true), swapTypes);
    if (!destinations.length) return false;
    destinations.sort((a, b) => Math.abs(attractor - a) - Math.abs(attractor - b));
    return ew.swap(destinations[ew.random.below(destinations.length)]);
  };
}
