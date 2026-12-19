import { defineElement } from "../../core/definition";
import { ifSelf, targetAny } from "../../compiler/program";
import { EW } from "../../core/offsets";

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
