import type { AtomHandle, EventWindowView, RuntimeContext } from "./runtime";
import type { ElementProgram } from "../compiler/program";

export type ScalarFieldType = "u8" | "u16" | "u32" | "i8" | "i16" | "i32" | "f32" | "f64";

export interface StateFieldSpec {
  readonly kind: "state-field";
  readonly type: ScalarFieldType;
  readonly defaultValue: number;
}

export const scalar = (type: ScalarFieldType, defaultValue: number = 0): StateFieldSpec => ({
  kind: "state-field",
  type,
  defaultValue,
});

export const u8 = (defaultValue: number = 0) => scalar("u8", defaultValue);
export const u16 = (defaultValue: number = 0) => scalar("u16", defaultValue);
export const u32 = (defaultValue: number = 0) => scalar("u32", defaultValue);
export const i8 = (defaultValue: number = 0) => scalar("i8", defaultValue);
export const i16 = (defaultValue: number = 0) => scalar("i16", defaultValue);
export const i32 = (defaultValue: number = 0) => scalar("i32", defaultValue);
export const f32 = (defaultValue: number = 0) => scalar("f32", defaultValue);
export const f64 = (defaultValue: number = 0) => scalar("f64", defaultValue);

export type StateFieldInput = number | StateFieldSpec;
export type StateSchemaInput = Record<string, StateFieldInput>;

export type ElementBehavior = (self: AtomHandle, ew: EventWindowView, runtime: RuntimeContext) => void;
export type ElementKernel = (runtime: RuntimeContext, cell: number) => void;

export interface ElementDefinition {
  readonly name: string;
  readonly symbol?: string;
  readonly color?: number;
  readonly classes?: readonly string[];
  readonly state?: StateSchemaInput;
  readonly behavior?: ElementBehavior;
  readonly program?: ElementProgram;
  readonly programImplementation?: "auto" | "interpreted";
  readonly kernel?: ElementKernel;
  readonly dormant?: boolean;
  readonly accessRadius?: number;
}

export function defineElement<T extends ElementDefinition>(definition: T): T {
  if (!definition.name) throw new Error("Elements require a name");
  return definition;
}

export type ElementInput = string | number | ElementDefinition;
export type TypeQuery = ElementInput | readonly ElementInput[];
