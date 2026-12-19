import { defineElement } from "../../core/definition";
import { DecayWall } from "./DecayWall";

export const DecayWall10 = defineElement({
  name: "DECAY WALL 10",
  color: 0x0000ee,
  classes: ["WALL", "DECAYABLE"],
  state: { lifeSpan: 10 },
  behavior: DecayWall.behavior,
});
