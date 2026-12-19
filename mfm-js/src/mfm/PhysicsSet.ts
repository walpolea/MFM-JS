import { Empty } from "../elements/core/Empty";
import { IElementType } from "./Element";
import { ElementRegistry } from "./ElementRegistry";

export interface ElementDocumentation {
  type: string;
  summary: string;
  rule?: string;
}

export interface PhysicsSet {
  name: string;
  elements: IElementType[];
  documentation?: ElementDocumentation[];
}

export interface ElementTypeLookup {
  getType(type: string | IElementType): IElementType | undefined;
}

export class ScopedElementRegistry implements ElementTypeLookup {
  private readonly types: Map<string, IElementType> = new Map<string, IElementType>();

  constructor(elements: IElementType[] = [], includeEmpty: boolean = true) {
    if (includeEmpty) {
      const emptyType = Empty.CREATE.TYPE ?? ElementRegistry.getType("EMPTY");
      if (emptyType) {
        this.registerType(emptyType);
      }
    }

    for (const elementType of elements) {
      this.registerType(elementType);
    }
  }

  static fromPhysicsSet(physicsSet: PhysicsSet, includeEmpty: boolean = true): ScopedElementRegistry {
    return new ScopedElementRegistry(physicsSet.elements, includeEmpty);
  }

  registerType(type: IElementType): void {
    this.types.set(type.name.toUpperCase(), type);
  }

  getType(type: string | IElementType): IElementType | undefined {
    const key = typeof type === "string" ? type.toUpperCase() : type.name.toUpperCase();
    return this.types.get(key);
  }

  hasType(type: string | IElementType): boolean {
    return this.getType(type) !== undefined;
  }

  listTypes(): IElementType[] {
    return Array.from(this.types.values());
  }
}
