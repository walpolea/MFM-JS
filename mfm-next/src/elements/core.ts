import { defineElement, u32 } from "../core/definition";
import { swap, swapRandom } from "../capabilities/swap";
import { chance, ifSelf, ifTarget, moveTarget, selectRandom, swapTarget, targetAny } from "../compiler/program";
import { EW } from "../core/offsets";
import { swapCells } from "../core/grid";

export const Empty = defineElement({
  name: "EMPTY",
  symbol: "EMT",
  color: 0x2a2a2a,
  dormant: true,
});

export const Res = defineElement({
  name: "RES",
  color: 0x0e5100,
  behavior: (_self, ew) => {
    swap.patrol(ew);
  },
});

export const Sand = defineElement({
  name: "SAND",
  symbol: "SND",
  color: 0xffdd00,
  classes: ["SAND", "MOVABLE"],
  behavior: (self, ew) => {
    if (swap.down(ew) || swap.side(ew)) return;
    if (self.is("FLOATS")) {
      swap.float(ew, 1.25);
    } else {
      swap.sink(ew);
    }
  },
});

export const SandProgram = defineElement({
  name: "SAND_PROGRAM",
  symbol: "SND",
  color: 0xffdd00,
  classes: ["SAND", "MOVABLE"],
  program: [
    targetAny(EW.S).is("EMPTY").swap(),
    targetAny(EW.S_DIAGONALS).is("EMPTY").swap(),
    ifSelf(
      "FLOATS",
      [targetAny(EW.N_TRIAD).is("WATER").chance(1.25).swap()],
      [targetAny(EW.S_TRIAD).is("WATER").swap()]
    ),
  ],
});

const SAND_KERNEL_FLOAT_INDEXES = [2, 5, 7];
const SAND_KERNEL_SINK_INDEXES = [3, 6, 8];

export const SandKernel = defineElement({
  name: "SAND_KERNEL",
  symbol: "SND",
  color: 0xffdd00,
  classes: ["SAND", "MOVABLE"],
  kernel: (runtime, cell) => {
    const grid = runtime.grid;
    const arrays = grid.arrays;
    const south = cell + grid.windowCellOffsets[3];
    if (arrays.valid[south] && arrays.types[south] === 0) {
      swapCells(grid, runtime.registry.elements, cell, south);
      return;
    }

    const firstIsSw = runtime.random.nextFloat() < 0.5;
    const first = cell + grid.windowCellOffsets[firstIsSw ? 6 : 8];
    const second = cell + grid.windowCellOffsets[firstIsSw ? 8 : 6];
    if (arrays.valid[first] && arrays.types[first] === 0) {
      swapCells(grid, runtime.registry.elements, cell, first);
      return;
    }
    if (arrays.valid[second] && arrays.types[second] === 0) {
      swapCells(grid, runtime.registry.elements, cell, second);
      return;
    }

    const waterBit = runtime.registry.bitForClassification("WATER");
    const floats = (arrays.classBits[cell] & runtime.registry.bitForClassification("FLOATS")) !== 0;
    const indexes = floats ? SAND_KERNEL_FLOAT_INDEXES : SAND_KERNEL_SINK_INDEXES;
    if (floats && !runtime.random.oneIn(1.25)) return;

    let candidateCount = 0;
    let chosen = -1;
    for (const index of indexes) {
      const target = cell + grid.windowCellOffsets[index];
      if (!arrays.valid[target] || (arrays.classBits[target] & waterBit) === 0) continue;
      candidateCount++;
      if (runtime.random.nextFloat() < 1 / candidateCount) chosen = target;
    }
    if (chosen >= 0) swapCells(grid, runtime.registry.elements, cell, chosen);
  },
});

export const Water = defineElement({
  name: "WATER",
  color: 0x0011ee,
  classes: ["WATER"],
  behavior: (self, ew) => {
    if (swap.down(ew) || swap.slip(ew)) return;
    if (self.is("BUBBLY")) {
      swapRandom(ew, EW.N_QUADRANT, "EMPTY");
    }
  },
});

export const WaterProgram = defineElement({
  name: "WATER_PROGRAM",
  symbol: "WTR",
  color: 0x0011ee,
  classes: ["WATER"],
  program: [
    targetAny(EW.S).is("EMPTY").swap(),
    targetAny(EW.EQUATOR).is("EMPTY").swap(),
    ifSelf("BUBBLY", [targetAny(EW.N_QUADRANT).is("EMPTY").swap()]),
  ],
});

export const DReg = defineElement({
  name: "DREG",
  color: 0xff2020,
  state: {
    pDREG_CREATE: u32(1000),
    pRES_CREATE: u32(200),
    pDREG_DESTROY: u32(10),
    pANY_DESTROY: u32(100),
  },
  behavior: (self, ew) => {
    const neighbor = ew.firstRandom(EW.ADJACENT4WAY);
    if (neighbor < 0) return;

    if (ew.is(neighbor, "EMPTY")) {
      if (ew.random.oneIn(self.read("pDREG_CREATE") ?? 1000)) {
        ew.move(neighbor, DReg);
      } else if (ew.random.oneIn(self.read("pRES_CREATE") ?? 200)) {
        ew.move(neighbor, Res);
      } else {
        ew.swap(neighbor);
      }
    } else if ((ew.is(neighbor, "DREG") && ew.random.oneIn(self.read("pDREG_DESTROY") ?? 10)) || ew.random.oneIn(self.read("pANY_DESTROY") ?? 100)) {
      ew.move(neighbor);
    }
  },
});

export const DRegProgram = defineElement({
  name: "DREG_PROGRAM",
  color: 0xff2020,
  classes: ["DREG", "MFM"],
  state: {
    pDREG_CREATE: u32(1000),
    pRES_CREATE: u32(200),
    pDREG_DESTROY: u32(10),
    pANY_DESTROY: u32(100),
  },
  program: [
    selectRandom(EW.ADJACENT4WAY, [
      ifTarget(
        "EMPTY",
        [
          chance({ selfState: "pDREG_CREATE" }, [moveTarget("DREG_PROGRAM")]),
          chance({ selfState: "pRES_CREATE" }, [moveTarget("RES")]),
          swapTarget(),
        ],
        [
          ifTarget("DREG", [chance({ selfState: "pDREG_DESTROY" }, [moveTarget()])]),
          chance({ selfState: "pANY_DESTROY" }, [moveTarget()]),
        ]
      ),
    ]),
  ],
});
