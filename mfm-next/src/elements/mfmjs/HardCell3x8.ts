import { defineElement } from "../../core/definition";
import { HardCell3 } from "./HardCell3";

export const HardCell3x8 = defineElement({
  name: "HARDCELL3x8",
  symbol: "HC3",
  color: 0xbe146f,
  classes: ["HARDCELL3"],
  state: {
    maxHops: 8,
    stasus: 0,
    localId: -1,
    hops: -1,
  },
  behavior: HardCell3.behavior,
});
