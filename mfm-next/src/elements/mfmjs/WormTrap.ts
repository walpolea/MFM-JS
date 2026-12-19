import { defineElement } from "../../core/definition";
import { decay } from "./decay";
import { WormTrapWall } from "./WormTrapWall";
import { Wall } from "./Wall";
import { HEADING_E } from "./wayfinding";

const STATUS_LOOKING = 0;
const STATUS_HOLDING = 1;
const STATUS_BUILT = 2;
const STATUS_DONE = 3;
const CAPTURE_RING = [2, 3, 10, 11, 15, 16, 13, 14, 21, 25, 26, 29, 30, 37];

export const WormTrap = defineElement({
  name: "WORMTRAP",
  color: 0x8844ee,
  state: {
    status: STATUS_LOOKING,
    lifeSpan: 0,
  },
  behavior: (self, ew) => {
    const status = self.read("status") ?? STATUS_LOOKING;

    if (status === STATUS_LOOKING) {
      const worms = ew.filter([1, 5, 6, 9], "SWAPWORM");
      if (worms.length) {
        const worm = worms[ew.random.below(worms.length)];
        const empties = ew.filter(CAPTURE_RING, "EMPTY");
        ew.mutateMany(empties, Wall);
        ew.write(worm, "status", 2);
        self.write("status", STATUS_HOLDING);
      }
    } else if (status === STATUS_HOLDING) {
      ew.mutate(2, WormTrapWall);
      ew.mutate(3, WormTrapWall);
      self.write("status", STATUS_BUILT);
    } else if (status === STATUS_BUILT) {
      if (ew.is(1, "SWAPWORM")) ew.write(1, "heading", HEADING_E);

      if (ew.is(2, WormTrapWall)) {
        return;
      }
      if (ew.is(2, Wall)) {
        ew.swap(4);
      } else {
        ew.mutateMany([2, 3], Wall);
        self.write("status", STATUS_DONE);
        return;
      }
    }

    const lifeSpan = self.read("lifeSpan") ?? 0;
    if (lifeSpan > 0) decay(self, ew, lifeSpan, 2);
  },
});
