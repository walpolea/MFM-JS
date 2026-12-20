import { ElementDefinition, ElementInput } from "./definition";
import { createGridArrays, GridArrays, NumericGrid, writeType } from "./grid";
import { SeededRandom } from "./random";
import { ElementRegistry } from "./registry";
import { RuntimeContext } from "./runtime";

export interface RegionStepResult {
  readonly probes: number;
  readonly activeEvents: number;
}

export interface EngineOptions {
  width: number;
  height: number;
  elements: readonly ElementDefinition[];
  seed?: number;
  radius?: number;
  stateStride?: number;
  shared?: boolean;
  activeOnly?: boolean;
  skipDormant?: boolean;
  arrays?: GridArrays;
  initialize?: boolean;
}

export class Engine {
  readonly width: number;
  readonly height: number;
  readonly grid: NumericGrid;
  readonly registry: ElementRegistry;
  readonly random: SeededRandom;
  readonly runtime: RuntimeContext;
  readonly activeOnly: boolean;
  readonly skipDormant: boolean;
  readonly dormantByType: Uint8Array;

  constructor(options: EngineOptions) {
    this.width = options.width;
    this.height = options.height;
    const stateStride = options.stateStride ?? 8;
    this.registry = new ElementRegistry(options.elements, stateStride);
    this.dormantByType = Uint8Array.from(this.registry.elements, (element) => (element.dormant ? 1 : 0));
    const radius = options.radius ?? 4;
    const arrays = options.arrays ?? (options.shared ? createGridArrays((options.width + radius * 2) * (options.height + radius * 2), stateStride, true) : undefined);
    this.grid = new NumericGrid(options.width, options.height, radius, stateStride, arrays);
    this.random = new SeededRandom(options.seed);
    this.runtime = new RuntimeContext(this.registry, this.grid, this.random);
    this.activeOnly = options.activeOnly ?? true;
    this.skipDormant = options.skipDormant ?? this.activeOnly;
    this.grid.trackActive = this.activeOnly;

    if (options.initialize ?? true) {
      for (const cell of this.grid.centers) {
        writeType(this.grid, this.registry.elements, cell, this.registry.emptyId);
      }
    }
  }

  resolve(input: ElementInput): number {
    return this.registry.resolveType(input);
  }

  paint(x: number, y: number, element: ElementInput, stateOverrides?: Record<string, number>): boolean {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return false;
    writeType(this.grid, this.registry.elements, this.grid.coordinateToIndex(x, y), this.resolve(element), stateOverrides);
    return true;
  }

  typeAt(x: number, y: number): number {
    return this.grid.arrays.types[this.grid.coordinateToIndex(x, y)];
  }

  typeNameAt(x: number, y: number): string {
    return this.registry.typeName(this.typeAt(x, y));
  }

  readStateAt(x: number, y: number, field: string): number | undefined {
    const cell = this.grid.coordinateToIndex(x, y);
    const type = this.grid.arrays.types[cell];
    const slot = this.registry.elements[type]?.stateSlots[field];
    if (slot === undefined) return undefined;
    return this.grid.arrays.state[cell * this.grid.stateStride + slot];
  }

  runEventAt(x: number, y: number): boolean {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return false;
    const cell = this.grid.coordinateToIndex(x, y);
    this.executeEvent(cell);
    return true;
  }

  step(eventCount: number = this.width * this.height): void {
    if (!this.activeOnly) {
      for (let i = 0; i < eventCount; i++) {
        this.executeEvent(this.grid.randomCenter(this.random));
      }
      return;
    }

    for (let i = 0; i < eventCount && this.grid.activeCount > 0; i++) {
      this.executeEvent(this.grid.randomActiveCenter(this.random));
    }
  }

  stepProbes(probeCount: number = this.width * this.height): void {
    for (let i = 0; i < probeCount; i++) {
      this.executeEvent(this.grid.randomCenter(this.random));
    }
  }

  stepRegion(eventCount: number, x0: number, y0: number, x1: number, y1: number): number {
    const width = x1 - x0;
    const height = y1 - y0;
    if (width <= 0 || height <= 0) return 0;

    let activeEvents = 0;
    for (let i = 0; i < eventCount; i++) {
      const x = x0 + this.random.below(width);
      const y = y0 + this.random.below(height);
      const cell = this.grid.coordinateToIndex(x, y);
      const dormant = this.dormantByType[this.grid.arrays.types[cell]] === 1;
      if (!dormant) activeEvents++;
      if (dormant && this.skipDormant) continue;
      this.executeEvent(cell);
    }
    return activeEvents;
  }

  stepRegionActiveDynamic(eventCount: number, x0: number, y0: number, x1: number, y1: number): RegionStepResult {
    const width = x1 - x0;
    const height = y1 - y0;
    if (width <= 0 || height <= 0) return { probes: 0, activeEvents: 0 };

    const grid = this.grid;
    const types = grid.arrays.types;
    const previousTrackActive = grid.trackActive;
    let probes = 0;
    let activeEvents = 0;

    grid.trackActive = true;
    grid.clearActiveCenters();
    grid.setActiveCenterRegion(x0, y0, x1, y1);
    try {
      for (let y = y0; y < y1; y++) {
        let cell = grid.coordinateToIndex(x0, y);
        for (let x = x0; x < x1; x++, cell++) {
          grid.markActiveCenterCell(cell);
          if (this.dormantByType[types[cell]] === 0) grid.setActive(cell, true);
        }
      }

      while (probes < eventCount && grid.activeCount > 0) {
        const cell = grid.randomActiveCenter(this.random);
        probes++;
        if (this.dormantByType[types[cell]] === 1) continue;
        activeEvents++;
        this.executeEvent(cell);
      }
    } finally {
      grid.clearActiveCenters();
      grid.resetActiveCenterRegion();
      grid.trackActive = previousTrackActive;
    }
    return { probes, activeEvents };
  }

  executeEvent(cell: number): void {
    const type = this.grid.arrays.types[cell];
    this.runtime.reset(cell);
    this.grid.arrays.ages[cell]++;
    const kernels = this.grid.windowInterior[cell] === 1 ? this.registry.interiorKernels : this.registry.kernels;
    kernels[type](this.runtime, cell);
  }

  interiorColors(target?: Uint32Array): Uint32Array {
    const output = target ?? new Uint32Array(this.width * this.height);
    const arrays = this.grid.arrays;
    let out = 0;
    for (let y = 0; y < this.height; y++) {
      const rowStart = this.grid.coordinateToIndex(0, y);
      for (let x = 0; x < this.width; x++) output[out++] = arrays.colors[rowStart + x];
    }
    return output;
  }
}
