import { defineElement } from "../../core/definition";
import { Looper } from "./Looper";

export const WonkyLooper = defineElement({
  name: "WONKY LOOPER",
  symbol: "LPR",
  color: 0xff146f,
  classes: ["DIRECTIONAL", "DIRECTABLE", "WONKY", "LOOPER"],
  state: {
    heading: -1,
    moves: 0,
    wonky: 1,
  },
  behavior: Looper.behavior,
});
