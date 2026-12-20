import { defineElement } from "../../core/definition";
import { legacySandBehavior } from "./granular";

export const BlueSand = defineElement({
  name: "BLUE SAND",
  color: 0x1982c4,
  classes: ["SAND", "MOVABLE"],
  behavior: legacySandBehavior,
});
