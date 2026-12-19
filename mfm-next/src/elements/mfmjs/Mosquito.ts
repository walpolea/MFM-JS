import { defineElement } from "../../core/definition";
import { Wanderer, WANDERER_MODE_MOSQUITO } from "./Wanderer";

export const Mosquito = defineElement({
  name: "MOSQUITO",
  color: 0xccff55,
  classes: ["DIRECTIONAL", "DIRECTABLE"],
  state: {
    heading: -1,
    mode: WANDERER_MODE_MOSQUITO,
    senseCount: 0,
  },
  behavior: Wanderer.behavior,
});
