import { Element, IElementType } from '../../mfm/Element';
import { EventWindow } from '../../mfm/EventWindow';
export declare class ForkBomb extends Element {
    static CREATE: import('../../main').ElementCreator;
    constructor(type: IElementType, state?: any);
    behave(ew: EventWindow): void;
}
