import { defineElement } from "../../core/definition";
import { LivingWall } from "./LivingWall";

export const MovableLivingWall = defineElement({
  name: "MOVABLE LIVING WALL",
  color: 0x2255aa,
  classes: ["MOVABLE", "LIVING WALL"],
  state: {
    regenMask: 0,
  },
  behavior: LivingWall.behavior,
});
