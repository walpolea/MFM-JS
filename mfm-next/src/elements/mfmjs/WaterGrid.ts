import { defineElement } from "../../core/definition";
import { Builder, BUILDER_WATER_GRID } from "./Builder";

export const WaterGrid = defineElement({
  name: "WATER GRID",
  color: 0x121112,
  classes: ["BUILDER"],
  state: {
    buildMode: BUILDER_WATER_GRID,
    currentStep: 0,
    totalSteps: 40,
    transitionAge: 10,
    didSpread: 0,
  },
  behavior: Builder.behavior,
});
