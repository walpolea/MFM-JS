import { defineElement } from "../../core/definition";
import { EW } from "../../core/offsets";
import { DecayWall } from "./DecayWall";
import { Swamp } from "./Swamp";
import {
  behindIndexes,
  directionalMoveIndex,
  frontIndexes,
  headingAfterMove,
  moveDirectionally,
  randomHeading,
  reverseHeading,
  slightRandomHeading,
  swapDirectionally,
  turnLeft,
  turnRight,
} from "./wayfinding";

export const WANDERER_MODE_WANDERER = 0;
export const WANDERER_MODE_FLY = 1;
export const WANDERER_MODE_MOSQUITO = 2;
export const WANDERER_MODE_BIRD = 3;
export const WANDERER_MODE_FLOCKER = 4;
export const WANDERER_MODE_SWAMP_DATA = 5;

const HEADING_COLORS = [
  0x97a431, 0x6cad31, 0x32b166, 0x34af8e,
  0x36ada4, 0x37abb8, 0x39a7d0, 0x5a9ef4,
  0xa48cf4, 0xd673f4, 0xf561dd, 0xf66ab5,
  0xf77189, 0xf77732, 0xce9032, 0xb39b32,
];

const OUTER_REPULSION_SITES = [9, 10, 11, 12, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36];

function repelMovableAhead(self: { read(field: string): number | undefined }, ew: Parameters<typeof moveDirectionally>[0]): void {
  const heading = self.read("heading") ?? -1;
  if (heading < 0) return;
  const front = frontIndexes(heading)[0];
  if (!ew.is(front, "MOVABLE")) return;
  const escapes = ew.filter(OUTER_REPULSION_SITES, "EMPTY");
  if (!escapes.length) return;
  ew.move(escapes[ew.random.below(escapes.length)], undefined, front);
}

function makeTail(self: { read(field: string): number | undefined }, ew: Parameters<typeof moveDirectionally>[0], lifeSpan: number): void {
  const heading = self.read("heading") ?? 0;
  for (const headingOffset of [turnRight(heading), turnLeft(heading)]) {
    const site = directionalMoveIndex(headingOffset, ew.random);
    if (ew.is(site, "EMPTY")) ew.mutate(site, DecayWall, { lifeSpan });
  }
}

function initializeHeading(self: { write(field: string, value: number): void }, ew: Parameters<typeof moveDirectionally>[0]): void {
  self.write("heading", randomHeading(ew.random));
}

export const Wanderer = defineElement({
  name: "WANDERER",
  color: 0xbe146f,
  classes: ["DIRECTIONAL", "DIRECTABLE"],
  state: {
    heading: -1,
    mode: WANDERER_MODE_WANDERER,
    senseCount: 0,
  },
  behavior: (self, ew) => {
    repelMovableAhead(self, ew);

    let heading = self.read("heading") ?? -1;
    if (heading < 0) {
      initializeHeading(self, ew);
      return;
    }

    const mode = self.read("mode") ?? WANDERER_MODE_WANDERER;

    if (mode === WANDERER_MODE_FLY) {
      makeTail(self, ew, 10);
      const movedTo = moveDirectionally(ew, self, "EMPTY", DecayWall, { lifeSpan: 10 });
      if (ew.random.oneIn(2)) heading = slightRandomHeading(heading, ew.random);
      headingAfterMove(self, ew, movedTo, heading);
      return;
    }

    if (mode === WANDERER_MODE_MOSQUITO) {
      const movedTo = moveDirectionally(ew, self, "EMPTY", DecayWall, { lifeSpan: 10 });
      headingAfterMove(self, ew, movedTo, slightRandomHeading(heading, ew.random));
      return;
    }

    if (mode === WANDERER_MODE_BIRD) {
      const neighborBird = ew.filter(EW.ALLADJACENT, "BIRD").find((index) => ew.read(index, "mode") === WANDERER_MODE_BIRD);
      if (neighborBird !== undefined) heading = ew.read(neighborBird, "heading") ?? heading;
      makeTail(self, ew, 2);
      const movedTo = moveDirectionally(ew, self, "EMPTY");
      if (movedTo < 0) heading = reverseHeading(heading);
      else if (ew.random.oneIn(4)) heading = slightRandomHeading(heading, ew.random);
      headingAfterMove(self, ew, movedTo, heading);
      return;
    }

    if (mode === WANDERER_MODE_FLOCKER) {
      if (!ew.exists(frontIndexes(heading)[0])) {
        self.write("heading", slightRandomHeading(reverseHeading(heading), ew.random));
        return;
      }

      const frontWanderer = ew.filter(frontIndexes(heading, true), "FLOCKER").find((index) => ew.read(index, "mode") === WANDERER_MODE_FLOCKER);
      if (frontWanderer !== undefined) heading = ew.read(frontWanderer, "heading") ?? heading;
      else if (ew.random.oneIn(100)) heading = slightRandomHeading(heading, ew.random);

      for (const index of ew.filter(behindIndexes(heading, true), "FLOCKER")) {
        if (ew.read(index, "mode") === WANDERER_MODE_FLOCKER) ew.write(index, "heading", heading);
      }

      self.color = HEADING_COLORS[((heading % 16) + 16) % 16];
      const movedTo = moveDirectionally(ew, self, "EMPTY");
      if (movedTo < 0) heading = slightRandomHeading(heading, ew.random);
      headingAfterMove(self, ew, movedTo, heading);
      return;
    }

    if (mode === WANDERER_MODE_SWAMP_DATA) {
      self.classifyAs("OFSWAMP");
      if (ew.filter(frontIndexes(heading), "EMPTY").length) heading = reverseHeading(heading);
      if (ew.random.oneIn(10)) {
        const swappedTo = swapDirectionally(ew, self, Swamp);
        heading = slightRandomHeading(heading, ew.random);
        if (swappedTo >= 0) ew.write(swappedTo, "heading", heading);
        else self.write("heading", heading);
      } else {
        self.write("heading", heading);
      }
      return;
    }

    if (ew.count(EW.ADJACENT8WAY, "WALL") > 0) {
      self.write("senseCount", (self.read("senseCount") ?? 0) + 1);
      return;
    }

    if (!ew.exists(frontIndexes(heading)[0])) {
      self.write("heading", slightRandomHeading(reverseHeading(heading), ew.random));
      return;
    }

    const movedTo = moveDirectionally(ew, self, "EMPTY");
    if (movedTo < 0) heading = slightRandomHeading(heading, ew.random);
    headingAfterMove(self, ew, movedTo, heading);
  },
});
