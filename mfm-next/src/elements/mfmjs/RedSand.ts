import { defineElement } from "../../core/definition";
import { legacySandBehavior } from "./granular";

export const RedSand = defineElement({
  name: "RED SAND",
  color: 0xff0000,
  classes: ["SAND", "BUBBLY", "MOVABLE"],
  behavior: legacySandBehavior,
});
