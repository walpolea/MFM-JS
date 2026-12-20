import { defineElement } from "../../core/definition";
import type { EventWindowView } from "../../core/runtime";
import { LoopDirector } from "./LoopDirector";
import { LoopWall } from "./LoopWall";
import { WonkyDirector } from "./WonkyDirector";
import { makeRepeller } from "./repel";
import {
  directionalMoveIndex,
  headingAfterMove,
  leftIndexes,
  moveDirectionally,
  PRIMARY_HEADINGS,
  randomHeading,
  slightRight,
  turnLeft,
  turnRight,
  veerLeft,
  veerRight,
} from "./wayfinding";

const repelDirectional = makeRepeller(
  "DIRECTIONAL",
  [1, 2, 3, 4, 5, 6, 7, 8],
  [9, 10, 11, 12, 25, 26, 27, 28]
);

function makeBigTail(self: { read(field: string): number | undefined }, ew: EventWindowView): void {
  const heading = self.read("heading") ?? 0;
  const tailSites = [
    ...leftIndexes(heading, true),
    directionalMoveIndex(veerLeft(heading), ew.random),
    directionalMoveIndex(veerRight(heading), ew.random),
    directionalMoveIndex(turnRight(heading), ew.random),
    directionalMoveIndex(turnLeft(heading), ew.random),
  ];
  for (const index of tailSites) {
    if (ew.is(index, "EMPTY")) ew.mutate(index, LoopWall, { lifeSpan: 150 });
  }
}

export const Looper = defineElement({
  name: "LOOPER",
  symbol: "LPR",
  color: 0xff146f,
  classes: ["DIRECTIONAL", "DIRECTABLE", "LOOPER"],
  state: {
    heading: -1,
    moves: 0,
    wonky: 0,
  },
  behavior: (self, ew) => {
    repelDirectional(self, ew);

    let heading = self.read("heading") ?? -1;
    if (heading < 0) {
      const headings = (self.read("wonky") ?? 0) === 1 ? undefined : PRIMARY_HEADINGS;
      self.write("heading", randomHeading(ew.random, headings));
      self.write("moves", 0);
      return;
    }

    if ((self.read("wonky") ?? 0) === 1) {
      const age = self.age;
      const movedTo = moveDirectionally(
        self,
        ew,
        ["DECAY WALL", "EMPTY"],
        WonkyDirector,
        { pointing: turnRight(heading), lifeSpan: 50 }
      );
      if (age % 5 === 0) heading = slightRight(heading);
      if (movedTo >= 0) ew.write(movedTo, "heading", heading);
      else self.write("heading", heading);
      return;
    }

    makeBigTail(self, ew);
    const moves = self.read("moves") ?? 0;
    const leavesDirector = moves % 2 !== 0;
    const movedTo = moveDirectionally(
      self,
      ew,
      [LoopWall, LoopDirector, "EMPTY"],
      leavesDirector ? LoopDirector : undefined,
      leavesDirector ? { pointing: turnRight(heading), lifeSpan: 100 } : undefined
    );

    let nextMoves = moves + 1;
    if (nextMoves % 8 === 0) heading = veerRight(heading);
    if (movedTo >= 0) {
      ew.write(movedTo, "moves", nextMoves);
      ew.write(movedTo, "heading", heading);
    } else {
      self.write("moves", nextMoves);
      self.write("heading", heading);
    }
  },
});
