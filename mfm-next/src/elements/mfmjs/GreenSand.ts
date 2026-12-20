import { defineElement } from "../../core/definition";
import { legacySandBehavior } from "./granular";

export const GreenSand = defineElement({
  name: "GREEN SAND",
  color: 0x8ac926,
  classes: ["SAND", "MOVABLE"],
  behavior: legacySandBehavior,
});
