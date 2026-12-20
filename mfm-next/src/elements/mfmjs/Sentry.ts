import { defineElement } from "../../core/definition";
import { EW } from "../../core/offsets";
import { AntiForkBomb } from "./AntiForkBomb";
import { headingAfterMove, moveDirectionally, randomHeading, slightRandomHeading } from "./wayfinding";

export const Sentry = defineElement({
  name: "SENTRY",
  color: 0xa414ff,
  classes: ["DIRECTIONAL", "DIRECTABLE"],
  state: {
    heading: -1,
  },
  behavior: (self, ew) => {
    let heading = self.read("heading") ?? -1;
    if (heading < 0) {
      self.write("heading", randomHeading(ew.random));
    } else {
      const movedTo = moveDirectionally(self, ew, "EMPTY");
      headingAfterMove(self, ew, movedTo, slightRandomHeading(heading, ew.random));
    }

    const forkBomb = ew.firstRandom(EW.ALLADJACENT, "FORKBOMB");
    if (forkBomb >= 0) ew.mutate(forkBomb, AntiForkBomb);
  },
});
