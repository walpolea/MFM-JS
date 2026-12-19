import { defineElement } from "../../core/definition";
import { EW } from "../../core/offsets";
import { Sand } from "../core/Sand";
import { Water } from "../core/Water";
import { LifeGoop } from "./LifeGoop";
import { MovableWall } from "./MovableWall";
import { Wall } from "./Wall";

export const BUILDER_MOVABLE_WALL_GRID = 0;
export const BUILDER_GOOP_GRID = 1;
export const BUILDER_WORM_TRAP_WALL = 2;
export const BUILDER_SAND_GRID = 3;
export const BUILDER_WATER_GRID = 4;
export const BUILDER_WATER_LINE = 5;

const builtElement = (mode: number) => {
  if (mode === BUILDER_GOOP_GRID) return LifeGoop;
  if (mode === BUILDER_WORM_TRAP_WALL) return Wall;
  if (mode === BUILDER_SAND_GRID) return Sand;
  if (mode === BUILDER_WATER_GRID || mode === BUILDER_WATER_LINE) return Water;
  return MovableWall;
};

export const Builder = defineElement({
  name: "BUILDER",
  symbol: "BLD",
  color: 0x121112,
  classes: ["BUILDER"],
  state: {
    buildMode: 0,
    currentStep: 0,
    totalSteps: 8,
    transitionAge: 10,
    didSpread: 0,
  },
  behavior: (self, ew, runtime) => {
    const mode = Math.floor(self.read("buildMode") ?? 0);
    const currentStep = self.read("currentStep") ?? 0;
    const totalSteps = self.read("totalSteps") ?? 0;
    const transitionAge = self.read("transitionAge") ?? 10;
    const buildPath = mode === BUILDER_WORM_TRAP_WALL ? [4] : mode === BUILDER_WATER_LINE ? [1, 4] : EW.DIAGONAL4WAY;
    const empties = ew.filter(buildPath, "EMPTY");

    if (self.read("didSpread") !== 1 && empties.length) {
      if (totalSteps <= 0 || currentStep < totalSteps) {
        ew.mutateMany(empties, runtime.registry.definitionForType(self.type) ?? Builder, {
          buildMode: mode,
          currentStep: currentStep + 1,
          totalSteps,
          transitionAge,
        });
      }
    }

    self.write("didSpread", 1);
    if (self.age > transitionAge) ew.mutate(0, builtElement(mode));
  },
});
