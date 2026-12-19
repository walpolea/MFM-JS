import { defineElement } from "../../core/definition";
import { Goop } from "./Goop";

export const HC3Goop = defineElement({
  name: "HC3 GOOP",
  color: 0x54a997,
  classes: ["GOOP", "MOVABLE"],
  state: {
    stickyMode: 3,
    aloneCount: 0,
  },
  behavior: Goop.behavior,
});
