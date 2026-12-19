import { defineElement } from "../../core/definition";
import { Builder, BUILDER_SAND_GRID } from "./Builder";

export const SandGrid = defineElement({
  name: "SAND GRID",
  color: 0x121112,
  classes: ["BUILDER"],
  state: {
    buildMode: BUILDER_SAND_GRID,
    currentStep: 0,
    totalSteps: 40,
    transitionAge: 10,
    didSpread: 0,
  },
  behavior: Builder.behavior,
});
