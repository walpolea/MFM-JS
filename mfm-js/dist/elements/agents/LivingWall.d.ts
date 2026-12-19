import { Element, IElementType } from '../../mfm/Element';
import { EventWindow } from '../../mfm/EventWindow';
export declare class LivingWall extends Element {
    static CREATE: import('../../main').ElementCreator;
    static MOVABLE_LIVING_WALL: import('../../main').ElementCreator;
    constructor(type: IElementType, state?: any);
    init(): void;
    behave(ew: EventWindow): void;
    populateRegenMap(ew: EventWindow): void;
    regen(ew: EventWindow): void;
}
