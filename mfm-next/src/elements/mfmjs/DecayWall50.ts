import { defineElement } from "../../core/definition";
import { DecayWall } from "./DecayWall";

export const DecayWall50 = defineElement({
  name: "DECAY WALL 50",
  color: 0x0000ee,
  classes: ["WALL", "DECAYABLE"],
  state: { lifeSpan: 50 },
  behavior: DecayWall.behavior,
});
