import { defineElement } from "../../core/definition";
import {
  directionIndex,
  frontIndexes,
  swapDirectionally,
  turnLeft,
  turnRight,
  veerLeft,
  veerRight,
} from "./wayfinding";

const PHASE_BUILD = 0;
const PHASE_WAIT_TO_SWAP = 1;
const PHASE_SWAP = 2;
const PHASE_DIE = 3;

export const SwapLine = defineElement({
  name: "SWAPLINE",
  symbol: "SWL",
  color: 0x99aa22,
  classes: ["SWAPLINE"],
  state: {
    heading: 0,
    phase: PHASE_BUILD,
  },
  behavior: (self, ew) => {
    const heading = self.read("heading") ?? 0;
    const left = directionIndex(turnLeft(heading));
    const right = directionIndex(turnRight(heading));
    const fronts = frontIndexes(heading);

    if (ew.is(fronts[0], "SWAPLINE")) {
      ew.destroy(0);
      return;
    }

    const phase = self.read("phase") ?? PHASE_BUILD;
    if (phase === PHASE_BUILD) {
      const leftFront = frontIndexes(veerLeft(heading));
      const rightFront = frontIndexes(veerRight(heading));
      if (ew.any([...leftFront, ...rightFront], "SWAPLINE")) return;

      if (ew.is(left, "EMPTY")) {
        ew.mutate(left, SwapLine, { heading, phase: PHASE_BUILD });
      } else {
        self.color = 0xcccc00;
      }

      if (ew.is(right, "EMPTY")) {
        ew.mutate(right, SwapLine, { heading, phase: PHASE_BUILD });
        self.color = 0xffff00;
      }

      if (!ew.any([left, right], "EMPTY")) {
        self.write("phase", PHASE_WAIT_TO_SWAP);
        return;
      }

      ew.destroy(0);
      return;
    }

    if (phase === PHASE_WAIT_TO_SWAP) {
      self.color = 0x666666;
      if (ew.read(left, "phase") !== PHASE_BUILD && ew.read(right, "phase") !== PHASE_BUILD) {
        self.write("phase", PHASE_SWAP);
      }
      return;
    }

    if (phase === PHASE_SWAP) {
      self.color = 0xff6600;
      const leftBack = frontIndexes(turnLeft(veerLeft(heading))).slice(0, 2);
      const rightBack = frontIndexes(turnRight(veerRight(heading))).slice(0, 2);
      const shouldSwap = !ew.any([...fronts, ...leftBack, ...rightBack], "SWAPLINE");
      if (shouldSwap) swapDirectionally(ew, self, "ANY");
      if (!ew.exists(fronts[0])) self.write("phase", PHASE_DIE);
      return;
    }

    if (phase === PHASE_DIE) ew.destroy(0);
  },
});
