import { defineElement } from "../../core/definition";
import { Builder, BUILDER_GOOP_GRID } from "./Builder";

export const GoopGrid = defineElement({
  name: "GOOP GRID",
  color: 0x121112,
  classes: ["BUILDER"],
  state: {
    buildMode: BUILDER_GOOP_GRID,
    currentStep: 0,
    totalSteps: 40,
    transitionAge: 10,
    didSpread: 0,
  },
  behavior: Builder.behavior,
});
