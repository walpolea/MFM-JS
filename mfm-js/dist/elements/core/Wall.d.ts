import { Element, IElementType } from '../../mfm/Element';
import { EventWindow } from '../../mfm/EventWindow';
export declare class Wall extends Element {
    static CREATE: import('../../main').ElementCreator;
    static MOVABLE_WALL: import('../../main').ElementCreator;
    static DECAY_WALL: import('../../main').ElementCreator;
    static DECAY_WALL_10: import('../../main').ElementCreator;
    static DECAY_WALL_25: import('../../main').ElementCreator;
    static DECAY_WALL_50: import('../../main').ElementCreator;
    static MOVABLE_WALL_GRID: import('../../main').ElementCreator;
    constructor(type: IElementType, state?: any);
    init(): void;
    behave(ew: EventWindow): void;
}
