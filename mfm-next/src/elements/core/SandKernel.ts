import { defineElement } from "../../core/definition";
import { swapCells } from "../../core/grid";

const SAND_KERNEL_FLOAT_INDEXES = [2, 5, 7];
const SAND_KERNEL_SINK_INDEXES = [3, 6, 8];

export const SandKernel = defineElement({
  name: "SAND_KERNEL",
  symbol: "SND",
  color: 0xffdd00,
  classes: ["SAND", "MOVABLE"],
  accessRadius: 1,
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
    const waterType = runtime.registry.typeIdForName("WATER") ?? -1;
    const floats = (arrays.classBits[cell] & runtime.registry.bitForClassification("FLOATS")) !== 0;
    const indexes = floats ? SAND_KERNEL_FLOAT_INDEXES : SAND_KERNEL_SINK_INDEXES;
    if (floats && !runtime.random.oneIn(1.25)) return;

    let candidateCount = 0;
    let chosen = -1;
    for (const index of indexes) {
      const target = cell + grid.windowCellOffsets[index];
      if (!arrays.valid[target] || (arrays.types[target] !== waterType && (arrays.classBits[target] & waterBit) === 0)) continue;
      candidateCount++;
      if (runtime.random.nextFloat() < 1 / candidateCount) chosen = target;
    }
    if (chosen >= 0) swapCells(grid, runtime.registry.elements, cell, chosen);
  },
});
