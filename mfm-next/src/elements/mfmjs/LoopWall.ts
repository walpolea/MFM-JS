import { defineElement } from "../../core/definition";
import { decay } from "./decay";

export const LoopWall = defineElement({
  name: "LOOP WALL",
  color: 0x661199,
  classes: ["DECAYABLE", "MOVABLE"],
  state: {
    lifeSpan: 150,
  },
  behavior: (self, ew) => {
    decay(self, ew, self.read("lifeSpan") ?? 150, 2);
  },
});
