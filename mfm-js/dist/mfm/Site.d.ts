import { Element } from './Element';
import { EventWindow } from './EventWindow';
import { TileCoordinate } from './TileCoordinate';
export declare class Site {
    location: TileCoordinate;
    id: string;
    atom: Element;
    private _baseAtom;
    ew: EventWindow;
    get baseAtom(): Element;
    set baseAtom(atom: Element);
    constructor(_loc: TileCoordinate);
    create(): void;
    swapAtoms(targetSite: Site): boolean;
    mutate(atom: Element): void;
    mutateBase(atom: Element): void;
}
