import { Element, IElementType } from '../../mfm/Element';
import { EventWindow, EWIndex } from '../../mfm/EventWindow';
export declare class SwapWorm extends Element {
    static CREATE: import('../../main').ElementCreator;
    static SMOLSW: import('../../main').ElementCreator;
    static BIGSW: import('../../main').ElementCreator;
    constructor(type: IElementType, state?: any);
    init(): void;
    behave(ew: EventWindow): boolean;
    establishType(ew: EventWindow): string;
    isHead(): boolean;
    isTail(): boolean;
    isMiddle(): boolean;
    isTemp(): boolean;
    confirmBehind(ew: EventWindow): boolean;
    confirmAhead(ew: EventWindow): boolean;
    isBehindTemp(ew: EventWindow): boolean;
    isAheadTemp(ew: EventWindow): boolean;
    makeGrowSegment(a: EWIndex): Element;
    makeGrowTemp(a: EWIndex): Element;
    getSegment(ew: EventWindow, segIndex: EWIndex): Element;
    swapSegments(ew: EventWindow, segIndex: EWIndex): boolean;
    grow(ew: EventWindow): boolean;
    move(ew: EventWindow): boolean;
}
