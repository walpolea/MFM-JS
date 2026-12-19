import { defineElement } from "../../core/definition";
import { decay } from "./decay";

export const DecayWall = defineElement({
  name: "DECAY WALL",
  color: 0x0000ee,
  classes: ["WALL", "DECAYABLE"],
  state: {
    lifeSpan: 100,
  },
  behavior: (self, ew) => {
    decay(self, ew, self.read("lifeSpan") ?? 100, 2);
  },
});
