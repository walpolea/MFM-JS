import { defineElement } from "../../core/definition";
import { Goop } from "./Goop";

export const WallGoop = defineElement({
  name: "WALL GOOP",
  color: 0xe692ff,
  classes: ["GOOP"],
  state: {
    stickyMode: 1,
    aloneCount: 0,
  },
  behavior: Goop.behavior,
});
