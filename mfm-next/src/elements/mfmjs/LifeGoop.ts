import { defineElement } from "../../core/definition";
import { Goop } from "./Goop";

export const LifeGoop = defineElement({
  name: "LIFE GOOP",
  color: 0x54a997,
  classes: ["GOOP", "MOVABLE"],
  state: {
    stickyMode: 2,
    aloneCount: 0,
  },
  behavior: Goop.behavior,
});
