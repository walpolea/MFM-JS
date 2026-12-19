import { defineElement, Empty, EW, neighborCount, Res, sequence, targetAny, writeSelf } from "../src/main";
import type { ElementDefinition, Engine } from "../src/main";

type PaintRect = (element: ElementDefinition, x0: number, y0: number, x1: number, y1: number, density?: number) => void;

export const Fizz = defineElement({
  name: "FIZZ",
  color: 0x20e0ff,
  classes: ["FIZZ", "GAS"],
  program: [targetAny(EW.ADJACENT4WAY).is("EMPTY").swap()],
});

export const Absorber = defineElement({
  name: "ABSORBER",
  color: 0xd040ff,
  classes: ["ABSORBER"],
  program: [targetAny(EW.ADJACENT8WAY).is(Fizz).chance(2).destroy()],
});

export const Emitter = defineElement({
  name: "EMITTER",
  color: 0x40ff88,
  classes: ["EMITTER"],
  program: [targetAny(EW.ADJACENT4WAY).is("EMPTY").chance(40).mutate(Fizz)],
});

export const Condenser = defineElement({
  name: "CONDENSER",
  color: 0xffa020,
  classes: ["CONDENSER"],
  state: { flashes: 0 },
  program: [
    neighborCount(EW.ADJACENT8WAY, Fizz).gte(3, [
      sequence([
        targetAny(EW.ADJACENT8WAY).is(Fizz).mutate(Res),
        writeSelf("flashes", 1, "add"),
      ]),
    ]),
  ],
});

export const elements = [Empty, Fizz, Absorber, Condenser, Emitter, Res];

export function setup(_engine: Engine, context: { width: number; height: number; paintRect: PaintRect }): void {
  const { width, height, paintRect } = context;
  paintRect(Fizz, width * 0.12, height * 0.15, width * 0.88, height * 0.85, 0.16);
  paintRect(Absorber, width * 0.2, height * 0.68, width * 0.34, height * 0.78, 0.45);
  paintRect(Condenser, width * 0.66, height * 0.22, width * 0.78, height * 0.32, 0.45);
  paintRect(Emitter, width * 0.48, height * 0.47, width * 0.52, height * 0.53, 0.5);
}
