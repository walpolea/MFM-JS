import { defineElement } from "../../core/definition";
import { swap } from "../../capabilities/swap";

export const Res = defineElement({
  name: "RES",
  color: 0x0e5100,
  accessRadius: 1,
  behavior: (_self, ew) => {
    swap.patrol(ew);
  },
});
