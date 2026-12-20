import { swap, swapRandom } from "../../capabilities/swap";
import type { AtomHandle, EventWindowView } from "../../core/runtime";
import { EW } from "../../core/offsets";

export function legacySandBehavior(self: AtomHandle, ew: EventWindowView): void {
  if (swap.down(ew) || swap.side(ew)) return;

  if (
    self.is("BUBBLY") &&
    ew.any(EW.S_QUADRANT, "SAND") &&
    swapRandom(ew, EW.N_QUADRANT, "EMPTY")
  ) {
    return;
  }

  if (self.is("FLOATS")) {
    swap.float(ew, 1.25);
  } else {
    swap.sink(ew);
  }
}

export function legacyWaterBehavior(self: AtomHandle, ew: EventWindowView): void {
  if (swap.down(ew) || swap.slip(ew)) return;

  if (self.is("BUBBLY") && ew.any(EW.S_QUADRANT, "WATER")) {
    swapRandom(ew, EW.N_QUADRANT, "EMPTY");
  }
}
