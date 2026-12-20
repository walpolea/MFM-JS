import { WINDOW_OFFSETS } from "./offsets";
import type { CompiledElement } from "./registry";
import type { SeededRandom } from "./random";

export interface GridArrays {
  types: Uint16Array;
  ages: Uint32Array;
  colors: Uint32Array;
  classBits: Uint32Array;
  state: Float64Array;
  valid: Uint8Array;
  activeCenters: Uint32Array;
  activeSlots: Int32Array;
}

const arrayBuffer = (byteLength: number, shared: boolean): ArrayBufferLike => {
  if (shared) {
    if (typeof SharedArrayBuffer === "undefined") {
      throw new Error("SharedArrayBuffer is required for parallel execution; serve the page with COOP/COEP isolation");
    }
    return new SharedArrayBuffer(byteLength);
  }
  return new ArrayBuffer(byteLength);
};

export function gridArraysAreShared(arrays: GridArrays): boolean {
  return typeof SharedArrayBuffer !== "undefined" && arrays.types.buffer instanceof SharedArrayBuffer;
}

export function createGridArrays(cellCount: number, stateStride: number, shared: boolean = false): GridArrays {
  return {
    types: new Uint16Array(arrayBuffer(cellCount * 2, shared)),
    ages: new Uint32Array(arrayBuffer(cellCount * 4, shared)),
    colors: new Uint32Array(arrayBuffer(cellCount * 4, shared)),
    classBits: new Uint32Array(arrayBuffer(cellCount * 4, shared)),
    state: new Float64Array(arrayBuffer(cellCount * stateStride * 8, shared)),
    valid: new Uint8Array(arrayBuffer(cellCount, shared)),
    activeCenters: new Uint32Array(cellCount),
    activeSlots: new Int32Array(cellCount),
  };
}

export class NumericGrid {
  readonly width: number;
  readonly height: number;
  readonly radius: number;
  readonly stateStride: number;
  readonly paddedWidth: number;
  readonly paddedHeight: number;
  readonly length: number;
  readonly centers: Uint32Array;
  readonly windowInterior: Uint8Array;
  readonly arrays: GridArrays;
  readonly windowCellOffsets: Int32Array;
  activeCount: number = 0;
  trackActive: boolean = true;
  private activeRegionRestricted: boolean = false;
  private activeRegionEpoch: number = 0;
  private activeRegionStamps?: Uint16Array;
  readonly storageBytes: number;
  readonly swapStateScratch: Float64Array;

  constructor(width: number, height: number, radius: number = 4, stateStride: number = 8, arrays?: GridArrays) {
    this.width = width;
    this.height = height;
    this.radius = radius;
    this.stateStride = stateStride;
    this.paddedWidth = width + radius * 2;
    this.paddedHeight = height + radius * 2;
    this.length = this.paddedWidth * this.paddedHeight;
    this.arrays = arrays ?? createGridArrays(this.length, stateStride);
    this.arrays.activeSlots.fill(-1);
    this.centers = new Uint32Array(width * height);
    this.swapStateScratch = new Float64Array(stateStride);

    this.windowInterior = new Uint8Array(this.length);
    let ordinal = 0;
    for (let y = 0; y < height; y++) {
      const interiorY = y >= radius && y < height - radius;
      for (let x = 0; x < width; x++) {
        const cell = this.coordinateToIndex(x, y);
        this.centers[ordinal++] = cell;
        this.arrays.valid[cell] = 1;
        if (interiorY && x >= radius && x < width - radius) this.windowInterior[cell] = 1;
      }
    }

    this.storageBytes = Object.values(this.arrays).reduce((sum, array) => sum + array.byteLength, 0) + this.centers.byteLength;
    this.windowCellOffsets = new Int32Array(WINDOW_OFFSETS.length);
    for (let i = 0; i < WINDOW_OFFSETS.length; i++) {
      const offset = WINDOW_OFFSETS[i];
      this.windowCellOffsets[i] = offset.y * this.paddedWidth + offset.x;
    }
  }

  coordinateToIndex(x: number, y: number): number {
    return (y + this.radius) * this.paddedWidth + x + this.radius;
  }

  indexToLogical(cell: number): { x: number; y: number } {
    const paddedX = cell % this.paddedWidth;
    const paddedY = Math.floor(cell / this.paddedWidth);
    return { x: paddedX - this.radius, y: paddedY - this.radius };
  }

  logicalOrdinal(x: number, y: number): number {
    return y * this.width + x;
  }

  randomCenter(random: SeededRandom): number {
    return this.centers[random.below(this.centers.length)];
  }

  randomActiveCenter(random: SeededRandom): number {
    return this.activeCount === 0 ? -1 : this.arrays.activeCenters[random.below(this.activeCount)];
  }

  setActiveCenterRegion(x0: number, y0: number, x1: number, y1: number): void {
    this.activeRegionStamps ??= new Uint16Array(this.length);
    this.activeRegionEpoch++;
    if (this.activeRegionEpoch > 0xffff) {
      this.activeRegionStamps.fill(0);
      this.activeRegionEpoch = 1;
    }
    this.activeRegionRestricted = true;
  }

  markActiveCenterCell(cell: number): void {
    if (this.activeRegionStamps) this.activeRegionStamps[cell] = this.activeRegionEpoch;
  }

  resetActiveCenterRegion(): void {
    this.activeRegionRestricted = false;
  }

  clearActiveCenters(): void {
    for (let index = 0; index < this.activeCount; index++) {
      this.arrays.activeSlots[this.arrays.activeCenters[index]] = -1;
    }
    this.activeCount = 0;
  }

  setActive(cell: number, active: boolean): void {
    if (!this.trackActive) return;
    const slots = this.arrays.activeSlots;
    const slot = slots[cell];

    if (active) {
      if (slot >= 0) return;
      const eligible =
        this.arrays.valid[cell] === 1 &&
        (!this.activeRegionRestricted || this.activeRegionStamps?.[cell] === this.activeRegionEpoch);
      if (!eligible) return;

      slots[cell] = this.activeCount;
      this.arrays.activeCenters[this.activeCount] = cell;
      this.activeCount++;
    } else if (slot >= 0) {
      const last = this.activeCount - 1;
      const lastCell = this.arrays.activeCenters[last];
      this.arrays.activeCenters[slot] = lastCell;
      slots[lastCell] = slot;
      slots[cell] = -1;
      this.activeCount = last;
    }
  }

  isActive(cell: number): boolean {
    return this.arrays.activeSlots[cell] >= 0;
  }

  windowCell(center: number, index: number): number {
    return center + this.windowCellOffsets[index];
  }

  isValidCell(cell: number): boolean {
    return this.arrays.valid[cell] === 1;
  }
}

export function writeType(
  grid: NumericGrid,
  elements: readonly CompiledElement[],
  cell: number,
  typeId: number,
  stateOverrides?: Record<string, number>
): void {
  const arrays = grid.arrays;
  const element = elements[typeId];
  arrays.types[cell] = typeId;
  arrays.ages[cell] = 0;
  arrays.colors[cell] = element.color >>> 0;
  arrays.classBits[cell] = element.initialClassBits;
  if (grid.trackActive) grid.setActive(cell, !element.dormant);

  const stride = grid.stateStride;
  const base = cell * stride;
  for (let slot = 0; slot < element.stateDefaults.length; slot++) {
    arrays.state[base + slot] = element.stateDefaults[slot];
  }

  if (stateOverrides) {
    for (const key of Object.keys(stateOverrides)) {
      const slot = element.stateSlots[key];
      if (slot !== undefined) arrays.state[base + slot] = stateOverrides[key];
    }
  }
}

export function copyCell(grid: NumericGrid, elements: readonly CompiledElement[], from: number, to: number): void {
  const arrays = grid.arrays;
  arrays.types[to] = arrays.types[from];
  arrays.ages[to] = arrays.ages[from];
  arrays.colors[to] = arrays.colors[from];
  arrays.classBits[to] = arrays.classBits[from];
  if (grid.trackActive) grid.setActive(to, !elements[arrays.types[to]].dormant);

  const stride = grid.stateStride;
  const width = elements[arrays.types[from]].stateWidth;
  if (width > 0) {
    const fromBase = from * stride;
    const toBase = to * stride;
    for (let slot = 0; slot < width; slot++) {
      arrays.state[toBase + slot] = arrays.state[fromBase + slot];
    }
  }
}

export function swapCells(grid: NumericGrid, elements: readonly CompiledElement[], a: number, b: number): void {
  const arrays = grid.arrays;
  const stride = grid.stateStride;
  const width = Math.max(elements[arrays.types[a]].stateWidth, elements[arrays.types[b]].stateWidth);
  if (width > 0) {
    const aBase = a * stride;
    const bBase = b * stride;
    const scratch = grid.swapStateScratch;

    for (let slot = 0; slot < width; slot++) scratch[slot] = arrays.state[aBase + slot];
    for (let slot = 0; slot < width; slot++) arrays.state[aBase + slot] = arrays.state[bBase + slot];
    for (let slot = 0; slot < width; slot++) arrays.state[bBase + slot] = scratch[slot];
  }

  const type = arrays.types[a];
  arrays.types[a] = arrays.types[b];
  arrays.types[b] = type;

  const age = arrays.ages[a];
  arrays.ages[a] = arrays.ages[b];
  arrays.ages[b] = age;

  const color = arrays.colors[a];
  arrays.colors[a] = arrays.colors[b];
  arrays.colors[b] = color;

  const classes = arrays.classBits[a];
  arrays.classBits[a] = arrays.classBits[b];
  arrays.classBits[b] = classes;

  if (grid.trackActive) {
    const aNowActive = !elements[arrays.types[a]].dormant;
    const bNowActive = !elements[arrays.types[b]].dormant;
    if (aNowActive !== bNowActive) {
      grid.setActive(a, aNowActive);
      grid.setActive(b, bNowActive);
    }
  }

}
