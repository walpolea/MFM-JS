import { defineElement } from "../../core/definition";
import { legacyWaterBehavior } from "./granular";

export const BubblyWater = defineElement({
  name: "BUBBLY WATER",
  color: 0x0011ee,
  classes: ["WATER", "BUBBLY"],
  behavior: legacyWaterBehavior,
});
