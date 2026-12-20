import { defineElement } from "../../core/definition";
import { swap } from "../../capabilities/swap";

export const Sand = defineElement({
  name: "SAND",
  symbol: "SND",
  color: 0xffdd00,
  classes: ["SAND", "MOVABLE"],
  accessRadius: 1,
  behavior: (self, ew) => {
    if (swap.down(ew) || swap.side(ew)) return;
    if (self.is("FLOATS")) {
      swap.float(ew, 1.25);
    } else {
      swap.sink(ew);
    }
  },
});
