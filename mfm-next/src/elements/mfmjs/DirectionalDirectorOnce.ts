import { defineElement } from "../../core/definition";
import { DirectionalDirector } from "./DirectionalDirector";

export const DirectionalDirectorOnce = defineElement({
  name: "DDIR ONCE",
  symbol: "DDIRO",
  color: 0x999999,
  classes: ["DIRECTOR"],
  state: {
    heading: -1,
    pointing: -1,
    once: 1,
  },
  behavior: DirectionalDirector.behavior,
});
