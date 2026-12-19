import { defineElement } from "../../core/definition";
import { EW } from "../../core/offsets";
import { INDEX_HEADINGS, turnLeft } from "./wayfinding";
import { Director } from "./Director";
import { Wall } from "./Wall";

const INNER_LAYERS = Object.freeze([...EW.LAYER1, ...EW.LAYER2, ...EW.LAYER3]);

export const DirectorWall = defineElement({
  name: "DIRECTOR WALL",
  symbol: "DRWL",
  color: 0xbe146f,
  behavior: (self, ew) => {
    const wallSites = ew.filter(INNER_LAYERS, ["EMPTY", Director]);
    if (wallSites.length) ew.mutateMany(wallSites, Wall);

    for (const index of ew.filter(EW.LAYER4, "EMPTY")) {
      const pointing = INDEX_HEADINGS[index];
      if (pointing >= 0) ew.mutate(index, Director, { pointing: turnLeft(pointing) });
    }

    if (ew.random.oneIn(1000)) {
      const director = ew.firstRandom(EW.LAYER4, "DIRECTOR");
      if (director >= 0) ew.destroy(director);
    }
  },
});
