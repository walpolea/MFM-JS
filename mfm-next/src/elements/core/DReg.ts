import { defineElement, u32 } from "../../core/definition";
import { EW } from "../../core/offsets";
import { Res } from "./Res";

export const DReg = defineElement({
  name: "DREG",
  color: 0xff2020,
  state: {
    pDREG_CREATE: u32(1000),
    pRES_CREATE: u32(200),
    pDREG_DESTROY: u32(10),
    pANY_DESTROY: u32(100),
  },
  accessRadius: 1,
  behavior: (self, ew) => {
    const neighbor = ew.firstRandom(EW.ADJACENT4WAY);
    if (neighbor < 0) return;

    if (ew.is(neighbor, "EMPTY")) {
      if (ew.random.oneIn(self.read("pDREG_CREATE") ?? 1000)) {
        ew.move(neighbor, DReg);
      } else if (ew.random.oneIn(self.read("pRES_CREATE") ?? 200)) {
        ew.move(neighbor, Res);
      } else {
        ew.swap(neighbor);
      }
    } else if ((ew.is(neighbor, "DREG") && ew.random.oneIn(self.read("pDREG_DESTROY") ?? 10)) || ew.random.oneIn(self.read("pANY_DESTROY") ?? 100)) {
      ew.move(neighbor);
    }
  },
});
