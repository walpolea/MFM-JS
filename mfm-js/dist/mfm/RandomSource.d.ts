export interface RandomSource {
    /** Returns a floating-point number in [0, 1). */
    next(): number;
    /** Returns an integer in [0, max). Returns 0 when max <= 0. */
    integerBelow(max: number): number;
}
export declare class MathRandomSource implements RandomSource {
    next(): number;
    integerBelow(max: number): number;
}
/**
 * Deterministic PRNG based on Mulberry32 for reproducible lessons and tests.
 */
export declare class SeededRandomSource implements RandomSource {
    readonly seed: number | string;
    private state;
    constructor(seed?: number | string);
    next(): number;
    integerBelow(max: number): number;
    clone(): SeededRandomSource;
}
export declare const defaultRandomSource: RandomSource;
