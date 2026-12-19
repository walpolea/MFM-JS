import { Element, IElementType } from '../../mfm/Element';
import { EventWindow } from '../../mfm/EventWindow';
export declare class MeshNet extends Element {
    static CREATE: import('../../main').ElementCreator;
    static ATTRACT: (ew: EventWindow, self: Element) => boolean;
    static AVOID: (ew: EventWindow, self: Element) => boolean;
    constructor(type: IElementType, state?: any);
    init(): void;
    behave(ew: EventWindow): void;
}
