import { defineElement } from "../../core/definition";
import { EW } from "../../core/offsets";
import { decay } from "./decay";
import { direct, HEADING_N } from "./wayfinding";

export const Director = defineElement({
  name: "DIRECTOR",
  symbol: "DTR",
  color: 0x670239,
  classes: ["DIRECTOR"],
  state: {
    pointing: HEADING_N,
    lifeSpan: 0,
  },
  behavior: (self, ew) => {
    const pointing = self.read("pointing") ?? HEADING_N;
    for (const index of ew.filter(EW.ALLADJACENT, "DIRECTABLE")) {
      direct(ew, index, pointing);
    }

    const lifeSpan = self.read("lifeSpan") ?? 0;
    if (lifeSpan > 0) decay(self, ew, lifeSpan, 2);
  },
});
