import { Element, IElementType } from '../../mfm/Element';
import { EventWindow } from '../../mfm/EventWindow';
export declare class Water extends Element {
    static CREATE: import('../../main').ElementCreator;
    static BUBBLY_WATER: import('../../main').ElementCreator;
    static WATER_GRID: import('../../main').ElementCreator;
    static WATER_LINE: import('../../main').ElementCreator;
    static DO_BUBBLE: (ew: EventWindow) => boolean;
    constructor(type: IElementType, state?: any);
    init(): void;
    behave(ew: EventWindow): void;
}
