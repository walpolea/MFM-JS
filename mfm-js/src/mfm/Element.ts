import { ICapability, CapabilityRegistry } from "./Capability";
import { ElementRegistry } from "./ElementRegistry";
import { EventWindow } from "./EventWindow";

export interface IElementType {
  name: string;
  class: any;
  symbol?: string;
  color?: number;
  CREATE?: Function;
  classifications?: string[];
  groups?: string[];
}

export interface IElementTypePartial {
  symbol?: string;
  name?: string;
  class?: any;
  color?: number;
  CREATE?: Function;
  classifications?: string[];
  groups?: string[];
}

export interface IElement {
  TYPE: IElementType;
  behave: Function;
  state?: any;
}

const hasKeys = (obj: object): boolean => {
  for (const key in obj) return true;
  return false;
};

const TYPE_CLASSES = new WeakMap<IElementType, Set<string>>();

// Atoms share their type's classification set until they need a per-atom change.
const sharedClassesForType = (type: IElementType): Set<string> => {
  let classes = TYPE_CLASSES.get(type);
  if (!classes) {
    classes = new Set<string>();
    classes.add(type.name.toUpperCase());
    type.classifications?.forEach((classification) => classes.add(classification.toUpperCase()));
    TYPE_CLASSES.set(type, classes);
  }
  return classes;
};

export interface ElementCreatorOptions {
  registerGlobal?: boolean;
}

export interface ElementCreator {
  (_typeDefinition?: IElementTypePartial, _state?: any): Element;
  TYPE: IElementType;
}

export abstract class Element implements IElement {
  //creator creates an atom of element creation function with the ability to override BASE_TYPE element properties
  static CREATOR(typeDefinition: IElementType, state: any = {}, options: ElementCreatorOptions = {}): ElementCreator {
    let type: IElementType = { ...typeDefinition };
    const hasDefaultState = hasKeys(state);

    //the create function can also take in IElementType properties to override on the fly.
    const CREATE = ((_typeDefinition: IElementTypePartial = undefined, _state: any = undefined): Element => {
      const newtype = _typeDefinition && hasKeys(_typeDefinition) ? { ...type, ..._typeDefinition } : type;
      const newstate = hasDefaultState || (_state && hasKeys(_state)) ? { ...state, ..._state } : undefined;
      return new newtype.class(newtype, newstate);
    }) as ElementCreator;

    type.CREATE = CREATE;
    CREATE.TYPE = type;

    if (options.registerGlobal !== false) {
      ElementRegistry.registerType({ ...type, CREATE });
    }

    return CREATE;
  }

  static UID = (length: number = 8): string => {
    return Math.random().toString(36).slice(-length);
  }

  TYPE: IElementType;
  state: any;
  classes: Set<string>;
  private classesAreShared: boolean;

  constructor(_type: IElementType, initialState?: any) {
    this.TYPE = _type;
    this.classes = sharedClassesForType(_type);
    this.classesAreShared = true;
    this.initializeState(initialState ?? undefined);
  }

  initializeState(state?: any) {
    const overrides = state ?? {};
    this.state = {
      age: overrides.age ?? 0,
      color: this.TYPE.color ?? 0xffffff,
      uid: Element.UID(),
      ...overrides,
    };
  }

  behave(ew: EventWindow): void {
    this.state.age++;
  }

  rd(key: string): any {
    return this.state[key];
  }

  wr(key: string, value: any): any {
    this.state[key] = value;
  }

  classifyAs(c: string | IElementType): void {
    const t: string = typeof c === "string" ? c : c.name;
    const classification = t.toUpperCase();
    if (this.classes.has(classification)) return;
    this.unshareClasses();
    this.classes.add(classification);
  }

  declassify(c: string | IElementType): void {
    if(!c) return;
    const t: string = typeof c === "string" ? c : c?.name;
    const classification = t.toUpperCase();
    if (!this.classes.has(classification)) return;
    this.unshareClasses();
    this.classes.delete(classification);
  }

  private unshareClasses() {
    if (this.classesAreShared) {
      this.classes = new Set<string>(this.classes);
      this.classesAreShared = false;
    }
  }

  is(type: string | IElementType | string[] | IElementType[]): boolean {
    if (Array.isArray(type)) {
      return type.some((ty) => {
        const t: string = typeof ty === "string" ? ty : ty.name;
        return this.classes.has(t.toUpperCase());
      });
    }
    const t: string = typeof type === "string" ? type : type.name;
    return this.classes.has(t.toUpperCase());
  }

  isCore(type: string | IElementType): boolean {
    const t: string = typeof type === "string" ? type : type.name;
    return t.toUpperCase() === this.TYPE.name.toUpperCase();
  }
}
