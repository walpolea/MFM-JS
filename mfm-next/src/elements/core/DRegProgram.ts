import { defineElement, u32 } from "../../core/definition";
import { chance, ifTarget, moveTarget, selectRandom, swapTarget } from "../../compiler/program";
import { EW } from "../../core/offsets";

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
