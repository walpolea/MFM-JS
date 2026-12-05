import { Site } from './Site';
import { ICoordinate } from './TileCoordinate';
export declare class Tile {
    width: number;
    height: number;
    private _sites;
    sitesArray: Site[];
    eventWindowIndexes: Int32Array;
    get sites(): Map<string, Site>;
    rands: Array<number>;
    cur: number;
    isRunning: boolean;
    constructor(_width?: number, _height?: number);
    seedRandoms(): void;
    getSiteIndexByCoordinate(c: ICoordinate): number;
    getSiteByXY(x: number, y: number): Site;
    getSiteByCoordinate(c: ICoordinate): Site;
    getSiteById(id: string): Site;
    getRandomSite(): Site;
    getRandomSiteSeeded(): Site;
    getRandomSiteInRange(range: number[]): Site;
    getRandomSiteInRangeSeeded(range: number[]): Site;
    create(): void;
    private createEventWindowIndexes;
    add(atomizer: any, x?: number, y?: number): void;
    exportAtoms(): unknown[];
    clear(t?: string): void;
}
