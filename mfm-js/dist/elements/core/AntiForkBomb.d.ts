import { Element, IElementType } from '../../mfm/Element';
import { EventWindow } from '../../mfm/EventWindow';
export declare class AntiForkBomb extends Element {
    static CREATE: import('../../main').ElementCreator;
    constructor(type: IElementType, state?: any);
    behave(ew: EventWindow): void;
}
