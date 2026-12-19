import { defineElement } from "../../core/definition";
import { EW } from "../../core/offsets";

export const ForkBomb = defineElement({
  name: "FORKBOMB",
  symbol: "FKB",
  color: 0xdd0000,
  classes: ["MFM"],
  behavior: (self, ew, runtime) => {
    const target = ew.firstRandom(EW.ADJACENT4WAY);
    if (target < 0) return;
    if (ew.mutate(target, ForkBomb)) {
      runtime.grid.arrays.colors[ew.cell(target)] = (self.color + 512) % 0xffffff;
    }
  },
});
