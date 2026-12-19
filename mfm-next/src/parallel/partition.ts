import { SeededRandom } from "../core/random";

export type ParallelConflictSemantics = "sequential" | "disjoint-windows";

export interface GridRegion {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

export interface ActiveBlock extends GridRegion {
  readonly id: number;
  readonly column: number;
  readonly row: number;
}

export interface DisjointBlockPlan {
  readonly epoch: number;
  readonly radius: number;
  readonly blockSize: number;
  readonly guard: number;
  readonly pitch: number;
  readonly offsetX: number;
  readonly offsetY: number;
  readonly blocks: ActiveBlock[];
}

export interface TileRegion extends GridRegion {
  readonly id: number;
  readonly column: number;
  readonly row: number;
  readonly interior: GridRegion;
  readonly boundaryEventFraction: number;
}

export const minimumDisjointCenterDistance = (radius: number): number => radius * 2 + 1;

const phasePermutationCache = new Map<string, Uint32Array>();

function createPhasePermutation(pitch: number, seed: number): Uint32Array {
  const period = pitch * pitch;
  const permutation = new Uint32Array(period);
  for (let index = 0; index < period; index++) permutation[index] = index;

  const random = new SeededRandom((seed ^ Math.imul(pitch, 0x9e3779b1)) >>> 0);
  for (let index = period - 1; index > 0; index--) {
    const swapIndex = random.below(index + 1);
    const value = permutation[index];
    permutation[index] = permutation[swapIndex];
    permutation[swapIndex] = value;
  }
  return permutation;
}

function phasePermutation(pitch: number, seed: number): Uint32Array {
  const key = `${pitch}:${seed >>> 0}`;
  let permutation = phasePermutationCache.get(key);
  if (permutation === undefined) {
    permutation = createPhasePermutation(pitch, seed);
    phasePermutationCache.set(key, permutation);
  }
  return permutation;
}

export function eventWindowsOverlap(ax: number, ay: number, bx: number, by: number, radius: number): boolean {
  return Math.abs(ax - bx) + Math.abs(ay - by) <= radius * 2;
}

export function createDisjointBlockPlan(
  width: number,
  height: number,
  epoch: number,
  blockSize: number = 32,
  radius: number = 4,
  phaseSeed: number = 0x6d2b79f5
): DisjointBlockPlan {
  const guard = minimumDisjointCenterDistance(radius);
  const pitch = blockSize + guard - 1;
  const permutation = phasePermutation(pitch, phaseSeed);
  const phase = permutation[epoch % permutation.length];
  const offsetX = phase % pitch;
  const offsetY = Math.floor(phase / pitch);
  const blocks: ActiveBlock[] = [];
  let id = 0;
  let column = 0;

  for (let rawX = offsetX - pitch; rawX < width; rawX += pitch, column++) {
    let row = 0;
    for (let rawY = offsetY - pitch; rawY < height; rawY += pitch, row++) {
      const x0 = Math.max(0, rawX);
      const y0 = Math.max(0, rawY);
      const x1 = Math.min(width, rawX + blockSize);
      const y1 = Math.min(height, rawY + blockSize);
      if (x1 > x0 && y1 > y0) blocks.push({ id: id++, column, row, x0, y0, x1, y1 });
    }
  }

  return { epoch, radius, blockSize, guard, pitch, offsetX, offsetY, blocks };
}

export function partitionGrid(width: number, height: number, tileWidth: number, tileHeight: number, radius: number = 4): TileRegion[] {
  const tiles: TileRegion[] = [];
  let id = 0;
  let column = 0;

  for (let x0 = 0; x0 < width; x0 += tileWidth, column++) {
    let row = 0;
    for (let y0 = 0; y0 < height; y0 += tileHeight, row++) {
      const x1 = Math.min(width, x0 + tileWidth);
      const y1 = Math.min(height, y0 + tileHeight);
      const interior = {
        x0: Math.min(x1, x0 + radius),
        y0: Math.min(y1, y0 + radius),
        x1: Math.max(x0, x1 - radius),
        y1: Math.max(y0, y1 - radius),
      };
      const area = (x1 - x0) * (y1 - y0);
      const interiorArea = Math.max(0, interior.x1 - interior.x0) * Math.max(0, interior.y1 - interior.y0);
      tiles.push({
        id: id++,
        column,
        row,
        x0,
        y0,
        x1,
        y1,
        interior,
        boundaryEventFraction: area === 0 ? 0 : 1 - interiorArea / area,
      });
    }
  }

  return tiles;
}

export function validateDisjointBlockPlan(plan: DisjointBlockPlan): boolean {
  for (let a = 0; a < plan.blocks.length; a++) {
    for (let b = a + 1; b < plan.blocks.length; b++) {
      const first = plan.blocks[a];
      const second = plan.blocks[b];
      const xGap = Math.max(0, Math.max(first.x0 - (second.x1 - 1), second.x0 - (first.x1 - 1)));
      const yGap = Math.max(0, Math.max(first.y0 - (second.y1 - 1), second.y0 - (first.y1 - 1)));
      if (xGap < plan.guard && yGap < plan.guard) return false;
    }
  }
  return true;
}
