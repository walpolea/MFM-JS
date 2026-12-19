import { defineElement } from "../../core/definition";
import { EW } from "../../core/offsets";
import { decay } from "./decay";
import { DecayWall } from "./DecayWall";
import { SwampWorker } from "./SwampWorker";

export const Swamp = defineElement({
  name: "SWAMP",
  color: 0x3d5b31,
  classes: ["ENV", "OFSWAMP", "DECAYABLE"],
  state: {
    lifeSpan: 90,
    made: 0,
  },
  behavior: (self, ew) => {
    const swamplings = ew.filter(EW.ADJACENT8WAY, "SWAMPLING");
    const ofswamps = ew.filter(EW.ADJACENT8WAY, "OFSWAMP");
    const swamps = ew.filter(EW.ALLADJACENT, "SWAMP");

    if ((self.read("made") ?? 0) === 0 && swamps.length === EW.ALLADJACENT.length) {
      ew.mutate(0, SwampWorker);
      return;
    }

    if (swamplings.length > 0) {
      self.age = 0;
      if (ew.random.oneIn(6)) {
        const empty = ew.firstRandom(EW.ADJACENT4WAY, "EMPTY");
        if (empty >= 0) ew.mutate(empty, Swamp);
      }
      return;
    }

    if (ofswamps.length < 7) {
      if (decay(self, ew, self.read("lifeSpan") ?? 90)) {
        ew.mutate(0, DecayWall, { lifeSpan: 45 });
      }
    } else {
      self.age = 0;
    }
  },
});
