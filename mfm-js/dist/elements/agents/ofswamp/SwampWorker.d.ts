import { Element, IElementType } from '../../../mfm/Element';
import { EventWindow } from '../../../mfm/EventWindow';
export declare class SwampWorker extends Element {
    static CREATE: import('../../../main').ElementCreator;
    constructor(type: IElementType, state?: any);
    behave(ew: EventWindow): void;
}
