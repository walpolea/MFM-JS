import { defineElement } from "../../core/definition";
import { Builder, BUILDER_WORM_TRAP_WALL } from "./Builder";

export const WormTrapWall = defineElement({
  name: "WORM TRAP WALL",
  color: 0x121112,
  classes: ["BUILDER"],
  state: {
    buildMode: BUILDER_WORM_TRAP_WALL,
    currentStep: 0,
    totalSteps: 5,
    transitionAge: 1,
    didSpread: 0,
  },
  behavior: Builder.behavior,
});
