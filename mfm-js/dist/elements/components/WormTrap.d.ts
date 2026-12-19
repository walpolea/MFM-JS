import { Element, IElementType } from '../../mfm/Element';
import { EventWindow } from '../../mfm/EventWindow';
export declare class WormTrap extends Element {
    static CREATE: import('../../main').ElementCreator;
    static BUILDER: import('../../main').ElementCreator;
    constructor(type: IElementType, state?: any);
    init(): void;
    behave(ew: EventWindow): void;
    captureWorm(ew: EventWindow): Boolean;
}
