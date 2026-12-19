import { Element, IElementType } from '../../mfm/Element';
import { EventWindow } from '../../mfm/EventWindow';
export declare class Wanderer extends Element {
    static CREATE: import('../../main').ElementCreator;
    static FLY: import('../../main').ElementCreator;
    static MOSQUITO: import('../../main').ElementCreator;
    static BIRD: import('../../main').ElementCreator;
    static FLOCKER: import('../../main').ElementCreator;
    static SWAMPDATA: import('../../main').ElementCreator;
    static BIRD_WING: import('../../main').ElementCreator;
    static FLY_TAIL: import('../../main').ElementCreator;
    static MOSQUITO_TAIL: import('../../main').ElementCreator;
    constructor(type: IElementType, state?: any);
    init(): void;
    behave(ew: EventWindow): void;
    behaveAsFly(ew: EventWindow): void;
    behaveAsMosquito(ew: EventWindow): void;
    behaveAsBird(ew: EventWindow): void;
    behaveAsFlocker(ew: EventWindow): void;
    behaveAsSwampData(ew: EventWindow): void;
    blazeTrail(ew: EventWindow): void;
}
