import { defineElement } from "../../core/definition";
import { EW } from "../../core/offsets";
import { randomHeading, slightRight, swapDirectionally } from "./wayfinding";
import { Swamp } from "./Swamp";

export const Swampling = defineElement({
  name: "SWAMPLING",
  color: 0x22cc88,
  classes: ["OFSWAMP", "DIRECTIONAL", "DIRECTABLE", "SWAMPLING"],
  state: {
    heading: -1,
  },
  behavior: (self, ew) => {
    let heading = self.read("heading") ?? -1;
    if (heading < 0) {
      self.write("heading", randomHeading(ew.random));
      const empties = ew.filter(EW.ADJACENT8WAY, "EMPTY");
      if (empties.length) ew.mutateMany(empties, Swamp);
      return;
    }

    const empties = ew.filter(EW.ADJACENT8WAY, "EMPTY");
    if (empties.length > 1) heading = slightRight(heading);

    const swappedTo = swapDirectionally(ew, self, Swamp);
    if (ew.random.oneIn(1.5)) heading = slightRight(heading);
    if (swappedTo >= 0) ew.write(swappedTo, "heading", heading);
    else self.write("heading", heading);
  },
});
