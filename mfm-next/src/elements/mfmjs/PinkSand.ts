import { defineElement } from "../../core/definition";
import { legacySandBehavior } from "./granular";

export const PinkSand = defineElement({
  name: "PINK SAND",
  color: 0xfa86c4,
  classes: ["BUBBLY", "SAND", "FLOATS", "MOVABLE"],
  behavior: legacySandBehavior,
});
