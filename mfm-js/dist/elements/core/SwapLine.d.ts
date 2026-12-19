import { Element, IElementType } from '../../mfm/Element';
import { EventWindow } from '../../mfm/EventWindow';
export declare class SwapLine extends Element {
    static CREATE: import('../../main').ElementCreator;
    static NORTH: import('../../main').ElementCreator;
    static SOUTH: import('../../main').ElementCreator;
    static EAST: import('../../main').ElementCreator;
    static WEST: import('../../main').ElementCreator;
    static NW: import('../../main').ElementCreator;
    static NE: import('../../main').ElementCreator;
    static SW: import('../../main').ElementCreator;
    static SE: import('../../main').ElementCreator;
    constructor(type: IElementType, state?: any);
    init(): void;
    behave(ew: EventWindow): void;
}
