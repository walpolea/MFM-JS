import { defineElement } from "../../core/definition";
import { Builder, BUILDER_MOVABLE_WALL_GRID } from "./Builder";

export const MovableWallGrid = defineElement({
  name: "MOVABLE WALL GRID",
  color: 0x121112,
  classes: ["BUILDER"],
  state: {
    buildMode: BUILDER_MOVABLE_WALL_GRID,
    currentStep: 0,
    totalSteps: 0,
    transitionAge: 10,
    didSpread: 0,
  },
  behavior: Builder.behavior,
});
