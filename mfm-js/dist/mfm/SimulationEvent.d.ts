import { EWIndex } from './EventWindow';
import { ICoordinate } from './TileCoordinate';
export type SimulationOperationKind = "move" | "swap" | "replace" | "mutate" | "destroy";
export interface SimulationOperation {
    kind: SimulationOperationKind;
    fromIndex?: EWIndex;
    from?: ICoordinate;
    fromTypeBefore?: string;
    fromTypeAfter?: string;
    toIndex: EWIndex;
    to: ICoordinate;
    toTypeBefore: string;
    toTypeAfter: string;
}
export interface SimulationEvent {
    tick: number;
    origin: ICoordinate;
    originTypeBefore: string;
    originTypeAfter: string;
    operations: SimulationOperation[];
    explanation: string;
}
export interface EventRecorder {
    record(operation: SimulationOperation): void;
}
export declare const explainSimulationOperation: (op: SimulationOperation) => string;
export declare const explainSimulationEvent: (event: Omit<SimulationEvent, "explanation">) => string;
