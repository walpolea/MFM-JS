import { Element, IElementType } from '../../mfm/Element';
import { EventWindow } from '../../mfm/EventWindow';
import { Direction } from '../../mfm/Wayfinder';
export declare class Director extends Element {
    static N: import('../../main').ElementCreator;
    static S: import('../../main').ElementCreator;
    static E: import('../../main').ElementCreator;
    static W: import('../../main').ElementCreator;
    static NE: import('../../main').ElementCreator;
    static NW: import('../../main').ElementCreator;
    static SW: import('../../main').ElementCreator;
    static SE: import('../../main').ElementCreator;
    static NNE: import('../../main').ElementCreator;
    static NNW: import('../../main').ElementCreator;
    static ENE: import('../../main').ElementCreator;
    static WNW: import('../../main').ElementCreator;
    static SSE: import('../../main').ElementCreator;
    static SSW: import('../../main').ElementCreator;
    static ESE: import('../../main').ElementCreator;
    static WSW: import('../../main').ElementCreator;
    static DIRECTORS_MAP: Map<Direction, Function>;
    constructor(type: IElementType, state?: any);
    init(): void;
    behave(ew: EventWindow): void;
}
