import { ElementTypeLookup } from './PhysicsSet';
import { RandomSource } from './RandomSource';
import { SimulationEvent } from './SimulationEvent';
import { Tile } from './Tile';
import { ICoordinate } from './TileCoordinate';
import { TileSnapshot } from './TileSnapshot';
export interface SimulationControllerOptions {
    random?: RandomSource;
    registry?: ElementTypeLookup;
}
export declare class SimulationController {
    private _tile;
    private _tick;
    private _lastEvent;
    private random;
    private registry;
    running: boolean;
    constructor(tile: Tile, options?: SimulationControllerOptions);
    get tile(): Tile;
    get tick(): number;
    get lastEvent(): SimulationEvent | null;
    setRandomSource(random: RandomSource): void;
    step(count?: number): SimulationEvent[];
    stepAt(coord: ICoordinate): SimulationEvent;
    stepNextActive(): SimulationEvent | null;
    run(): void;
    pause(): void;
    reset(snapshot: TileSnapshot, random?: RandomSource): void;
    captureSnapshot(): TileSnapshot;
    private executeSiteEvent;
}
