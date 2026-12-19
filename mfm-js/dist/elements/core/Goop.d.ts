import { Element, IElementType } from '../../mfm/Element';
import { EventWindow } from '../../mfm/EventWindow';
export declare class Goop extends Element {
    static CREATE: import('../../main').ElementCreator;
    static WALL_GOOP: import('../../main').ElementCreator;
    static LIFE_GOOP: import('../../main').ElementCreator;
    static HC3_GOOP: import('../../main').ElementCreator;
    static GOOP_GRID: import('../../main').ElementCreator;
    static ATTRACT: (ew: EventWindow, self: Element) => boolean;
    static AVOID: (ew: EventWindow, self: Element) => boolean;
    constructor(type: IElementType, state?: any);
    init(): void;
    behave(ew: EventWindow): void;
}
