import { defineElement } from "../../core/definition";
import { decay } from "./decay";
import { HEADING_N } from "./wayfinding";

export const WonkyDirector = defineElement({
  name: "WONKY DIRECTOR",
  symbol: "DTR",
  color: 0x670239,
  classes: ["DECAY WALL", "DECAYABLE"],
  state: {
    pointing: HEADING_N,
    lifeSpan: 50,
  },
  behavior: (self, ew) => {
    decay(self, ew, self.read("lifeSpan") ?? 50, 2);
  },
});
