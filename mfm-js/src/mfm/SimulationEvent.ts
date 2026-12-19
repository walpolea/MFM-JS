import type { EWIndex } from "./EventWindow";
import type { ICoordinate } from "./TileCoordinate";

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

const fmtCoord = (coord: ICoordinate): string => `(${coord.x},${coord.y})`;

export const explainSimulationOperation = (op: SimulationOperation): string => {
  switch (op.kind) {
    case "swap": {
      const fromCoord = op.from ? fmtCoord(op.from) : "origin";
      const fromType = op.fromTypeBefore ?? "ATOM";
      return `${fromType} at ${fromCoord} swapped with ${op.toTypeBefore} at ${fmtCoord(op.to)}`;
    }
    case "move": {
      const fromCoord = op.from ? fmtCoord(op.from) : "origin";
      const fromType = op.fromTypeBefore ?? "ATOM";
      const leftBehind = op.fromTypeAfter && op.fromTypeAfter !== "EMPTY" ? `, leaving ${op.fromTypeAfter}` : "";
      return `${fromType} at ${fromCoord} moved to ${fmtCoord(op.to)} (replacing ${op.toTypeBefore})${leftBehind}`;
    }
    case "mutate":
      return `${op.toTypeBefore} at ${fmtCoord(op.to)} mutated into ${op.toTypeAfter}`;
    case "replace":
      return `${op.toTypeBefore} at ${fmtCoord(op.to)} was replaced with ${op.toTypeAfter}`;
    case "destroy":
      return `${op.toTypeBefore} at ${fmtCoord(op.to)} was destroyed`;
  }
};

export const explainSimulationEvent = (event: Omit<SimulationEvent, "explanation">): string => {
  if (event.operations.length === 0) {
    return `${event.originTypeBefore} at ${fmtCoord(event.origin)} took no action.`;
  }

  return `${event.operations.map(explainSimulationOperation).join("; ")}.`;
};
