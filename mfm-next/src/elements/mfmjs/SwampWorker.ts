import { defineElement } from "../../core/definition";
import { EW } from "../../core/offsets";
import {
  PRIMARY_HEADINGS,
  randomHeading,
  slightRight,
  swapDirectionally,
  veerRight,
} from "./wayfinding";
import { Swamp } from "./Swamp";

export const SwampWorker = defineElement({
  name: "SWAMP WORKER",
  symbol: "SWK",
  color: 0x03460f,
  classes: ["OFSWAMP", "DIRECTIONAL", "SWAMPLING"],
  state: {
    heading: -1,
  },
  behavior: (self, ew) => {
    const swampWorkers = ew.filter(EW.ADJACENT8WAY, SwampWorker);
    const ofswamps = ew.filter(EW.ALLADJACENT, "OFSWAMP");

    if (ofswamps.length < EW.ALLADJACENT.length * 0.4 || swampWorkers.length) {
      ew.mutate(0, Swamp);
      return;
    }

    let heading = self.read("heading") ?? -1;
    if (heading < 0) {
      self.write("heading", randomHeading(ew.random, PRIMARY_HEADINGS));
      return;
    }

    const swappedTo = swapDirectionally(ew, self, Swamp);
    heading = swappedTo >= 0 ? veerRight(heading) : slightRight(heading);
    if (swappedTo >= 0) ew.write(swappedTo, "heading", heading);
    else self.write("heading", heading);
  },
});
