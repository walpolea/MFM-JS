export class SeededRandom {
  private state: number;

  constructor(seed: number = 0x9e3779b9) {
    this.state = (seed >>> 0) || 0x9e3779b9;
  }

  nextU32(): number {
    let x = this.state;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.state = x >>> 0;
    return this.state;
  }

  nextFloat(): number {
    return this.nextU32() / 0x100000000;
  }

  below(limit: number): number {
    return Math.floor(this.nextFloat() * limit);
  }

  oneIn(n: number): boolean {
    return n > 0 && this.nextFloat() * n < 1;
  }

  chance(probability: number): boolean {
    return this.nextFloat() < probability;
  }

  fork(offset: number = 0): SeededRandom {
    return new SeededRandom((this.nextU32() + offset) >>> 0);
  }
}
