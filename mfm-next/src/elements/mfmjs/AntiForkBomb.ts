import { defineElement } from "../../core/definition";
import { EW } from "../../core/offsets";

export const AntiForkBomb = defineElement({
  name: "ANTIFORKBOMB",
  symbol: "AFK",
  color: 0x00aadd,
  classes: ["MFM"],
  behavior: (self, ew, runtime) => {
    const forkBombs = ew.filter(EW.ADJACENT8WAY, "FORKBOMB");
    for (const target of forkBombs) {
      if (ew.mutate(target, AntiForkBomb)) {
        runtime.grid.arrays.colors[ew.cell(target)] = (self.color + 2048) % 0xffffff;
      }
    }

    if (self.age > 40 && ew.random.oneIn(1)) {
      ew.destroy(0);
      return;
    }

    const antiForkBombs = ew.filter(EW.ADJACENT8WAY, "ANTIFORKBOMB");
    if (antiForkBombs.length && ew.random.oneIn(2)) {
      for (const target of antiForkBombs) {
        if (target === 0) continue;
        const targetCell = ew.cell(target);
        runtime.grid.arrays.colors[targetCell] = (self.color + 1024) % 0xaaffff;
        runtime.grid.arrays.ages[targetCell] = Math.max(0, self.age - 1) >>> 0;
      }
    }
  },
});
