import { defineElement } from "../../core/definition";
import { EW } from "../../core/offsets";

const maskBit = (index: number): number => 2 ** (index - 1);
const hasMaskBit = (mask: number, index: number): boolean => Math.floor(mask / maskBit(index)) % 2 === 1;
const maskPopulation = (mask: number): number => {
  let count = 0;
  for (const index of EW.ALLADJACENT) if (hasMaskBit(mask, index)) count++;
  return count;
};

export const LivingWall = defineElement({
  name: "LIVING WALL",
  color: 0x2255aa,
  classes: ["LIVING WALL", "MFM"],
  state: {
    regenMask: 0,
  },
  behavior: (self, ew, runtime) => {
    const mask = self.read("regenMask") ?? 0;
    if (mask > 0) {
      for (const index of EW.ALLADJACENT) {
        if (hasMaskBit(mask, index) && ew.is(index, "EMPTY")) ew.mutate(index, runtime.registry.definitionForType(self.type) ?? LivingWall);
      }
    }

    const neighbors = ew.filter(EW.ALLADJACENT, LivingWall);
    if (neighbors.length > maskPopulation(self.read("regenMask") ?? 0)) {
      let nextMask = 0;
      for (const index of neighbors) nextMask += maskBit(index);
      self.write("regenMask", nextMask);
      self.color = Math.max(0, 0x2255aa - neighbors.length * 6);
    }
  },
});
