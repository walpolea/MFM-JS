import { defineElement } from "../../core/definition";
import { EW } from "../../core/offsets";
import { makeAttractor, makeAvoider } from "./repel";

const OUTER_SITES = Object.freeze(Array.from({ length: 32 }, (_, index) => index + 9));
const INNER_SITES = Object.freeze(Array.from({ length: 8 }, (_, index) => index + 1));
const MID_SITES = Object.freeze(Array.from({ length: 16 }, (_, index) => index + 9));

const stickyQuery = (mode: number): string | readonly string[] => {
  if (mode === 1) return "WALL";
  if (mode === 2) return ["DIRECTIONAL", "TAIL"];
  if (mode === 3) return "HC3-END";
  return "GOOP";
};

const attractors = [0, 1, 2, 3].map((mode) => makeAttractor(stickyQuery(mode), OUTER_SITES));
const avoiders = [0, 1, 2, 3].map((mode) => makeAvoider(stickyQuery(mode), INNER_SITES, MID_SITES));
const attractGoop = makeAttractor("GOOP", [...EW.LAYER2, ...EW.LAYER3, ...EW.LAYER4]);

export const Goop = defineElement({
  name: "GOOP",
  symbol: "GOP",
  color: 0x5492a2,
  classes: ["GOOP"],
  state: {
    stickyMode: 0,
    aloneCount: 0,
  },
  behavior: (self, ew) => {
    const mode = Math.max(0, Math.min(3, Math.floor(self.read("stickyMode") ?? 0)));
    if (!attractors[mode](self, ew) && !avoiders[mode](self, ew)) {
      attractGoop(self, ew);
    }
  },
});
