import { defineElement } from "../../core/definition";
import { EW } from "../../core/offsets";
import { makeAttractor, makeAvoider } from "./repel";

const attractMeshNet = makeAttractor("MESHNET", EW.ALLADJACENT);
const avoidMeshNet = makeAvoider(
  "MESHNET",
  [...EW.LAYER1, ...EW.LAYER2, ...EW.LAYER3],
  [...EW.LAYER4, ...EW.LAYER4, ...EW.LAYER4]
);
const NEAR_MESHNETS = Object.freeze([...EW.LAYER1, ...EW.ADJACENT8WAY]);

export const MeshNet = defineElement({
  name: "MESHNET",
  symbol: "MNT",
  color: 0xee2211,
  state: {
    homeostasis: 5,
    inactivityCounter: 0,
    hasData: 0,
    hadData: 0,
  },
  behavior: (self, ew) => {
    if ((self.read("hasData") ?? 0) === 1 || (self.read("hadData") ?? 0) === 1) {
      self.write("inactivityCounter", 0);
    } else {
      self.write("inactivityCounter", (self.read("inactivityCounter") ?? 0) + 1);
    }

    const nextToMeshNets = ew.filter(NEAR_MESHNETS, "MESHNET");
    const neighborMeshNets = ew.filter(EW.ALLADJACENT, "MESHNET");

    if (neighborMeshNets.length > 1) {
      self.color = 0x00ff00;
    } else {
      self.color = 0xee2211;
      if (!attractMeshNet(ew, self)) {
        const randomSite = ew.firstRandom(EW.ALLADJACENT);
        if (randomSite >= 0) ew.swap(randomSite);
      }
      return;
    }

    if (neighborMeshNets.length === 0) {
      if (!attractMeshNet(ew, self)) {
        const randomSite = ew.firstRandom(EW.ALLADJACENT);
        if (randomSite >= 0) ew.swap(randomSite);
      }
      return;
    }

    if (nextToMeshNets.length > 0) {
      avoidMeshNet(ew, self);
      return;
    }

    const neighborData = ew.filter(EW.ADJACENT8WAY, "RES");
    if (neighborData.length > 0) {
      ew.destroy(neighborData[0]);
      self.write("hasData", 1);
      self.write("hadData", 1);
      return;
    }

    if ((self.read("hasData") ?? 0) === 1) {
      self.color = 0xffbb33;
      if (neighborMeshNets.length > 0) {
        const randomMesh = neighborMeshNets[ew.random.below(neighborMeshNets.length)];
        if ((ew.read(randomMesh, "hasData") ?? 0) === 0) {
          self.write("hasData", 0);
          self.write("hadData", 1);
          ew.write(randomMesh, "hasData", 1);
        }
      }
      return;
    }

    if ((self.read("hadData") ?? 0) === 1) self.color = 0x000000;

    if ((self.read("inactivityCounter") ?? 0) > 1000) {
      self.write("inactivityCounter", 0);
      const randomSite = ew.firstRandom(EW.ALLADJACENT);
      if (randomSite >= 0) ew.swap(randomSite);
    }
  },
});
