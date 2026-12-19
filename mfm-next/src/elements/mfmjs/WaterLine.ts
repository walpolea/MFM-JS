import { defineElement } from "../../core/definition";
import { Builder, BUILDER_WATER_LINE } from "./Builder";

export const WaterLine = defineElement({
  name: "WATER LINE",
  color: 0x121112,
  classes: ["BUILDER"],
  state: {
    buildMode: BUILDER_WATER_LINE,
    currentStep: 0,
    totalSteps: 0,
    transitionAge: 10,
    didSpread: 0,
  },
  behavior: Builder.behavior,
});
