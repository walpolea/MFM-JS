import type { ElementDefinition, ElementInput, ElementKernel, StateSchemaInput, TypeQuery } from "../core/definition";
import { copyCell, swapCells, writeType } from "../core/grid";
import { WINDOW_OFFSETS } from "../core/offsets";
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

export type ChanceInput = number | { readonly selfState: string };

export interface SelectRandomNode {
  readonly op: "select-random";
  readonly indexes: readonly number[];
  readonly then: readonly ProgramNode[];
  readonly query?: TypeQuery;
}

export interface IfTargetNode {
  readonly op: "if-target";
  readonly query: TypeQuery;
  readonly then: readonly ProgramNode[];
  readonly else?: readonly ProgramNode[];
}

export interface ChanceNode {
  readonly op: "chance";
  readonly oneIn: ChanceInput;
  readonly then: readonly ProgramNode[];
}

export interface SwapTargetNode {
  readonly op: "swap-target";
}

export interface MoveTargetNode {
  readonly op: "move-target";
  readonly leaving?: ElementInput;
}

export interface MutateTargetNode {
  readonly op: "mutate-target";
  readonly element: ElementInput;
  readonly stateOverrides?: Record<string, number>;
}

export interface DestroyTargetNode {
  readonly op: "destroy-target";
}

export type StateWriteMode = "set" | "add" | "subtract" | "multiply" | "divide";
export type StateComparison = "eq" | "ne" | "lt" | "lte" | "gt" | "gte";

export interface WriteSelfStateNode {
  readonly op: "write-self-state";
  readonly field: string;
  readonly value: number;
  readonly mode?: StateWriteMode;
}

export interface WriteTargetStateNode {
  readonly op: "write-target-state";
  readonly field: string;
  readonly value: number;
  readonly mode?: StateWriteMode;
}

export interface IfSelfStateNode {
  readonly op: "if-self-state";
  readonly field: string;
  readonly comparison: StateComparison;
  readonly value: number;
  readonly then: readonly ProgramNode[];
  readonly else?: readonly ProgramNode[];
}

export interface IfNeighborCountNode {
  readonly op: "if-neighbor-count";
  readonly indexes: readonly number[];
  readonly query?: TypeQuery;
  readonly comparison: StateComparison;
  readonly value: number;
  readonly then: readonly ProgramNode[];
  readonly else?: readonly ProgramNode[];
}

export interface SequenceNode {
  readonly op: "sequence";
  readonly steps: readonly ProgramNode[];
}

export type ProgramNode =
  | SwapAnyNode
  | MoveAnyNode
  | IfSelfNode
  | DestroySelfNode
  | SelectRandomNode
  | IfTargetNode
  | ChanceNode
  | SwapTargetNode
  | MoveTargetNode
  | MutateTargetNode
  | DestroyTargetNode
  | WriteSelfStateNode
  | WriteTargetStateNode
  | IfSelfStateNode
  | IfNeighborCountNode
  | SequenceNode;
export type ElementProgram = readonly ProgramNode[];

function indexesAccessRadius(indexes: readonly number[]): number {
  let radius = 0;
  for (const index of indexes) {
    const offset = WINDOW_OFFSETS[index];
    if (!offset) return 4;
    radius = Math.max(radius, Math.abs(offset.x), Math.abs(offset.y));
  }
  return radius;
}

export function programAccessRadius(nodes: readonly ProgramNode[]): number {
  let radius = 0;
  for (const node of nodes) {
    switch (node.op) {
      case "swap-any":
      case "move-any":
        radius = Math.max(radius, indexesAccessRadius(node.indexes));
        break;
      case "select-random":
        radius = Math.max(radius, indexesAccessRadius(node.indexes), programAccessRadius(node.then));
        break;
      case "if-neighbor-count":
        radius = Math.max(radius, indexesAccessRadius(node.indexes), programAccessRadius(node.then), programAccessRadius(node.else ?? []));
        break;
      case "if-self":
      case "if-target":
      case "if-self-state":
        radius = Math.max(radius, programAccessRadius(node.then), programAccessRadius(node.else ?? []));
        break;
      case "chance":
        radius = Math.max(radius, programAccessRadius(node.then));
        break;
      case "sequence":
        radius = Math.max(radius, programAccessRadius(node.steps));
        break;
    }
  }
  return radius;
}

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

export const selectRandom = (indexes: readonly number[], then: readonly ProgramNode[], query?: TypeQuery): SelectRandomNode => ({
  op: "select-random",
  indexes,
  then,
  query,
});

export const ifTarget = (query: TypeQuery, then: readonly ProgramNode[], otherwise: readonly ProgramNode[] = []): IfTargetNode => ({
  op: "if-target",
  query,
  then,
  else: otherwise,
});

export const chance = (oneIn: ChanceInput, then: readonly ProgramNode[]): ChanceNode => ({
  op: "chance",
  oneIn,
  then,
});

export const swapTarget = (): SwapTargetNode => ({ op: "swap-target" });
export const moveTarget = (leaving?: ElementInput): MoveTargetNode => ({ op: "move-target", leaving });
export const mutateTarget = (element: ElementInput, stateOverrides?: Record<string, number>): MutateTargetNode => ({
  op: "mutate-target",
  element,
  stateOverrides,
});
export const destroyTarget = (): DestroyTargetNode => ({ op: "destroy-target" });
export const writeSelf = (field: string, value: number, mode: StateWriteMode = "set"): WriteSelfStateNode => ({
  op: "write-self-state",
  field,
  value,
  mode,
});
export const writeTarget = (field: string, value: number, mode: StateWriteMode = "set"): WriteTargetStateNode => ({
  op: "write-target-state",
  field,
  value,
  mode,
});
export const ifSelfState = (
  field: string,
  comparison: StateComparison,
  value: number,
  then: readonly ProgramNode[],
  otherwise: readonly ProgramNode[] = []
): IfSelfStateNode => ({
  op: "if-self-state",
  field,
  comparison,
  value,
  then,
  else: otherwise,
});

export const sequence = (steps: readonly ProgramNode[]): SequenceNode => ({ op: "sequence", steps });

export interface NeighborCountRuleBuilder {
  eq(value: number, then: readonly ProgramNode[], otherwise?: readonly ProgramNode[]): ProgramNode;
  ne(value: number, then: readonly ProgramNode[], otherwise?: readonly ProgramNode[]): ProgramNode;
  lt(value: number, then: readonly ProgramNode[], otherwise?: readonly ProgramNode[]): ProgramNode;
  lte(value: number, then: readonly ProgramNode[], otherwise?: readonly ProgramNode[]): ProgramNode;
  gt(value: number, then: readonly ProgramNode[], otherwise?: readonly ProgramNode[]): ProgramNode;
  gte(value: number, then: readonly ProgramNode[], otherwise?: readonly ProgramNode[]): ProgramNode;
}

export const neighborCount = (indexes: readonly number[], query?: TypeQuery): NeighborCountRuleBuilder => {
  const node = (
    comparison: StateComparison,
    value: number,
    then: readonly ProgramNode[],
    otherwise: readonly ProgramNode[] = []
  ): IfNeighborCountNode => ({
    op: "if-neighbor-count",
    indexes,
    query,
    comparison,
    value,
    then,
    else: otherwise,
  });

  return {
    eq: (value, then, otherwise) => node("eq", value, then, otherwise),
    ne: (value, then, otherwise) => node("ne", value, then, otherwise),
    lt: (value, then, otherwise) => node("lt", value, then, otherwise),
    lte: (value, then, otherwise) => node("lte", value, then, otherwise),
    gt: (value, then, otherwise) => node("gt", value, then, otherwise),
    gte: (value, then, otherwise) => node("gte", value, then, otherwise),
  };
};

export interface TargetRuleBuilder {
  is(query: TypeQuery): TargetRuleBuilder;
  chance(oneIn: ChanceInput): TargetRuleBuilder;
  then(actions: readonly ProgramNode[]): ProgramNode;
  swap(): ProgramNode;
  move(leaving?: ElementInput): ProgramNode;
  mutate(element: ElementInput, stateOverrides?: Record<string, number>): ProgramNode;
  destroy(): ProgramNode;
  write(field: string, value: number, mode?: StateWriteMode): ProgramNode;
}

function createTargetRuleBuilder(indexes: readonly number[], query?: TypeQuery, oneIn?: ChanceInput): TargetRuleBuilder {
  const complete = (actions: readonly ProgramNode[]): ProgramNode =>
    selectRandom(indexes, oneIn === undefined ? actions : [chance(oneIn, actions)], query);

  return {
    is(nextQuery: TypeQuery): TargetRuleBuilder {
      return createTargetRuleBuilder(indexes, nextQuery, oneIn);
    },
    chance(nextOneIn: ChanceInput): TargetRuleBuilder {
      return createTargetRuleBuilder(indexes, query, nextOneIn);
    },
    then: complete,
    swap(): ProgramNode {
      return complete([swapTarget()]);
    },
    move(leaving?: ElementInput): ProgramNode {
      return complete([moveTarget(leaving)]);
    },
    mutate(element: ElementInput, stateOverrides?: Record<string, number>): ProgramNode {
      return complete([mutateTarget(element, stateOverrides)]);
    },
    destroy(): ProgramNode {
      return complete([destroyTarget()]);
    },
    write(field: string, value: number, mode: StateWriteMode = "set"): ProgramNode {
      return complete([writeTarget(field, value, mode)]);
    },
  };
}

export const targetAny = (indexes: readonly number[]): TargetRuleBuilder => createTargetRuleBuilder(indexes);
export const target = (index: number): TargetRuleBuilder => createTargetRuleBuilder([index]);

type CompiledNode = (runtime: RuntimeContext, cell: number, target: number) => boolean;
type CompiledMatcher = (type: number, bits: number) => boolean;
type CompiledChance = (runtime: RuntimeContext, cell: number) => number;

function compileMatcher(registry: ElementRegistry, query: TypeQuery | undefined): CompiledMatcher {
  if (query === undefined) return () => true;

  if (typeof query === "string") {
    const exactType = registry.typeIdForName(query);
    const bit = registry.bitForClassification(query);
    if (exactType !== undefined) return (type, bits) => type === exactType || (bits & bit) !== 0;
    return (_type, bits) => (bits & bit) !== 0;
  }

  if (typeof query === "number") {
    return (type) => type === query;
  }

  if (Array.isArray(query)) {
    const matchers = query.map((item) => compileMatcher(registry, item));
    return (type, bits) => {
      for (let i = 0; i < matchers.length; i++) if (matchers[i](type, bits)) return true;
      return false;
    };
  }

  const exactType = registry.resolveType(query as ElementDefinition);
  return (type) => type === exactType;
}

function chooseTarget(runtime: RuntimeContext, center: number, indexes: readonly number[] | Int32Array, matcher: CompiledMatcher): number {
  const grid = runtime.grid;
  const arrays = grid.arrays;
  const valid = arrays.valid;
  const classBits = arrays.classBits;
  const types = arrays.types;
  const offsets = grid.windowCellOffsets;

  if (indexes.length === 1) {
    const only = center + offsets[indexes[0]];
    return valid[only] === 1 && matcher(types[only], classBits[only]) ? indexes[0] : -1;
  }

  if (indexes.length <= 4) {
    let candidateCount = 0;
    for (let i = 0; i < indexes.length; i++) {
      const cell = center + offsets[indexes[i]];
      if (valid[cell] === 1 && matcher(types[cell], classBits[cell])) candidateCount++;
    }
    if (candidateCount === 0) return -1;

    let wanted = runtime.random.below(candidateCount);
    for (let i = 0; i < indexes.length; i++) {
      const index = indexes[i];
      const cell = center + offsets[index];
      if (valid[cell] !== 1 || !matcher(types[cell], classBits[cell])) continue;
      if (wanted-- === 0) return index;
    }
    return -1;
  }

  let candidateCount = 0;
  let chosen = -1;
  for (let i = 0; i < indexes.length; i++) {
    const index = indexes[i];
    const cell = center + offsets[index];
    if (valid[cell] !== 1 || !matcher(types[cell], classBits[cell])) continue;
    candidateCount++;
    if (runtime.random.nextFloat() < 1 / candidateCount) chosen = index;
  }
  return chosen;
}

function stateSlot(schema: StateSchemaInput | undefined, field: string): number {
  if (!schema || !(field in schema)) throw new Error(`Program chance references undeclared self state field: ${field}`);
  return Object.keys(schema).indexOf(field);
}

function compileChance(input: ChanceInput, owner?: ElementDefinition): CompiledChance {
  if (typeof input === "number") return () => input;
  const slot = stateSlot(owner?.state, input.selfState);
  return (runtime, cell) => runtime.grid.arrays.state[cell * runtime.grid.stateStride + slot];
}

function writeStateValue(runtime: RuntimeContext, cell: number, slot: number, value: number, mode: StateWriteMode = "set"): void {
  const index = cell * runtime.grid.stateStride + slot;
  const current = runtime.grid.arrays.state[index];
  switch (mode) {
    case "add":
      runtime.grid.arrays.state[index] = current + value;
      return;
    case "subtract":
      runtime.grid.arrays.state[index] = current - value;
      return;
    case "multiply":
      runtime.grid.arrays.state[index] = current * value;
      return;
    case "divide":
      runtime.grid.arrays.state[index] = current / value;
      return;
    default:
      runtime.grid.arrays.state[index] = value;
  }
}

function compareState(left: number, comparison: StateComparison, right: number): boolean {
  switch (comparison) {
    case "eq":
      return left === right;
    case "ne":
      return left !== right;
    case "lt":
      return left < right;
    case "lte":
      return left <= right;
    case "gt":
      return left > right;
    case "gte":
      return left >= right;
  }
}

function compileProgramNodes(registry: ElementRegistry, nodes: readonly ProgramNode[], owner?: ElementDefinition): CompiledNode[] {
  return nodes.map((node): CompiledNode => {
    switch (node.op) {
      case "swap-any": {
        const matcher = compileMatcher(registry, node.query);
        const indexes = Int32Array.from(node.indexes);
        const chanceValue = node.chance ?? 1;
        return (runtime, cell) => {
          if (chanceValue !== 1 && !runtime.random.oneIn(chanceValue)) return false;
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
        const chanceValue = node.chance ?? 1;
        const leavingId = registry.resolveType(node.leaving);
        return (runtime, cell) => {
          if (chanceValue !== 1 && !runtime.random.oneIn(chanceValue)) return false;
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
        const thenNodes = compileProgramNodes(registry, node.then, owner);
        const elseNodes = compileProgramNodes(registry, node.else ?? [], owner);
        return (runtime, cell, target) => {
          const branch = matcher(runtime.grid.arrays.types[cell], runtime.grid.arrays.classBits[cell]) ? thenNodes : elseNodes;
          return runCompiledNodes(branch, runtime, cell, target);
        };
      }

      case "destroy-self": {
        return (runtime, cell) => {
          writeType(runtime.grid, runtime.registry.elements, cell, runtime.registry.emptyId);
          return true;
        };
      }

      case "select-random": {
        const matcher = compileMatcher(registry, node.query);
        const indexes = Int32Array.from(node.indexes);
        const thenNodes = compileProgramNodes(registry, node.then, owner);
        return (runtime, cell) => {
          const targetIndex = chooseTarget(runtime, cell, indexes, matcher);
          if (targetIndex < 0) return false;
          const target = runtime.grid.windowCell(cell, targetIndex);
          return runCompiledNodes(thenNodes, runtime, cell, target);
        };
      }

      case "if-target": {
        const matcher = compileMatcher(registry, node.query);
        const thenNodes = compileProgramNodes(registry, node.then, owner);
        const elseNodes = compileProgramNodes(registry, node.else ?? [], owner);
        return (runtime, cell, target) => {
          if (target < 0) return runCompiledNodes(elseNodes, runtime, cell, target);
          const branch = matcher(runtime.grid.arrays.types[target], runtime.grid.arrays.classBits[target]) ? thenNodes : elseNodes;
          return runCompiledNodes(branch, runtime, cell, target);
        };
      }

      case "chance": {
        const compiledChance = compileChance(node.oneIn, owner);
        const thenNodes = compileProgramNodes(registry, node.then, owner);
        return (runtime, cell, target) => {
          if (!runtime.random.oneIn(compiledChance(runtime, cell))) return false;
          return thenNodes.length ? runCompiledNodes(thenNodes, runtime, cell, target) : true;
        };
      }

      case "swap-target": {
        return (runtime, cell, target) => {
          if (target < 0 || target === cell || !runtime.grid.isValidCell(target)) return false;
          swapCells(runtime.grid, runtime.registry.elements, cell, target);
          return true;
        };
      }

      case "move-target": {
        const leavingId = registry.resolveType(node.leaving);
        return (runtime, cell, target) => {
          if (target < 0 || target === cell || !runtime.grid.isValidCell(target)) return false;
          copyCell(runtime.grid, runtime.registry.elements, cell, target);
          writeType(runtime.grid, runtime.registry.elements, cell, leavingId);
          return true;
        };
      }

      case "mutate-target": {
        const elementId = registry.resolveType(node.element);
        return (runtime, _cell, target) => {
          if (target < 0 || !runtime.grid.isValidCell(target)) return false;
          writeType(runtime.grid, runtime.registry.elements, target, elementId, node.stateOverrides);
          return true;
        };
      }

      case "destroy-target": {
        return (runtime, _cell, target) => {
          if (target < 0 || !runtime.grid.isValidCell(target)) return false;
          writeType(runtime.grid, runtime.registry.elements, target, runtime.registry.emptyId);
          return true;
        };
      }

      case "write-self-state": {
        const slot = stateSlot(owner?.state, node.field);
        return (runtime, cell) => {
          writeStateValue(runtime, cell, slot, node.value, node.mode);
          return true;
        };
      }

      case "write-target-state": {
        return (runtime, _cell, target) => {
          if (target < 0 || !runtime.grid.isValidCell(target)) return false;
          const type = runtime.grid.arrays.types[target];
          const slot = runtime.registry.elements[type]?.stateSlots[node.field];
          if (slot === undefined) return false;
          writeStateValue(runtime, target, slot, node.value, node.mode);
          return true;
        };
      }

      case "sequence": {
        const steps = compileProgramNodes(registry, node.steps, owner);
        return (runtime, cell, target) => {
          let changed = false;
          for (let index = 0; index < steps.length; index++) {
            changed = steps[index](runtime, cell, target) || changed;
          }
          return changed;
        };
      }

      case "if-neighbor-count": {
        const matcher = compileMatcher(registry, node.query);
        const indexes = Int32Array.from(node.indexes);
        const thenNodes = compileProgramNodes(registry, node.then, owner);
        const elseNodes = compileProgramNodes(registry, node.else ?? [], owner);
        return (runtime, cell, target) => {
          const arrays = runtime.grid.arrays;
          let count = 0;
          for (let index = 0; index < indexes.length; index++) {
            const neighbor = cell + runtime.grid.windowCellOffsets[indexes[index]];
            if (arrays.valid[neighbor] !== 1) continue;
            if (matcher(arrays.types[neighbor], arrays.classBits[neighbor])) count++;
          }
          const branch = compareState(count, node.comparison, node.value) ? thenNodes : elseNodes;
          return runCompiledNodes(branch, runtime, cell, target);
        };
      }

      case "if-self-state": {
        const slot = stateSlot(owner?.state, node.field);
        const thenNodes = compileProgramNodes(registry, node.then, owner);
        const elseNodes = compileProgramNodes(registry, node.else ?? [], owner);
        return (runtime, cell, target) => {
          const value = runtime.grid.arrays.state[cell * runtime.grid.stateStride + slot];
          const branch = compareState(value, node.comparison, node.value) ? thenNodes : elseNodes;
          return runCompiledNodes(branch, runtime, cell, target);
        };
      }
    }
  });
}

function runCompiledNodes(nodes: readonly CompiledNode[], runtime: RuntimeContext, cell: number, target: number): boolean {
  for (let i = 0; i < nodes.length; i++) {
    if (nodes[i](runtime, cell, target)) return true;
  }
  return false;
}

interface FastEmitContext {
  registry: ElementRegistry;
  owner: ElementDefinition | undefined;
  nextId: number;
  hoisted: string[];
  typeMetadataHoisted: boolean;
  nonselfTargets: Set<string>;
  assumeValid: boolean;
}

function fastNumberLiteral(value: number): string {
  if (Number.isNaN(value)) return "NaN";
  if (Object.is(value, -0)) return "-0";
  if (value === Infinity) return "Infinity";
  if (value === -Infinity) return "-Infinity";
  return String(value);
}

function fastIndexesSupported(indexes: readonly number[]): boolean {
  return indexes.length > 0 && indexes.every((index) => Number.isInteger(index) && index >= 0 && index < 41);
}

function fastNodeSupported(node: ProgramNode): boolean {
  switch (node.op) {
    case "swap-any":
    case "move-any":
      return fastIndexesSupported(node.indexes);
    case "select-random":
      return fastIndexesSupported(node.indexes) && node.then.every(fastNodeSupported);
    case "chance":
      return node.then.every(fastNodeSupported);
    case "if-self":
    case "if-target":
    case "if-self-state":
      return node.then.every(fastNodeSupported) && (node.else ?? []).every(fastNodeSupported);
    case "if-neighbor-count":
      return fastIndexesSupported(node.indexes) && node.then.every(fastNodeSupported) && (node.else ?? []).every(fastNodeSupported);
    case "sequence":
      return node.steps.every(fastNodeSupported);
    case "swap-target":
    case "move-target":
    case "destroy-target":
    case "destroy-self":
    case "write-self-state":
    case "write-target-state":
      return true;
    case "mutate-target":
      return Object.values(node.stateOverrides ?? {}).every((value) => typeof value === "number");
    default:
      return false;
  }
}

function fastMatcherExpression(registry: ElementRegistry, query: TypeQuery | undefined, cellExpression: string): string {
  if (query === undefined) return "true";
  if (typeof query === "string") {
    const exactType = registry.typeIdForName(query);
    const classificationTest = `(classBits[${cellExpression}] & ${registry.bitForClassification(query)}) !== 0`;
    if (exactType !== undefined) return `(types[${cellExpression}] === ${exactType} || ${classificationTest})`;
    return classificationTest;
  }
  if (typeof query === "number") return `types[${cellExpression}] === ${query}`;
  if (Array.isArray(query)) {
    if (query.length === 0) return "false";
    return `(${query.map((part) => fastMatcherExpression(registry, part, cellExpression)).join(" || ")})`;
  }
  return `types[${cellExpression}] === ${registry.resolveType(query as ElementDefinition)}`;
}

function indentFastSource(source: string, prefix: string): string {
  return source.split("\n").map((line) => line.length > 0 ? prefix + line : line).join("\n");
}

function fastWindowCellExpression(centerExpression: string, index: number): string {
  const offset = WINDOW_OFFSETS[index];
  if (!offset) return `${centerExpression} + offsets[${index}]`;
  let expression = centerExpression;
  if (offset.y !== 0) {
    const magnitude = Math.abs(offset.y);
    const width = magnitude === 1 ? "paddedWidth" : `${magnitude} * paddedWidth`;
    expression += offset.y > 0 ? ` + ${width}` : ` - ${width}`;
  }
  if (offset.x !== 0) {
    const magnitude = Math.abs(offset.x);
    expression += offset.x > 0 ? ` + ${magnitude}` : ` - ${magnitude}`;
  }
  return expression;
}

function emitFastChain(nodes: readonly ProgramNode[], context: FastEmitContext, targetVariable: string): string {
  return nodes.map((node, index) => {
    const emitted = emitFastNode(node, context, targetVariable);
    if (index === 0) return emitted;
    return `if (!changed) {\n${indentFastSource(emitted, "  ")}\n}`;
  }).join("\n");
}

function fastChanceExpression(input: ChanceInput, context: FastEmitContext): string {
  if (typeof input === "number") return fastNumberLiteral(input);
  return `state[cell * stateStride + ${stateSlot(context.owner?.state, input.selfState)}]`;
}

function emitFastChooseTarget(
  indexes: readonly number[],
  query: TypeQuery | undefined,
  context: FastEmitContext,
  emitBody: (selectedTargetVariable: string) => string
): string {
  const id = context.nextId++;
  const targetIndexVariable = `targetIndex${id}`;
  const candidateVariable = `candidate${id}`;
  const countVariable = `candidateCount${id}`;
  const iterationVariable = `index${id}`;
  const selectedTargetVariable = `targetCell${id}`;
  if (!indexes.includes(0)) context.nonselfTargets.add(selectedTargetVariable);
  const matcher = (cellExpression: string) => fastMatcherExpression(context.registry, query, cellExpression);
  const body = indentFastSource(emitBody(selectedTargetVariable), "    ");

  if (indexes.length === 1) {
    const validGuard = context.assumeValid ? "" : `valid[${selectedTargetVariable}] === 1 && `;
    return `{
  const ${selectedTargetVariable} = ${fastWindowCellExpression("cell", indexes[0])};
  if (${validGuard}(${matcher(selectedTargetVariable)})) {
${body}
  }
}`;
  }

  const indexesVariable = `indexes${id}`;

  if (indexes.length <= 4) {
    const candidateVariables = indexes.map((_, position) => `${candidateVariable}_${position}`);
    const declarations = indexes.map((index, position) =>
      `  const ${candidateVariables[position]} = ${fastWindowCellExpression("cell", index)};`
    ).join("\n");
    const counts = indexes.map((_, position) =>
      `  if (${context.assumeValid ? "" : `valid[${candidateVariables[position]}] === 1 && `}(${matcher(candidateVariables[position])})) {
    ${countVariable}++;
    matchMask${id} |= ${1 << position};
  }`
    ).join("\n");
    const selections = indexes.map((_, position) =>
      `    if ((matchMask${id} & ${1 << position}) !== 0 && wanted${id}-- === 0) ${selectedTargetVariable} = ${candidateVariables[position]};`
    ).join("\n");
    return `{
  let ${selectedTargetVariable} = -1;
  let ${countVariable} = 0;
  let matchMask${id} = 0;
${declarations}
${counts}
  if (${countVariable} > 0) {
    let wanted${id} = random.below(${countVariable});
${selections}
  }
  if (${selectedTargetVariable} >= 0) {
${body}
  }
}`;
  }

  context.hoisted.push(`const ${indexesVariable} = Int32Array.from(${JSON.stringify([...indexes])});`);
  return `{
  let ${targetIndexVariable} = -1;
  let ${countVariable} = 0;
  for (let ${iterationVariable} = 0; ${iterationVariable} < ${indexesVariable}.length; ${iterationVariable}++) {
    const ${candidateVariable} = cell + offsets[${indexesVariable}[${iterationVariable}]];
    if (${context.assumeValid ? "" : `valid[${candidateVariable}] !== 1 || `}!(${matcher(candidateVariable)})) continue;
    ${countVariable}++;
    if (random.nextFloat() < 1 / ${countVariable}) ${targetIndexVariable} = ${indexesVariable}[${iterationVariable}];
  }
  if (${targetIndexVariable} >= 0) {
    const ${selectedTargetVariable} = cell + offsets[${targetIndexVariable}];
${body}
  }
}`;
}

function emitFastSelectRandom(
  node: SelectRandomNode,
  context: FastEmitContext
): string {
  return emitFastChooseTarget(node.indexes, node.query, context, (selectedTargetVariable) =>
    emitFastChain(node.then, context, selectedTargetVariable)
  );
}

function fastComparisonExpression(leftExpression: string, comparison: StateComparison, right: number): string {
  const operators: Record<StateComparison, string> = {
    eq: "===",
    ne: "!==",
    lt: "<",
    lte: "<=",
    gt: ">",
    gte: ">=",
  };
  return `${leftExpression} ${operators[comparison]} ${fastNumberLiteral(right)}`;
}

function fastStateWriteStatement(accessExpression: string, value: number, mode: StateWriteMode = "set"): string {
  const literal = fastNumberLiteral(value);
  switch (mode) {
    case "add":
      return `${accessExpression} += ${literal};`;
    case "subtract":
      return `${accessExpression} -= ${literal};`;
    case "multiply":
      return `${accessExpression} *= ${literal};`;
    case "divide":
      return `${accessExpression} /= ${literal};`;
    default:
      return `${accessExpression} = ${literal};`;
  }
}

function fastTargetStateSlots(registry: ElementRegistry, field: string): number[] {
  const slots: number[] = [];
  for (let type = 0; ; type++) {
    const definition = registry.definitionForType(type);
    if (!definition) break;
    const schema = definition.state;
    slots.push(schema && field in schema ? Object.keys(schema).indexOf(field) : -1);
  }
  return slots;
}

function fastDefinitionStateEntries(definition: ElementDefinition): { slot: number; value: number }[] {
  const schema = definition.state ?? {};
  return Object.keys(schema).map((field, slot) => {
    const spec = schema[field];
    return { slot, value: typeof spec === "number" ? spec : spec.defaultValue };
  });
}

function fastDefinitionInitialClassBits(registry: ElementRegistry, definition: ElementDefinition): number {
  let bits = 0;
  for (const classification of definition.classes ?? []) bits |= registry.bitForClassification(classification);
  return bits >>> 0;
}

function fastDefinitionDormant(definition: ElementDefinition): boolean {
  return definition.dormant ?? (!definition.behavior && !definition.kernel && !definition.program);
}

function emitFastWriteType(
  context: FastEmitContext,
  cellExpression: string,
  typeId: number,
  stateOverrides?: Record<string, number>
): string {
  const definition = context.registry.definitionForType(typeId);
  if (!definition) throw new Error(`Unknown fast write element type: ${typeId}`);
  const schema = definition.state ?? {};
  const lines = [
    `types[${cellExpression}] = ${typeId};`,
    `ages[${cellExpression}] = 0;`,
    `colors[${cellExpression}] = ${(definition.color ?? 0xffffff) >>> 0};`,
    `classBits[${cellExpression}] = ${fastDefinitionInitialClassBits(context.registry, definition)};`,
    `if (trackActive) grid.setActive(${cellExpression}, ${fastDefinitionDormant(definition) ? "false" : "true"});`,
  ];

  for (const { slot, value } of fastDefinitionStateEntries(definition)) {
    lines.push(`state[${cellExpression} * stateStride + ${slot}] = ${fastNumberLiteral(value)};`);
  }
  for (const [field, value] of Object.entries(stateOverrides ?? {})) {
    if (!(field in schema)) continue;
    const slot = Object.keys(schema).indexOf(field);
    lines.push(`state[${cellExpression} * stateStride + ${slot}] = ${fastNumberLiteral(value)};`);
  }
  return lines.join("\n");
}

function hoistFastTypeMetadata(context: FastEmitContext): void {
  if (context.typeMetadataHoisted) return;
  const stateWidths: number[] = [];
  const dormantTypes: number[] = [];
  for (let type = 0; ; type++) {
    const definition = context.registry.definitionForType(type);
    if (!definition) break;
    stateWidths.push(Object.keys(definition.state ?? {}).length);
    dormantTypes.push(fastDefinitionDormant(definition) ? 1 : 0);
  }
  context.hoisted.push(`const fastStateWidths = Uint8Array.from(${JSON.stringify(stateWidths)});`);
  context.hoisted.push(`const fastDormantTypes = Uint8Array.from(${JSON.stringify(dormantTypes)});`);
  context.typeMetadataHoisted = true;
}

function fastRegistryAllStateless(registry: ElementRegistry): boolean {
  for (let type = 0; ; type++) {
    const definition = registry.definitionForType(type);
    if (!definition) break;
    if (Object.keys(definition.state ?? {}).length > 0) return false;
  }
  return true;
}

function emitFastSwapCells(context: FastEmitContext, targetExpression: string): string {
  hoistFastTypeMetadata(context);
  const id = context.nextId++;
  const typeA = `swapTypeA${id}`;
  const typeB = `swapTypeB${id}`;
  const temporary = `swapTemporary${id}`;
  const cellActive = `swapCellActive${id}`;
  const targetActive = `swapTargetActive${id}`;
  const statelessSwap = `types[cell] = ${typeB};
types[${targetExpression}] = ${typeA};
let ${temporary} = ages[cell];
ages[cell] = ages[${targetExpression}];
ages[${targetExpression}] = ${temporary};
${temporary} = colors[cell];
colors[cell] = colors[${targetExpression}];
colors[${targetExpression}] = ${temporary};
${temporary} = classBits[cell];
classBits[cell] = classBits[${targetExpression}];
classBits[${targetExpression}] = ${temporary};
if (trackActive) {
  const ${cellActive} = fastDormantTypes[${typeB}] === 0;
  const ${targetActive} = fastDormantTypes[${typeA}] === 0;
  if (${cellActive} !== ${targetActive}) {
    grid.setActive(cell, ${cellActive});
    grid.setActive(${targetExpression}, ${targetActive});
  }
}`;
  const declarations = `const ${typeA} = types[cell];
  const ${typeB} = types[${targetExpression}];`;

  if (fastRegistryAllStateless(context.registry)) {
    return `{
  ${declarations}
${indentFastSource(statelessSwap, "  ")}
}`;
  }

  return `{
  ${declarations}
  if ((fastStateWidths[${typeA}] | fastStateWidths[${typeB}]) === 0) {
${indentFastSource(statelessSwap, "    ")}
  } else {
    swapCells(grid, elements, cell, ${targetExpression});
  }
}`;
}

function emitFastMoveCells(context: FastEmitContext, targetExpression: string, leavingType: number): string {
  hoistFastTypeMetadata(context);
  const id = context.nextId++;
  const sourceType = `moveSourceType${id}`;
  const statelessCopy = `types[${targetExpression}] = ${sourceType};
ages[${targetExpression}] = ages[cell];
colors[${targetExpression}] = colors[cell];
classBits[${targetExpression}] = classBits[cell];
if (trackActive) grid.setActive(${targetExpression}, fastDormantTypes[${sourceType}] === 0);`;
  const writeLeaving = indentFastSource(emitFastWriteType(context, "cell", leavingType), "  ");

  if (fastRegistryAllStateless(context.registry)) {
    return `{
  const ${sourceType} = types[cell];
${indentFastSource(statelessCopy, "  ")}
${writeLeaving}
}`;
  }

  return `{
  const ${sourceType} = types[cell];
  if (fastStateWidths[${sourceType}] === 0) {
${indentFastSource(statelessCopy, "    ")}
  } else {
    copyCell(grid, elements, cell, ${targetExpression});
  }
${writeLeaving}
}`;
}

function fastTargetIsBound(targetVariable: string): boolean {
  return targetVariable !== "rootTarget";
}

function fastTargetIsNonself(context: FastEmitContext, targetVariable: string): boolean {
  return context.nonselfTargets.has(targetVariable);
}

function emitFastAggregate(node: SwapAnyNode | MoveAnyNode, context: FastEmitContext): string {
  const emitted = emitFastChooseTarget(node.indexes, node.query, context, (selectedTargetVariable) => {
    if (node.op === "swap-any") {
      return `${emitFastSwapCells(context, selectedTargetVariable)}
changed = true;`;
    }
    const leavingType = context.registry.resolveType(node.leaving);
    return `${emitFastMoveCells(context, selectedTargetVariable, leavingType)}
changed = true;`;
  });
  const chanceValue = node.chance ?? 1;
  if (chanceValue === 1) return emitted;
  return `if (random.oneIn(${fastNumberLiteral(chanceValue)})) {
${indentFastSource(emitted, "  ")}
}`;
}

function emitFastSequence(node: SequenceNode, context: FastEmitContext, targetVariable: string): string {
  const id = context.nextId++;
  const sequenceChangedVariable = `sequenceChanged${id}`;
  const steps = node.steps.map((step) => {
    const emitted = emitFastNode(step, context, targetVariable);
    return `  {
    let changed = false;
${indentFastSource(emitted, "    ")}
    if (changed) ${sequenceChangedVariable} = true;
  }`;
  }).join("\n");
  return `{
  let ${sequenceChangedVariable} = false;
${steps}
  if (${sequenceChangedVariable}) changed = true;
}`;
}

function emitFastNeighborCount(node: IfNeighborCountNode, context: FastEmitContext, targetVariable: string): string {
  const id = context.nextId++;
  const countVariable = `neighborCount${id}`;
  const matcher = (cellExpression: string) => fastMatcherExpression(context.registry, node.query, cellExpression);
  let countingSource: string;

  if (node.indexes.length <= 4) {
    countingSource = node.indexes.map((index, position) => {
      const neighborVariable = `neighbor${id}_${position}`;
      return `  const ${neighborVariable} = ${fastWindowCellExpression("cell", index)};
  if (${context.assumeValid ? "" : `valid[${neighborVariable}] === 1 && `}(${matcher(neighborVariable)})) ${countVariable}++;`;
    }).join("\n");
  } else {
    const indexesVariable = `neighborIndexes${id}`;
    const iterationVariable = `neighborIndex${id}`;
    const neighborVariable = `neighbor${id}`;
    context.hoisted.push(`const ${indexesVariable} = Int32Array.from(${JSON.stringify([...node.indexes])});`);
    countingSource = `  for (let ${iterationVariable} = 0; ${iterationVariable} < ${indexesVariable}.length; ${iterationVariable}++) {
    const ${neighborVariable} = cell + offsets[${indexesVariable}[${iterationVariable}]];
    if (${context.assumeValid ? "" : `valid[${neighborVariable}] === 1 && `}(${matcher(neighborVariable)})) ${countVariable}++;
  }`;
  }

  const thenBody = emitFastChain(node.then, context, targetVariable);
  const elseNodes = node.else ?? [];
  const elseBody = elseNodes.length > 0 ? emitFastChain(elseNodes, context, targetVariable) : "";
  const elseSource = elseBody.length > 0 ? ` else {
${indentFastSource(elseBody, "    ")}
  }` : "";
  return `{
  let ${countVariable} = 0;
${countingSource}
  if (${fastComparisonExpression(countVariable, node.comparison, node.value)}) {
${indentFastSource(thenBody, "    ")}
  }${elseSource}
}`;
}

function emitFastNode(node: ProgramNode, context: FastEmitContext, targetVariable: string): string {
  switch (node.op) {
    case "swap-any":
    case "move-any":
      return emitFastAggregate(node, context);
    case "select-random":
      return emitFastSelectRandom(node, context);
    case "destroy-self":
      return `${emitFastWriteType(context, "cell", context.registry.emptyId)}
changed = true;`;
    case "write-self-state": {
      const slot = stateSlot(context.owner?.state, node.field);
      return `${fastStateWriteStatement(`state[cell * stateStride + ${slot}]`, node.value, node.mode)}
changed = true;`;
    }
    case "write-target-state": {
      const id = context.nextId++;
      const slotsVariable = `targetStateSlots${id}`;
      const slotVariable = `targetStateSlot${id}`;
      context.hoisted.push(`const ${slotsVariable} = Int32Array.from(${JSON.stringify(fastTargetStateSlots(context.registry, node.field))});`);
      const access = `state[${targetVariable} * stateStride + ${slotVariable}]`;
      const writeBody = `const ${slotVariable} = ${slotsVariable}[types[${targetVariable}]];
if (${slotVariable} >= 0) {
  ${fastStateWriteStatement(access, node.value, node.mode)}
  changed = true;
}`;
      if (fastTargetIsBound(targetVariable)) return writeBody;
      return `if (${targetVariable} >= 0 && valid[${targetVariable}] === 1) {
${indentFastSource(writeBody, "  ")}
}`;
    }
    case "if-self-state": {
      const slot = stateSlot(context.owner?.state, node.field);
      const thenBody = emitFastChain(node.then, context, targetVariable);
      const elseNodes = node.else ?? [];
      const elseBody = elseNodes.length > 0 ? emitFastChain(elseNodes, context, targetVariable) : "";
      const elseSource = elseBody.length > 0 ? ` else {
${indentFastSource(elseBody, "  ")}
}` : "";
      return `if (${fastComparisonExpression(`state[cell * stateStride + ${slot}]`, node.comparison, node.value)}) {
${indentFastSource(thenBody, "  ")}
}${elseSource}`;
    }
    case "if-neighbor-count":
      return emitFastNeighborCount(node, context, targetVariable);
    case "sequence":
      return emitFastSequence(node, context, targetVariable);
    case "chance": {
      const body = node.then.length === 0 ? "changed = true;" : emitFastChain(node.then, context, targetVariable);
      return `if (random.oneIn(${fastChanceExpression(node.oneIn, context)})) {\n${indentFastSource(body, "  ")}\n}`;
    }
    case "if-self": {
      const thenBody = emitFastChain(node.then, context, targetVariable);
      const elseNodes = node.else ?? [];
      const elseBody = elseNodes.length > 0 ? emitFastChain(elseNodes, context, targetVariable) : "";
      const elseSource = elseBody.length > 0 ? ` else {\n${indentFastSource(elseBody, "  ")}\n}` : "";
      return `if (${fastMatcherExpression(context.registry, node.query, "cell")}) {\n${indentFastSource(thenBody, "  ")}\n}${elseSource}`;
    }
    case "if-target": {
      const thenBody = emitFastChain(node.then, context, targetVariable);
      const elseNodes = node.else ?? [];
      const elseBody = elseNodes.length > 0 ? emitFastChain(elseNodes, context, targetVariable) : "";
      const elseSource = elseBody.length > 0 ? ` else {\n${indentFastSource(elseBody, "  ")}\n}` : "";
      const targetCondition = fastTargetIsBound(targetVariable)
        ? `(${fastMatcherExpression(context.registry, node.query, targetVariable)})`
        : `${targetVariable} >= 0 && (${fastMatcherExpression(context.registry, node.query, targetVariable)})`;
      return `if (${targetCondition}) {\n${indentFastSource(thenBody, "  ")}\n}${elseSource}`;
    }
    case "swap-target": {
      const swapBody = `${emitFastSwapCells(context, targetVariable)}
changed = true;`;
      if (fastTargetIsBound(targetVariable) && fastTargetIsNonself(context, targetVariable)) return swapBody;
      const guard = fastTargetIsBound(targetVariable)
        ? `if (${targetVariable} !== cell) {`
        : `if (${targetVariable} >= 0 && ${targetVariable} !== cell${context.assumeValid ? "" : ` && valid[${targetVariable}] === 1`}) {`;
      return `${guard}
${indentFastSource(swapBody, "  ")}
}`;
    }
    case "move-target": {
      const leavingType = context.registry.resolveType(node.leaving);
      const moveBody = `${emitFastMoveCells(context, targetVariable, leavingType)}
changed = true;`;
      if (fastTargetIsBound(targetVariable) && fastTargetIsNonself(context, targetVariable)) return moveBody;
      const guard = fastTargetIsBound(targetVariable)
        ? `if (${targetVariable} !== cell) {`
        : `if (${targetVariable} >= 0 && ${targetVariable} !== cell${context.assumeValid ? "" : ` && valid[${targetVariable}] === 1`}) {`;
      return `${guard}
${indentFastSource(moveBody, "  ")}
}`;
    }
    case "mutate-target": {
      const elementType = context.registry.resolveType(node.element);
      const mutateBody = `${emitFastWriteType(context, targetVariable, elementType, node.stateOverrides)}
changed = true;`;
      if (fastTargetIsBound(targetVariable)) return mutateBody;
      return `if (${targetVariable} >= 0 && valid[${targetVariable}] === 1) {
${indentFastSource(mutateBody, "  ")}
}`;
    }
    case "destroy-target": {
      const destroyBody = `${emitFastWriteType(context, targetVariable, context.registry.emptyId)}
changed = true;`;
      if (fastTargetIsBound(targetVariable)) return destroyBody;
      return `if (${targetVariable} >= 0 && valid[${targetVariable}] === 1) {
${indentFastSource(destroyBody, "  ")}
}`;
    }
  }
}

interface FastProgramResult {
  readonly kernel: ElementKernel;
  readonly usesValid: boolean;
}

function compileFastProgram(registry: ElementRegistry, nodes: readonly ProgramNode[], owner: ElementDefinition | undefined, assumeValid: boolean): FastProgramResult | undefined {
  if (!nodes.every(fastNodeSupported)) return undefined;

  try {
    const context: FastEmitContext = { registry, owner, nextId: 0, hoisted: [], typeMetadataHoisted: false, nonselfTargets: new Set(), assumeValid };
    const body = emitFastChain(nodes, context, "rootTarget");
    const uses = (name: string) => new RegExp(`\\b${name}\\b`).test(body);
    const declarations = [
      "const grid = runtime.grid;",
      "const arrays = grid.arrays;",
      ...(uses("types") ? ["const types = arrays.types;"] : []),
      ...(uses("classBits") ? ["const classBits = arrays.classBits;"] : []),
      ...(uses("ages") ? ["const ages = arrays.ages;"] : []),
      ...(uses("colors") ? ["const colors = arrays.colors;"] : []),
      ...(uses("valid") ? ["const valid = arrays.valid;"] : []),
      ...(uses("state") ? ["const state = arrays.state;"] : []),
      ...(uses("stateStride") ? ["const stateStride = grid.stateStride;"] : []),
      ...(uses("offsets") ? ["const offsets = grid.windowCellOffsets;"] : []),
      ...(uses("paddedWidth") ? ["const paddedWidth = grid.paddedWidth;"] : []),
      ...(uses("elements") ? ["const elements = runtime.registry.elements;"] : []),
      ...(uses("random") ? ["const random = runtime.random;"] : []),
      ...(uses("trackActive") ? ["const trackActive = grid.trackActive;"] : []),
      ...(uses("rootTarget") ? ["const rootTarget = -1;"] : []),
    ];
    const source = `"use strict";
${context.hoisted.join("\n")}
return function fastProgram(runtime, cell) {
${indentFastSource(declarations.join("\n"), "  ")}
  let changed = false;
${indentFastSource(body, "  ")}
};`;
    const factory = new Function("swapCells", "copyCell", "writeType", "emptyId", source) as (
      swap: typeof swapCells,
      copy: typeof copyCell,
      write: typeof writeType,
      emptyType: number
    ) => ElementKernel;
    return { kernel: factory(swapCells, copyCell, writeType, registry.emptyId), usesValid: uses("valid") };
  } catch {
    return undefined;
  }
}

export interface ProgramKernelVariants {
  readonly kernel: ElementKernel;
  readonly interiorKernel: ElementKernel;
}

export function compileProgramVariants(
  registry: ElementRegistry,
  program: ElementProgram,
  owner?: ElementDefinition,
  implementation: "auto" | "interpreted" = "auto"
): ProgramKernelVariants {
  if (implementation === "auto") {
    const fast = compileFastProgram(registry, program, owner, false);
    if (fast) {
      if (!fast.usesValid) return { kernel: fast.kernel, interiorKernel: fast.kernel };
      const interior = compileFastProgram(registry, program, owner, true);
      return { kernel: fast.kernel, interiorKernel: interior?.kernel ?? fast.kernel };
    }
  }
  const nodes = compileProgramNodes(registry, program, owner);
  const kernel: ElementKernel = (runtime, cell) => {
    runCompiledNodes(nodes, runtime, cell, -1);
  };
  return { kernel, interiorKernel: kernel };
}

export function compileProgram(
  registry: ElementRegistry,
  program: ElementProgram,
  owner?: ElementDefinition,
  implementation: "auto" | "interpreted" = "auto"
): ElementKernel {
  return compileProgramVariants(registry, program, owner, implementation).kernel;
}
