import {
  AntiForkBomb,
  Bein,
  BigSwapWorm,
  Bird,
  BlueSand,
  BubblyWater,
  Builder,
  DecayWall,
  DecayWall10,
  DecayWall25,
  DecayWall50,
  Director,
  DirectionalDirector,
  DirectionalDirectorOnce,
  DirectorWall,
  DReg,
  Empty,
  Flocker,
  FloatySand,
  Fly,
  ForkBomb,
  Goop,
  GoopGrid,
  GreenSand,
  HardCell3,
  HardCell3x4,
  HardCell3x8,
  HC3Goop,
  LifeGoop,
  LivingWall,
  LoopDirector,
  Looper,
  LoopWall,
  MeshNet,
  Mosquito,
  PinkSand,
  PurpleSand,
  MovableLivingWall,
  MovableWall,
  MovableWallGrid,
  RedSand,
  Res,
  Sand,
  SandGrid,
  Sentry,
  Signal,
  SmolSwapWorm,
  Swamp,
  SwampData,
  Swampling,
  SwampWorker,
  SwapLine,
  SwapWorm,
  Wall,
  WallGoop,
  Wanderer,
  Water,
  WaterGrid,
  WaterLine,
  WonkyDirector,
  WonkyLooper,
  WormTrap,
  WormTrapWall,
} from "../src/main";
import type { ElementDefinition, Engine } from "../src/main";

type PaintRect = (element: ElementDefinition, x0: number, y0: number, x1: number, y1: number, density?: number) => void;

export const elements = [
  Empty,
  Res,
  Sand,
  RedSand,
  PinkSand,
  FloatySand,
  GreenSand,
  BlueSand,
  PurpleSand,
  Water,
  BubblyWater,
  DReg,
  ForkBomb,
  AntiForkBomb,
  SwapWorm,
  SmolSwapWorm,
  BigSwapWorm,
  SwapLine,
  Wall,
  MovableWall,
  DecayWall,
  DecayWall10,
  DecayWall25,
  DecayWall50,
  LivingWall,
  MovableLivingWall,
  Builder,
  MovableWallGrid,
  GoopGrid,
  SandGrid,
  WaterGrid,
  WaterLine,
  Goop,
  WallGoop,
  LifeGoop,
  HC3Goop,
  LoopDirector,
  Looper,
  LoopWall,
  WonkyDirector,
  WonkyLooper,
  Bein,
  Wanderer,
  Fly,
  Mosquito,
  Bird,
  Flocker,
  SwampData,
  Director,
  DirectorWall,
  DirectionalDirector,
  DirectionalDirectorOnce,
  Swamp,
  Swampling,
  SwampWorker,
  Sentry,
  HardCell3,
  HardCell3x8,
  HardCell3x4,
  WormTrap,
  WormTrapWall,
  MeshNet,
  Signal,
];

export function setup(engine: Engine, { width, height, paintRect }: { width: number; height: number; paintRect: PaintRect }): void {
  const x = (fraction: number): number => Math.floor(width * fraction);
  const y = (fraction: number): number => Math.floor(height * fraction);

  paintRect(Sand, x(0.03), y(0.05), x(0.15), y(0.18), 0.25);
  paintRect(Water, x(0.04), y(0.2), x(0.16), y(0.34), 0.22);
  paintRect(RedSand, x(0.18), y(0.04), x(0.2), y(0.07), 0.22);
  paintRect(PinkSand, x(0.205), y(0.04), x(0.225), y(0.07), 0.22);
  paintRect(FloatySand, x(0.23), y(0.04), x(0.25), y(0.07), 0.22);
  paintRect(GreenSand, x(0.255), y(0.04), x(0.27), y(0.07), 0.22);
  paintRect(BlueSand, x(0.275), y(0.04), x(0.295), y(0.07), 0.22);
  paintRect(PurpleSand, x(0.3), y(0.04), x(0.32), y(0.07), 0.22);
  paintRect(BubblyWater, x(0.18), y(0.08), x(0.2), y(0.11), 0.22);
  engine.paint(x(0.18), y(0.16), DReg);

  engine.paint(x(0.18), y(0.5), ForkBomb);
  engine.paint(x(0.24), y(0.5), AntiForkBomb);
  engine.paint(x(0.21), y(0.58), Sentry);

  const wormY = [0.22, 0.42, 0.68];
  for (let index = 0; index < wormY.length; index++) {
    engine.paint(x(0.58 + index * 0.1), y(wormY[index]), SwapWorm, {
      growCount: 8 + index * 6,
    });
  }
  engine.paint(x(0.52), y(0.42), WormTrap);
  engine.paint(x(0.64), y(0.2), SmolSwapWorm);
  engine.paint(x(0.72), y(0.2), BigSwapWorm);

  for (let index = 0; index < 12; index++) {
    engine.paint(x(0.42) + index, y(0.82), Res);
  }

  engine.paint(x(0.31), y(0.12), SwapLine, { heading: 0 });
  engine.paint(x(0.35), y(0.12), SwapLine, { heading: 12 });
  engine.paint(x(0.33), y(0.16), SwapLine, { heading: 4 });

  for (let index = 0; index < 14; index++) {
    engine.paint(x(0.28) + index, y(0.32), Wall);
    if (index % 2 === 0) engine.paint(x(0.28) + index, y(0.34), MovableWall);
    if (index % 3 === 0) engine.paint(x(0.28) + index, y(0.36), DecayWall, { lifeSpan: 80 });
    if (index % 4 === 0) engine.paint(x(0.28) + index, y(0.38), LivingWall);
    if (index % 5 === 0) engine.paint(x(0.28) + index, y(0.4), MovableLivingWall);
  }

  paintRect(Goop, x(0.43), y(0.08), x(0.49), y(0.18), 0.32);
  engine.paint(x(0.51), y(0.1), GoopGrid, { totalSteps: 5, transitionAge: 12 });
  engine.paint(x(0.54), y(0.1), SandGrid, { totalSteps: 4, transitionAge: 12 });
  engine.paint(x(0.56), y(0.1), WaterGrid, { totalSteps: 4, transitionAge: 12 });
  engine.paint(x(0.58), y(0.1), WaterLine, { transitionAge: 12 });
  paintRect(WallGoop, x(0.43), y(0.2), x(0.46), y(0.25), 0.18);
  paintRect(LifeGoop, x(0.47), y(0.2), x(0.5), y(0.25), 0.18);
  paintRect(HC3Goop, x(0.51), y(0.2), x(0.54), y(0.25), 0.18);

  engine.paint(x(0.34), y(0.55), Looper);
  engine.paint(x(0.39), y(0.55), WonkyLooper);
  engine.paint(x(0.32), y(0.66), Wanderer);
  engine.paint(x(0.36), y(0.66), Fly);
  engine.paint(x(0.4), y(0.66), Mosquito);
  engine.paint(x(0.44), y(0.66), Bird);
  engine.paint(x(0.48), y(0.66), Flocker);
  engine.paint(x(0.34), y(0.7), Director);
  engine.paint(x(0.42), y(0.7), DirectionalDirector);
  engine.paint(x(0.46), y(0.7), DirectionalDirectorOnce);
  engine.paint(x(0.5), y(0.72), DirectorWall);
  engine.paint(x(0.54), y(0.66), Signal);
  engine.paint(x(0.56), y(0.72), Bein);
  engine.paint(x(0.58), y(0.7), SwampData);

  engine.paint(x(0.76), y(0.48), Swampling);
  engine.paint(x(0.79), y(0.52), Swampling);
  engine.paint(x(0.82), y(0.48), Swampling);

  const hardX = x(0.78);
  const hardY = y(0.78);
  engine.paint(hardX, hardY, HardCell3x8, { localId: 17 });
  engine.paint(hardX - 3, hardY, HardCell3x8, { localId: 17 });
  engine.paint(hardX + 3, hardY, HardCell3x8, { localId: 17 });
  engine.paint(hardX, hardY - 3, HardCell3x8, { localId: 17 });
  engine.paint(hardX, hardY + 3, HardCell3x8, { localId: 17 });

  paintRect(MeshNet, x(0.86), y(0.72), x(0.95), y(0.9), 0.12);
  paintRect(Res, x(0.86), y(0.72), x(0.95), y(0.9), 0.03);
}
