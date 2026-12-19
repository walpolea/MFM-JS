import { defineElement } from "../../core/definition";
import { Wanderer, WANDERER_MODE_SWAMP_DATA } from "./Wanderer";

export const SwampData = defineElement({
  name: "SWAMP DATA",
  color: 0x542300,
  classes: ["OFSWAMP", "DIRECTIONAL", "DIRECTABLE"],
  state: {
    heading: -1,
    mode: WANDERER_MODE_SWAMP_DATA,
    senseCount: 0,
  },
  behavior: Wanderer.behavior,
});
