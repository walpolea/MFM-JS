import { ElementInput, TypeQuery } from "./definition";
import { copyCell, NumericGrid, swapCells, writeType } from "./grid";
import { ElementRegistry } from "./registry";
import { SeededRandom } from "./random";

export class AtomHandle {
  cell: number = 0;
  private runtime: RuntimeContext;

  constructor(runtime: RuntimeContext) {
    this.runtime = runtime;
  }

  reset(cell: number): void {
    this.cell = cell;
  }

  get type(): number {
    return this.runtime.grid.arrays.types[this.cell];
  }

  get typeName(): string {
    return this.runtime.registry.typeName(this.type);
  }

  get age(): number {
    return this.runtime.grid.arrays.ages[this.cell];
  }

  set age(value: number) {
    this.runtime.grid.arrays.ages[this.cell] = value >>> 0;
  }

  get color(): number {
    return this.runtime.grid.arrays.colors[this.cell];
  }

  set color(value: number) {
    this.runtime.grid.arrays.colors[this.cell] = value >>> 0;
  }

  read(field: string): number | undefined {
    const type = this.type;
    const slot = this.runtime.registry.elements[type]?.stateSlots[field];
    if (slot === undefined) return undefined;
    return this.runtime.grid.arrays.state[this.cell * this.runtime.grid.stateStride + slot];
  }

  write(field: string, value: number): void {
    const type = this.type;
    const slot = this.runtime.registry.elements[type]?.stateSlots[field];
    if (slot !== undefined) {
      this.runtime.grid.arrays.state[this.cell * this.runtime.grid.stateStride + slot] = value;
    }
  }

  is(query: TypeQuery): boolean {
    return this.runtime.registry.matches(this.runtime.grid.arrays.types[this.cell], this.runtime.grid.arrays.classBits[this.cell], query);
  }

  classifyAs(classification: string): void {
    this.runtime.grid.arrays.classBits[this.cell] |= this.runtime.registry.bitForClassification(classification);
  }

  declassify(classification: string): void {
    this.runtime.grid.arrays.classBits[this.cell] &= ~this.runtime.registry.bitForClassification(classification);
  }
}

export class EventWindowView {
  center: number = 0;
  private runtime: RuntimeContext;

  constructor(runtime: RuntimeContext) {
    this.runtime = runtime;
  }

  reset(center: number): void {
    this.center = center;
  }

  get random(): SeededRandom {
    return this.runtime.random;
  }

  cell(index: number): number {
    return this.center + this.runtime.grid.windowCellOffsets[index];
  }

  exists(index: number): boolean {
    return this.runtime.grid.isValidCell(this.cell(index));
  }

  type(index: number): number {
    const cell = this.cell(index);
    return this.runtime.grid.isValidCell(cell) ? this.runtime.grid.arrays.types[cell] : -1;
  }

  typeName(index: number): string {
    const type = this.type(index);
    return type >= 0 ? this.runtime.registry.typeName(type) : "OUT_OF_BOUNDS";
  }

  is(index: number, query: TypeQuery): boolean {
    const cell = this.cell(index);
    if (!this.runtime.grid.isValidCell(cell)) return false;
    return this.runtime.registry.matches(this.runtime.grid.arrays.types[cell], this.runtime.grid.arrays.classBits[cell], query);
  }

  selfIs(query: TypeQuery): boolean {
    return this.is(0, query);
  }

  any(indexes: readonly number[], query: TypeQuery): boolean {
    for (let i = 0; i < indexes.length; i++) if (this.is(indexes[i], query)) return true;
    return false;
  }

  all(indexes: readonly number[], query: TypeQuery): boolean {
    for (let i = 0; i < indexes.length; i++) if (!this.is(indexes[i], query)) return false;
    return true;
  }

  count(indexes: readonly number[], query?: TypeQuery): number {
    const grid = this.runtime.grid;
    const arrays = grid.arrays;
    const valid = arrays.valid;
    const classBits = arrays.classBits;
    const types = arrays.types;
    const offsets = grid.windowCellOffsets;
    const registry = this.runtime.registry;
    let total = 0;
    for (let i = 0; i < indexes.length; i++) {
      const cell = this.center + offsets[indexes[i]];
      if (valid[cell] !== 1) continue;
      if (query === undefined || registry.matches(types[cell], classBits[cell], query)) total++;
    }
    return total;
  }

  firstRandom(indexes: readonly number[], query?: TypeQuery): number {
    const grid = this.runtime.grid;
    const arrays = grid.arrays;
    const valid = arrays.valid;
    const classBits = arrays.classBits;
    const types = arrays.types;
    const offsets = grid.windowCellOffsets;
    const registry = this.runtime.registry;
    const center = this.center;

    if (indexes.length === 1) {
      const only = indexes[0];
      const onlyCell = center + offsets[only];
      if (valid[onlyCell] !== 1) return -1;
      if (query !== undefined && !registry.matches(types[onlyCell], classBits[onlyCell], query)) return -1;
      return only;
    }

    if (indexes.length <= 4) {
      let candidateCount = 0;
      for (let i = 0; i < indexes.length; i++) {
        const cell = center + offsets[indexes[i]];
        if (valid[cell] !== 1) continue;
        if (query !== undefined && !registry.matches(types[cell], classBits[cell], query)) continue;
        candidateCount++;
      }
      if (candidateCount === 0) return -1;

      let wanted = this.runtime.random.below(candidateCount);
      for (let i = 0; i < indexes.length; i++) {
        const index = indexes[i];
        const cell = center + offsets[index];
        if (valid[cell] !== 1) continue;
        if (query !== undefined && !registry.matches(types[cell], classBits[cell], query)) continue;
        if (wanted-- === 0) return index;
      }
      return -1;
    }

    let candidateCount = 0;
    let chosen = -1;

    for (let i = 0; i < indexes.length; i++) {
      const index = indexes[i];
      const cell = center + offsets[index];
      if (valid[cell] !== 1) continue;
      if (query !== undefined && !registry.matches(types[cell], classBits[cell], query)) continue;

      candidateCount++;
      if (this.runtime.random.nextFloat() < 1 / candidateCount) chosen = index;
    }

    return chosen;
  }

  filter(indexes: readonly number[], query?: TypeQuery, oneRandom: boolean = false): number[] {
    if (oneRandom) {
      const chosen = this.firstRandom(indexes, query);
      return chosen < 0 ? [] : [chosen];
    }

    const result: number[] = [];
    for (let i = 0; i < indexes.length; i++) {
      const index = indexes[i];
      const cell = this.cell(index);
      if (!this.runtime.grid.isValidCell(cell)) continue;
      if (query === undefined || this.runtime.registry.matches(this.runtime.grid.arrays.types[cell], this.runtime.grid.arrays.classBits[cell], query)) result.push(index);
    }
    return result;
  }

  randomOfType(indexes: readonly number[], query: TypeQuery): number {
    return this.firstRandom(indexes, query);
  }

  read(index: number, field: string): number | undefined {
    const cell = this.cell(index);
    if (!this.runtime.grid.isValidCell(cell)) return undefined;
    const type = this.runtime.grid.arrays.types[cell];
    const slot = this.runtime.registry.elements[type]?.stateSlots[field];
    if (slot === undefined) return undefined;
    return this.runtime.grid.arrays.state[cell * this.runtime.grid.stateStride + slot];
  }

  write(index: number, field: string, value: number): boolean {
    const cell = this.cell(index);
    if (!this.runtime.grid.isValidCell(cell)) return false;
    const type = this.runtime.grid.arrays.types[cell];
    const slot = this.runtime.registry.elements[type]?.stateSlots[field];
    if (slot === undefined) return false;
    this.runtime.grid.arrays.state[cell * this.runtime.grid.stateStride + slot] = value;
    return true;
  }

  swap(toIndex: number, fromIndex: number = 0): boolean {
    const from = this.cell(fromIndex);
    const to = this.cell(toIndex);
    if (from === to || !this.runtime.grid.isValidCell(from) || !this.runtime.grid.isValidCell(to)) return false;
    swapCells(this.runtime.grid, this.runtime.registry.elements, from, to);
    return true;
  }

  move(toIndex: number, leavingElement?: ElementInput, fromIndex: number = 0, leavingState?: Record<string, number>): boolean {
    const from = this.cell(fromIndex);
    const to = this.cell(toIndex);
    if (from === to || !this.runtime.grid.isValidCell(from) || !this.runtime.grid.isValidCell(to)) return false;

    copyCell(this.runtime.grid, this.runtime.registry.elements, from, to);
    const leavingId = this.runtime.registry.resolveType(leavingElement);
    writeType(this.runtime.grid, this.runtime.registry.elements, from, leavingId, leavingState);
    return true;
  }

  mutate(targetIndex: number, element: ElementInput, stateOverrides?: Record<string, number>): boolean {
    const target = this.cell(targetIndex);
    if (!this.runtime.grid.isValidCell(target)) return false;
    writeType(this.runtime.grid, this.runtime.registry.elements, target, this.runtime.registry.resolveType(element), stateOverrides);
    return true;
  }

  replace(targetIndex: number, element: ElementInput, stateOverrides?: Record<string, number>): boolean {
    return this.mutate(targetIndex, element, stateOverrides);
  }

  mutateMany(indexes: readonly number[], element: ElementInput, stateOverrides?: Record<string, number>): number {
    let changed = 0;
    for (const index of indexes) if (this.mutate(index, element, stateOverrides)) changed++;
    return changed;
  }

  destroy(targetIndex: number = 0): boolean {
    return this.mutate(targetIndex, this.runtime.registry.emptyId);
  }
}

export class RuntimeContext {
  readonly registry: ElementRegistry;
  readonly grid: NumericGrid;
  readonly random: SeededRandom;
  readonly self: AtomHandle;
  readonly ew: EventWindowView;

  constructor(registry: ElementRegistry, grid: NumericGrid, random: SeededRandom) {
    this.registry = registry;
    this.grid = grid;
    this.random = random;
    this.self = new AtomHandle(this);
    this.ew = new EventWindowView(this);
  }

  reset(cell: number): void {
    this.self.reset(cell);
    this.ew.reset(cell);
  }
}
