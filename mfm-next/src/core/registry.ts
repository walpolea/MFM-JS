import { compileProgramVariants, programAccessRadius } from "../compiler/program";
import { EVENT_WINDOW_RADIUS } from "./offsets";
import { ElementDefinition, ElementInput, StateFieldSpec, TypeQuery } from "./definition";
import type { ElementKernel } from "./definition";

export interface CompiledElement {
  readonly id: number;
  readonly definition: ElementDefinition;
  readonly name: string;
  readonly color: number;
  readonly initialClassBits: number;
  readonly stateSlots: Readonly<Record<string, number>>;
  readonly stateDefaults: readonly number[];
  readonly stateWidth: number;
  readonly kernel: ElementKernel;
  readonly interiorKernel: ElementKernel;
  readonly dormant: boolean;
  readonly accessRadius: number;
}

const normalizeField = (input: number | StateFieldSpec): StateFieldSpec => {
  if (typeof input === "number") {
    return {
      kind: "state-field",
      type: Number.isInteger(input) ? "i32" : "f64",
      defaultValue: input,
    };
  }
  return input;
};

export class ElementRegistry {
  readonly elements: CompiledElement[];
  readonly kernels: ElementKernel[];
  readonly interiorKernels: ElementKernel[];
  readonly emptyId: number = 0;
  readonly stateStride: number;
  readonly maxAccessRadius: number;

  private readonly definitions: readonly ElementDefinition[];
  private readonly idsByName = new Map<string, number>();
  private readonly idsByDefinition = new Map<ElementDefinition, number>();
  private readonly classBitLookup: Record<string, number> = Object.create(null);
  private readonly classificationNames: string[] = [];
  private classificationCount = 0;

  constructor(definitions: readonly ElementDefinition[], stateStride: number = 8) {
    if (definitions.length === 0 || definitions[0].name.toUpperCase() !== "EMPTY") {
      throw new Error("Element registration must start with the EMPTY element at type id 0");
    }
    this.stateStride = stateStride;
    this.definitions = definitions;
    this.elements = [];
    this.kernels = [];
    this.interiorKernels = [];

    definitions.forEach((definition, id) => {
      const name = definition.name.toUpperCase();
      if (this.idsByName.has(name)) throw new Error(`Duplicate element type name: ${name}`);
      this.idsByName.set(name, id);
      this.idsByDefinition.set(definition, id);
    });

    definitions.forEach((definition, id) => {
      const compiled = this.compile(definition, id);
      this.elements.push(compiled);
      this.kernels.push(compiled.kernel);
      this.interiorKernels.push(compiled.interiorKernel);
    });
    this.maxAccessRadius = this.elements.reduce((radius, element) => Math.max(radius, element.accessRadius), 0);
  }

  private compile(definition: ElementDefinition, id: number): CompiledElement {
    const name = definition.name.toUpperCase();
    let classBits = 0;
    for (const classification of definition.classes ?? []) {
      classBits |= this.bitForClassification(classification);
    }

    const stateSlots: Record<string, number> = {};
    const stateDefaults: number[] = [];
    const schema = definition.state ?? {};
    const names = Object.keys(schema);
    if (names.length > this.stateStride) {
      throw new Error(`${name} declares ${names.length} state fields, but the state stride is ${this.stateStride}`);
    }

    names.forEach((field, slot) => {
      const spec = normalizeField(schema[field]);
      stateSlots[field] = slot;
      stateDefaults[slot] = spec.defaultValue;
    });

    let accessRadius: number;
    if (definition.accessRadius !== undefined) {
      accessRadius = definition.accessRadius;
    } else if (definition.kernel) {
      accessRadius = EVENT_WINDOW_RADIUS;
    } else if (definition.program) {
      accessRadius = programAccessRadius(definition.program);
    } else if (definition.behavior) {
      accessRadius = EVENT_WINDOW_RADIUS;
    } else {
      accessRadius = 0;
    }
    if (!Number.isInteger(accessRadius) || accessRadius < 0 || accessRadius > EVENT_WINDOW_RADIUS) {
      throw new Error(`${name} access radius must be an integer between 0 and ${EVENT_WINDOW_RADIUS}, received ${accessRadius}`);
    }

    const behavior = definition.behavior;
    const compiledProgram = definition.program ? compileProgramVariants(this, definition.program, definition, definition.programImplementation) : undefined;
    const behaviorKernel: ElementKernel | undefined = behavior
      ? (runtime) => {
          behavior(runtime.self, runtime.ew, runtime);
        }
      : undefined;
    const kernel: ElementKernel = definition.kernel ?? compiledProgram?.kernel ?? behaviorKernel ?? (() => {});
    const interiorKernel: ElementKernel = definition.kernel ?? compiledProgram?.interiorKernel ?? behaviorKernel ?? (() => {});

    return {
      id,
      definition,
      name,
      color: definition.color ?? 0xffffff,
      initialClassBits: classBits >>> 0,
      stateSlots,
      stateDefaults,
      stateWidth: stateDefaults.length,
      kernel,
      interiorKernel,
      dormant: definition.dormant ?? (!behavior && !definition.kernel && !definition.program),
      accessRadius,
    };
  }

  definitionForType(id: number): ElementDefinition | undefined {
    return this.definitions[id];
  }

  bitForClassification(input: string): number {
    const direct = this.classBitLookup[input];
    if (direct !== undefined) return direct;
    const key = input.toUpperCase();
    const existing = this.classBitLookup[key];
    if (existing !== undefined) return existing;
    if (this.classificationCount >= 32) throw new Error("The experimental engine currently supports 32 classifications");
    const bit = (1 << this.classificationCount) >>> 0;
    this.classificationNames[this.classificationCount] = key;
    this.classificationCount++;
    this.classBitLookup[key] = bit;
    return bit;
  }

  classificationNamesForBits(bits: number): string[] {
    return this.classificationNames.filter((_, index) => (bits & (1 << index)) !== 0);
  }

  resolveType(input: ElementInput | undefined): number {
    if (input === undefined) return this.emptyId;
    if (typeof input === "number") return input;
    if (typeof input === "string") {
      const id = this.idsByName.get(input.toUpperCase());
      if (id === undefined) throw new Error(`Unknown element type: ${input}`);
      return id;
    }
    const id = this.idsByDefinition.get(input);
    if (id === undefined) throw new Error(`Unregistered element type: ${input.name}`);
    return id;
  }

  typeIdForName(input: string): number | undefined {
    return this.idsByName.get(input.toUpperCase());
  }

  typeName(id: number): string {
    return this.elements[id]?.name ?? "UNKNOWN";
  }

  matches(type: number, bits: number, query: TypeQuery | undefined): boolean {
    if (query === undefined) return true;

    if (typeof query === "string") {
      const exactType = this.idsByName.get(query.toUpperCase());
      if (exactType !== undefined && type === exactType) return true;
      const bit = this.classBitLookup[query] ?? this.classBitLookup[query.toUpperCase()];
      return bit !== undefined && (bits & bit) !== 0;
    }

    if (typeof query === "number") return type === query;

    if (Array.isArray(query)) {
      for (let i = 0; i < query.length; i++) {
        if (this.matches(type, bits, query[i])) return true;
      }
      return false;
    }

    return type === this.resolveType(query as ElementDefinition);
  }
}
