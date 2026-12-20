import { defineElement } from "../../core/definition";
import { legacySandBehavior } from "./granular";

export const PurpleSand = defineElement({
  name: "PURPLE SAND",
  color: 0x6a4c93,
  classes: ["SAND", "MOVABLE"],
  behavior: legacySandBehavior,
});
