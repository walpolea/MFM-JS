import { Element, IElementType } from '../../mfm/Element';
import { EventWindow } from '../../mfm/EventWindow';
export declare class Looper extends Element {
    static CREATE: import('../../main').ElementCreator;
    static WONKY: import('../../main').ElementCreator;
    static LOOP_WALL: import('../../main').ElementCreator;
    static LOOP_DIRECTOR: (heading: any) => any;
    static REPEL_DIRECTIONAL: (ew: EventWindow, self: Element) => boolean;
    constructor(type: IElementType, state?: any);
    init(): void;
    makeBigTail(ew: EventWindow): void;
    behave(ew: EventWindow): void;
    behaveAsLooper(ew: EventWindow): void;
    behaveAsWonky(ew: EventWindow): void;
}
