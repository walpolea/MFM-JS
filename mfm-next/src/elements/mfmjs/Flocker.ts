import { defineElement } from "../../core/definition";
import { Wanderer, WANDERER_MODE_FLOCKER } from "./Wanderer";

export const Flocker = defineElement({
  name: "FLOCKER",
  color: 0x4a9bef,
  classes: ["DIRECTIONAL", "DIRECTABLE", "MOVABLE"],
  state: {
    heading: -1,
    mode: WANDERER_MODE_FLOCKER,
    senseCount: 0,
  },
  behavior: Wanderer.behavior,
});
