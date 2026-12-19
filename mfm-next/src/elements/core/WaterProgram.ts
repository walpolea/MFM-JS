import { defineElement } from "../../core/definition";
import { ifSelf, targetAny } from "../../compiler/program";
import { EW } from "../../core/offsets";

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
