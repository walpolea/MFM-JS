import { AtomHandle, EventWindowView } from "../core/runtime";

export function decay(ew: EventWindowView, self: AtomHandle, lifeSpan: number, deathChance: number = 1): boolean {
  if (self.age > lifeSpan && ew.random.oneIn(deathChance)) {
    return ew.destroy(0);
  }
  return false;
}
