import { defineElement } from "../../core/definition";
import { legacySandBehavior } from "./granular";

export const FloatySand = defineElement({
  name: "FLOATY SAND",
  color: 0x000000,
  classes: ["FLOATS", "SAND", "MOVABLE"],
  behavior: legacySandBehavior,
});
