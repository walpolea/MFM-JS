import type { AtomHandle, EventWindowView } from "../../core/runtime";

export function decay(self: AtomHandle, ew: EventWindowView, lifeSpan: number, deathChance: number = 1): boolean {
  if (self.age <= lifeSpan || !ew.random.oneIn(deathChance)) return false;
  return ew.destroy(0);
}
