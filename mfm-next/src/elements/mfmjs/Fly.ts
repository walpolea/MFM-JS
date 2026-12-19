import { defineElement } from "../../core/definition";
import { Wanderer, WANDERER_MODE_FLY } from "./Wanderer";

export const Fly = defineElement({
  name: "FLY",
  color: 0xccaaff,
  classes: ["DIRECTIONAL", "DIRECTABLE"],
  state: {
    heading: -1,
    mode: WANDERER_MODE_FLY,
    senseCount: 0,
  },
  behavior: Wanderer.behavior,
});
