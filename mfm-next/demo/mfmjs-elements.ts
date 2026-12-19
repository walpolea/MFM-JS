import { AntiForkBomb, Empty, ForkBomb, Res, SwapWorm } from "../src/main";
import type { ElementDefinition, Engine } from "../src/main";

type PaintRect = (element: ElementDefinition, x0: number, y0: number, x1: number, y1: number, density?: number) => void;

export const elements = [Empty, ForkBomb, AntiForkBomb, SwapWorm, Res];

export function setup(engine: Engine, { width, height }: { width: number; height: number; paintRect: PaintRect }): void {
  const centerY = Math.floor(height * 0.5);
  engine.paint(Math.floor(width * 0.18), centerY, ForkBomb);
  engine.paint(Math.floor(width * 0.24), centerY, AntiForkBomb);

  const wormY = [0.24, 0.42, 0.68];
  for (let index = 0; index < wormY.length; index++) {
    engine.paint(Math.floor(width * (0.58 + index * 0.1)), Math.floor(height * wormY[index]), SwapWorm, {
      growCount: 8 + index * 6,
    });
  }

  for (let index = 0; index < 12; index++) {
    engine.paint(Math.floor(width * 0.42) + index, Math.floor(height * 0.82), Res);
  }
}
