import { defineElement } from "../../core/definition";
import { decay } from "./decay";
import { moveDirectionally, randomHeading } from "./wayfinding";

export const Signal = defineElement({
  name: "SIGNAL",
  color: 0x46215c,
  classes: ["DIRECTIONAL", "DECAYABLE", "MOVABLE"],
  state: {
    heading: -1,
    lifeSpan: 50,
  },
  behavior: (self, ew) => {
    decay(self, ew, self.read("lifeSpan") ?? 50, 2);
    if ((self.read("heading") ?? -1) < 0) {
      self.write("heading", randomHeading(ew.random));
    }
    moveDirectionally(ew, self, "EMPTY");
  },
});
