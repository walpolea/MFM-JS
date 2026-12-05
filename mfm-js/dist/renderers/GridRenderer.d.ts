import { Tile } from '../mfm/Tile';
export interface GridRenderer {
    tile: Tile;
    view: HTMLCanvasElement;
    fixedRenderSpeed: number;
    brushSize: number;
    curSelectedElementFunction: Function;
    init(): Promise<void>;
    deconstruct(): void | Promise<void>;
    render(): void;
    setRenderMultiplier(mult: number): void;
    clear(): void;
}
