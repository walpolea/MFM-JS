import { defineElement } from "../../core/definition";
import { SwapWorm } from "./SwapWorm";

export const SmolSwapWorm = defineElement({
  name: "SMOLSW",
  symbol: "SWP",
  color: 0xbe146f,
  classes: ["SWAPWORM", "DIRECTIONAL", "DIRECTABLE", "WORM"],
  state: {
    growCount: 2,
    ahead: -1,
    behind: -1,
    temp: 0,
    heading: -1,
    status: 0,
  },
  behavior: SwapWorm.behavior,
});
