import { defineElement } from "../../core/definition";
import { Wanderer, WANDERER_MODE_BIRD } from "./Wanderer";

export const Bird = defineElement({
  name: "BIRD",
  color: 0x4a9bef,
  classes: ["DIRECTIONAL", "DIRECTABLE", "BIRD"],
  state: {
    heading: -1,
    mode: WANDERER_MODE_BIRD,
    senseCount: 0,
  },
  behavior: Wanderer.behavior,
});
