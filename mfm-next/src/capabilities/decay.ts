import type { AtomHandle, EventWindowView } from "../core/runtime";

export type DecayCapability = (self: AtomHandle, ew: EventWindowView) => boolean;

export function decay(self: AtomHandle, ew: EventWindowView, lifeSpan: number, deathChance: number = 1): boolean {
  if (self.age <= lifeSpan || !ew.random.oneIn(deathChance)) return false;
  return ew.destroy(0);
}

export function makeDecay(lifeSpan: number, deathChance: number = 1): DecayCapability {
  return (self, ew) => decay(self, ew, lifeSpan, deathChance);
}
