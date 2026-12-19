import { Element, IElementType } from '../../../mfm/Element';
import { EventWindow } from '../../../mfm/EventWindow';
export declare class Swamp extends Element {
    static CREATE: import('../../../main').ElementCreator;
    static BOG: import('../../../main').ElementCreator;
    constructor(type: IElementType, state?: any);
    init(): void;
    behave(ew: EventWindow): void;
    grow(ew: EventWindow): void;
}
