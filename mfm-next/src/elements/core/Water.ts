import { defineElement } from "../../core/definition";
import { swap, swapRandom } from "../../capabilities/swap";
import { EW } from "../../core/offsets";

export const Water = defineElement({
  name: "WATER",
  color: 0x0011ee,
  classes: ["WATER"],
  behavior: (self, ew) => {
    if (swap.down(ew) || swap.slip(ew)) return;
    if (self.is("BUBBLY")) {
      swapRandom(ew, EW.N_QUADRANT, "EMPTY");
    }
  },
});
