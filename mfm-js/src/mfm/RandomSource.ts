export interface RandomSource {
  /** Returns a floating-point number in [0, 1). */
  next(): number;
  /** Returns an integer in [0, max). Returns 0 when max <= 0. */
  integerBelow(max: number): number;
}

export class MathRandomSource implements RandomSource {
  next(): number {
    return Math.random();
  }

  integerBelow(max: number): number {
    if (max <= 0) return 0;
    return Math.floor(Math.random() * max);
  }
}

const hashSeed = (seed: number | string): number => {
  if (typeof seed === "number") {
    return seed >>> 0;
  }

  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
};

/**
 * Deterministic PRNG based on Mulberry32 for reproducible lessons and tests.
 */
export class SeededRandomSource implements RandomSource {
  readonly seed: number | string;
  private state: number;

  constructor(seed: number | string = 1) {
    this.seed = seed;
    this.state = hashSeed(seed);
  }

  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  integerBelow(max: number): number {
    if (max <= 0) return 0;
    return Math.floor(this.next() * max);
  }

  clone(): SeededRandomSource {
    const copy = new SeededRandomSource(this.seed);
    copy.state = this.state;
    return copy;
  }
}

export const defaultRandomSource: RandomSource = new MathRandomSource();
