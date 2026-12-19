import { Element, IElementType } from '../../mfm/Element';
import { EventWindow } from '../../mfm/EventWindow';
export declare class Signal extends Element {
    static CREATE: import('../../main').ElementCreator;
    static N: import('../../main').ElementCreator;
    static NE: import('../../main').ElementCreator;
    static E: import('../../main').ElementCreator;
    static SE: import('../../main').ElementCreator;
    static S: import('../../main').ElementCreator;
    static SW: import('../../main').ElementCreator;
    static W: import('../../main').ElementCreator;
    static NW: import('../../main').ElementCreator;
    constructor(type: IElementType, state?: any);
    init(): void;
    behave(ew: EventWindow): void;
}
