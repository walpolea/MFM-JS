import { defineElement } from "../../core/definition";
import { decay } from "./decay";
import { HEADING_N } from "./wayfinding";

export const LoopDirector = defineElement({
  name: "LOOP DIRECTOR",
  symbol: "DTR",
  color: 0x670239,
  classes: ["LOOP DIRECTOR", "DECAYABLE"],
  state: {
    pointing: HEADING_N,
    lifeSpan: 100,
  },
  behavior: (self, ew) => {
    decay(self, ew, self.read("lifeSpan") ?? 100, 2);
  },
});
