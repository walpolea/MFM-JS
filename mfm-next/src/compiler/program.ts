import type { ElementDefinition, ElementInput, ElementKernel, TypeQuery } from "../core/definition";
import { copyCell, swapCells, writeType } from "../core/grid";
import type { ElementRegistry } from "../core/registry";
import type { RuntimeContext } from "../core/runtime";

export interface SwapAnyNode {
  readonly op: "swap-any";
  readonly indexes: readonly number[];
  readonly query?: TypeQuery;
  readonly chance?: number;
}

export interface MoveAnyNode {
  readonly op: "move-any";
  readonly indexes: readonly number[];
  readonly query?: TypeQuery;
  readonly leaving?: ElementInput;
  readonly chance?: number;
}

export interface IfSelfNode {
  readonly op: "if-self";
  readonly query: TypeQuery;
  readonly then: readonly ProgramNode[];
  readonly else?: readonly ProgramNode[];
}

export interface DestroySelfNode {
  readonly op: "destroy-self";
}

export type ProgramNode = SwapAnyNode | MoveAnyNode | IfSelfNode | DestroySelfNode;
export type ElementProgram = readonly ProgramNode[];

export const swapAny = (indexes: readonly number[], query?: TypeQuery, chance: number = 1): SwapAnyNode => ({
  op: "swap-any",
  indexes,
  query,
  chance,
});

export const moveAny = (indexes: readonly number[], query?: TypeQuery, leaving?: ElementInput, chance: number = 1): MoveAnyNode => ({
  op: "move-any",
  indexes,
  query,
  leaving,
  chance,
});

export const ifSelf = (query: TypeQuery, then: readonly ProgramNode[], otherwise: readonly ProgramNode[] = []): IfSelfNode => ({
  op: "if-self",
  query,
  then,
  else: otherwise,
});

export const destroySelf = (): DestroySelfNode => ({ op: "destroy-self" });

type CompiledNode = (runtime: RuntimeContext, cell: number) => boolean;
type CompiledMatcher = (bits: number) => boolean;

function compileMatcher(registry: ElementRegistry, query: TypeQuery | undefined): CompiledMatcher {
  if (query === undefined) return () => true;

  if (typeof query === "string") {
    const bit = registry.bitForClassification(query);
    return (bits) => (bits & bit) !== 0;
  }

  if (typeof query === "number") {
    return (bits) => {
      const element = registry.elements[query];
      return element !== undefined && (bits & element.initialClassBits) !== 0;
    };
  }

  if (Array.isArray(query)) {
    const matchers = query.map((item) => compileMatcher(registry, item));
    return (bits) => {
      for (let i = 0; i < matchers.length; i++) if (matchers[i](bits)) return true;
      return false;
    };
  }

  const bit = registry.bitForClassification((query as ElementDefinition).name);
  return (bits) => (bits & bit) !== 0;
}

function chooseTarget(runtime: RuntimeContext, center: number, indexes: readonly number[] | Int32Array, matcher: CompiledMatcher): number {
  const grid = runtime.grid;
  const arrays = grid.arrays;
  const valid = arrays.valid;
  const classBits = arrays.classBits;
  const offsets = grid.windowCellOffsets;

  if (indexes.length === 1) {
    const only = center + offsets[indexes[0]];
    return valid[only] === 1 && matcher(classBits[only]) ? indexes[0] : -1;
  }

  if (indexes.length <= 4) {
    let candidateCount = 0;
    for (let i = 0; i < indexes.length; i++) {
      const cell = center + offsets[indexes[i]];
      if (valid[cell] === 1 && matcher(classBits[cell])) candidateCount++;
    }
    if (candidateCount === 0) return -1;

    let wanted = runtime.random.below(candidateCount);
    for (let i = 0; i < indexes.length; i++) {
      const index = indexes[i];
      const cell = center + offsets[index];
      if (valid[cell] !== 1 || !matcher(classBits[cell])) continue;
      if (wanted-- === 0) return index;
    }
    return -1;
  }

  let candidateCount = 0;
  let chosen = -1;
  for (let i = 0; i < indexes.length; i++) {
    const index = indexes[i];
    const cell = center + offsets[index];
    if (valid[cell] !== 1 || !matcher(classBits[cell])) continue;
    candidateCount++;
    if (runtime.random.nextFloat() < 1 / candidateCount) chosen = index;
  }
  return chosen;
}

function compileProgramNodes(registry: ElementRegistry, nodes: readonly ProgramNode[]): CompiledNode[] {
  return nodes.map((node): CompiledNode => {
    switch (node.op) {
      case "swap-any": {
        const matcher = compileMatcher(registry, node.query);
        const indexes = Int32Array.from(node.indexes);
        const chance = node.chance ?? 1;
        return (runtime, cell) => {
          if (chance !== 1 && !runtime.random.oneIn(chance)) return false;
          const targetIndex = chooseTarget(runtime, cell, indexes, matcher);
          if (targetIndex < 0) return false;
          const target = runtime.grid.windowCell(cell, targetIndex);
          swapCells(runtime.grid, runtime.registry.elements, cell, target);
          return true;
        };
      }

      case "move-any": {
        const matcher = compileMatcher(registry, node.query);
        const indexes = Int32Array.from(node.indexes);
        const chance = node.chance ?? 1;
        const leavingId = registry.resolveType(node.leaving);
        return (runtime, cell) => {
          if (chance !== 1 && !runtime.random.oneIn(chance)) return false;
          const targetIndex = chooseTarget(runtime, cell, indexes, matcher);
          if (targetIndex < 0) return false;
          const target = runtime.grid.windowCell(cell, targetIndex);
          copyCell(runtime.grid, runtime.registry.elements, cell, target);
          writeType(runtime.grid, runtime.registry.elements, cell, leavingId);
          return true;
        };
      }

      case "if-self": {
        const matcher = compileMatcher(registry, node.query);
        const thenNodes = compileProgramNodes(registry, node.then);
        const elseNodes = compileProgramNodes(registry, node.else ?? []);
        return (runtime, cell) => {
          const branch = matcher(runtime.grid.arrays.classBits[cell]) ? thenNodes : elseNodes;
          return runCompiledNodes(branch, runtime, cell);
        };
      }

      case "destroy-self": {
        return (runtime, cell) => {
          writeType(runtime.grid, runtime.registry.elements, cell, runtime.registry.emptyId);
          return true;
        };
      }
    }
  });
}

function runCompiledNodes(nodes: readonly CompiledNode[], runtime: RuntimeContext, cell: number): boolean {
  for (let i = 0; i < nodes.length; i++) {
    if (nodes[i](runtime, cell)) return true;
  }
  return false;
}

export function compileProgram(registry: ElementRegistry, program: ElementProgram): ElementKernel {
  const nodes = compileProgramNodes(registry, program);
  return (runtime, cell) => {
    runCompiledNodes(nodes, runtime, cell);
  };
}
