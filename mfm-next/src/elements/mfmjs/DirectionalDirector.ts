import { defineElement } from "../../core/definition";
import { EW } from "../../core/offsets";
import {
  direct,
  moveDirectionally,
  randomHeading,
  reverseHeading,
  slightRandomHeading,
} from "./wayfinding";

export const DirectionalDirector = defineElement({
  name: "DIRDIR",
  symbol: "DDIR",
  color: 0xaaaaaa,
  classes: ["DIRECTOR"],
  state: {
    heading: -1,
    pointing: -1,
    once: 0,
  },
  behavior: (self, ew) => {
    let heading = self.read("heading") ?? -1;
    if (heading < 0) {
      self.write("heading", randomHeading(ew.random));
      return;
    }

    const directable = ew.firstRandom(EW.ALLADJACENT, "DIRECTABLE");
    if (directable >= 0) {
      const configured = self.read("pointing") ?? -1;
      const directed = direct(ew, directable, configured >= 0 ? configured : reverseHeading(heading));
      if ((self.read("once") ?? 0) === 1 && directed) {
        ew.destroy(0);
        return;
      }
    }

    const movedTo = moveDirectionally(self, ew, "EMPTY");
    if (movedTo < 0) {
      self.write("heading", slightRandomHeading(heading, ew.random));
    }
  },
});
