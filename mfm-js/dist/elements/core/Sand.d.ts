import { Element, IElementType } from '../../mfm/Element';
import { EventWindow } from '../../mfm/EventWindow';
export declare class Sand extends Element {
    static CREATE: import('../../main').ElementCreator;
    static RED_SAND: import('../../main').ElementCreator;
    static PINK_SAND: import('../../main').ElementCreator;
    static FLOATY_SAND: import('../../main').ElementCreator;
    static GREEN_SAND: import('../../main').ElementCreator;
    static BLUE_SAND: import('../../main').ElementCreator;
    static PURPLE_SAND: import('../../main').ElementCreator;
    static SAND_GRID: import('../../main').ElementCreator;
    static BUBBLE: (ew: EventWindow) => boolean;
    constructor(type: IElementType, state?: any);
    init(): void;
    behave(ew: EventWindow): void;
}
