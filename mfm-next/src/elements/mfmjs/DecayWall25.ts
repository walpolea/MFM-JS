import { defineElement } from "../../core/definition";
import { DecayWall } from "./DecayWall";

export const DecayWall25 = defineElement({
  name: "DECAY WALL 25",
  color: 0x0000ee,
  classes: ["WALL", "DECAYABLE"],
  state: { lifeSpan: 25 },
  behavior: DecayWall.behavior,
});
