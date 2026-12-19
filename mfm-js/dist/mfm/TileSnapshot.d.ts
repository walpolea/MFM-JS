import { ElementTypeLookup } from './PhysicsSet';
import { RandomSource } from './RandomSource';
import { Tile } from './Tile';
export interface AtomSnapshot {
    x: number;
    y: number;
    type: string;
    state?: Record<string, unknown>;
    classifications?: string[];
}
export interface TileSnapshot {
    version: 1;
    width: number;
    height: number;
    atoms: AtomSnapshot[];
}
export declare const captureTileSnapshot: (tile: Tile) => TileSnapshot;
export declare const restoreTileSnapshot: (tile: Tile, snapshot: TileSnapshot, registry?: ElementTypeLookup) => void;
export declare const createTileFromSnapshot: (snapshot: TileSnapshot, registry?: ElementTypeLookup, random?: RandomSource) => Tile;
