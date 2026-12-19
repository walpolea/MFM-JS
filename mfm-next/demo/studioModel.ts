import type { Engine } from "../src/main";

export const STUDIO_SOURCE_STORAGE_KEY = "mfm-next:element-studio-source";
export const STUDIO_CONFIG_STORAGE_KEY = "mfm-next:element-studio-config";

export type StudioElementKind = "behavior" | "program";

export interface StudioElementConfig {
  name: string;
  variable?: string;
  typeHistory?: string[];
  color: string;
  classes: string[];
  stateSource: string;
  kind: StudioElementKind;
  code: string;
}

export type SceneSnapshotCell = [
  x: number,
  y: number,
  typeName: string,
  state: Record<string, number>,
  color: number,
  classes: string[],
  age: number,
];

export interface SceneSnapshot {
  version: 1;
  width: number;
  height: number;
  cells: SceneSnapshotCell[];
}

export interface StudioConfig {
  version: 1;
  elements: StudioElementConfig[];
  setupCode: string;
  snapshot: SceneSnapshot | null;
}

export function createDefaultStudioConfig(): StudioConfig {
  return {
    version: 1,
    elements: [
      {
        name: "FIZZ",
        variable: "Fizz",
        color: "#20e0ff",
        classes: ["FIZZ", "GAS"],
        stateSource: "{}",
        kind: "program",
        code: '[\n  targetAny(EW.ADJACENT4WAY).is("EMPTY").swap(),\n]',
      },
      {
        name: "ABSORBER",
        variable: "Absorber",
        color: "#d040ff",
        classes: ["ABSORBER"],
        stateSource: "{}",
        kind: "program",
        code: '[\n  targetAny(EW.ADJACENT8WAY).is(Fizz).chance(2).destroy(),\n]',
      },
      {
        name: "EMITTER",
        variable: "Emitter",
        color: "#40ff88",
        classes: ["EMITTER"],
        stateSource: "{}",
        kind: "program",
        code: '[\n  targetAny(EW.ADJACENT4WAY).is("EMPTY").chance(40).mutate(Fizz),\n]',
      },
      {
        name: "CONDENSER",
        variable: "Condenser",
        color: "#ffa020",
        classes: ["CONDENSER"],
        stateSource: '{ "flashes": 0 }',
        kind: "program",
        code:
          '[\n  neighborCount(EW.ADJACENT8WAY, Fizz).gte(3, [\n    sequence([\n      targetAny(EW.ADJACENT8WAY).is(Fizz).mutate(Res),\n      writeSelf("flashes", 1, "add"),\n    ]),\n  ]),\n]',
      },
    ],
    setupCode:
      'paintRect(Fizz, width * 0.12, height * 0.15, width * 0.88, height * 0.85, 0.16);\npaintRect(Absorber, width * 0.2, height * 0.68, width * 0.34, height * 0.78, 0.45);\npaintRect(Condenser, width * 0.66, height * 0.22, width * 0.78, height * 0.32, 0.45);\npaintRect(Emitter, width * 0.48, height * 0.47, width * 0.52, height * 0.53, 0.5);',
    snapshot: null,
  };
}

export function normalizeStudioTypeName(input: string, index: number): string {
  const normalized = input
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return normalized || `ELEMENT_${index + 1}`;
}

function normalizeClassifications(classes: readonly string[]): string[] {
  const output: string[] = [];
  for (const classification of classes) {
    const normalized = classification
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "");
    if (normalized && !output.includes(normalized)) output.push(normalized);
  }
  return output;
}

function variableBase(name: string, index: number): string {
  const words = normalizeStudioTypeName(name, index).toLowerCase().split("_").filter(Boolean);
  let base = words.map((word) => word[0].toUpperCase() + word.slice(1)).join("") || `Element${index + 1}`;
  if (/^[0-9]/.test(base)) base = `Element${base}`;
  return base;
}

export function studioVariableNames(config: StudioConfig): string[] {
  const used = new Set<string>(["Empty", "Res"]);
  return config.elements.map((element, index) => {
    const base = variableBase(element.variable || element.name, index);
    let candidate = base;
    let suffix = 2;
    while (used.has(candidate)) candidate = `${base}${suffix++}`;
    used.add(candidate);
    return candidate;
  });
}

function colorNumber(input: string): number {
  const match = input.trim().match(/^#?([0-9a-fA-F]{6})$/);
  return match ? Number.parseInt(match[1], 16) : 0xffffff;
}

function indent(source: string, spaces: number): string {
  const prefix = " ".repeat(spaces);
  return source
    .split("\n")
    .map((line) => (line.trim() ? prefix + line : line))
    .join("\n");
}

function normalizeSetupCode(input: string): string {
  return input.trimEnd();
}

export function normalizeStudioConfig(input: unknown): StudioConfig | null {
  if (!input || typeof input !== "object") return null;
  const candidate = input as Partial<StudioConfig>;
  if (!Array.isArray(candidate.elements)) return null;
  return {
    version: 1,
    elements: candidate.elements.map((element, index) => ({
      name: typeof element?.name === "string" ? element.name : `ELEMENT_${index + 1}`,
      variable: typeof element?.variable === "string" ? element.variable : typeof element?.name === "string" ? element.name : undefined,
      typeHistory: Array.isArray(element?.typeHistory) ? element.typeHistory.filter((item): item is string => typeof item === "string") : undefined,
      color: typeof element?.color === "string" ? element.color : "#ffffff",
      classes: Array.isArray(element?.classes) ? element.classes.filter((item): item is string => typeof item === "string") : [],
      stateSource: typeof element?.stateSource === "string" ? element.stateSource : "{}",
      kind: element?.kind === "program" ? "program" : "behavior",
      code: typeof element?.code === "string" ? element.code : "",
    })),
    setupCode: typeof candidate.setupCode === "string" ? candidate.setupCode : "",
    snapshot: candidate.snapshot && typeof candidate.snapshot === "object" ? (candidate.snapshot as SceneSnapshot) : null,
  };
}

export function remapSnapshotTypesForRenames(snapshot: SceneSnapshot, config: StudioConfig): SceneSnapshot {
  const currentNames = new Set(config.elements.map((element, index) => normalizeStudioTypeName(element.name, index)));
  const aliases = new Map<string, string>();
  config.elements.forEach((element, index) => {
    const current = normalizeStudioTypeName(element.name, index);
    for (const previous of element.typeHistory ?? []) {
      if (previous !== current && !currentNames.has(previous) && !aliases.has(previous)) aliases.set(previous, current);
    }
  });
  if (!aliases.size) return snapshot;
  for (const cell of snapshot.cells) {
    const typeName = aliases.get(cell[2]);
    if (!typeName) continue;
    cell[2] = typeName;
    cell[5] = cell[5].map((classification) => aliases.get(classification) ?? classification);
  }
  return snapshot;
}

export function captureSceneSnapshot(engine: Engine): SceneSnapshot {
  const cells: SceneSnapshotCell[] = [];
  const arrays = engine.grid.arrays;
  for (let y = 0; y < engine.height; y++) {
    for (let x = 0; x < engine.width; x++) {
      const type = engine.typeAt(x, y);
      if (type === engine.registry.emptyId) continue;
      const cell = engine.grid.coordinateToIndex(x, y);
      const compiled = engine.registry.elements[type];
      const state: Record<string, number> = {};
      for (const [field, slot] of Object.entries(compiled?.stateSlots ?? {})) {
        const value = arrays.state[cell * engine.grid.stateStride + slot];
        state[field] = Number.isFinite(value) ? value : 0;
      }
      cells.push([
        x,
        y,
        engine.registry.typeName(type),
        state,
        arrays.colors[cell] >>> 0,
        engine.registry.classificationNamesForBits(arrays.classBits[cell]),
        arrays.ages[cell] >>> 0,
      ]);
    }
  }
  return { version: 1, width: engine.width, height: engine.height, cells };
}

export function generateStudioModule(config: StudioConfig): string {
  const variables = studioVariableNames(config);
  const normalizedNames = config.elements.map((element, index) => normalizeStudioTypeName(element.name, index));
  const lines: string[] = [
    "// Generated by the mfm-next element studio.",
    "// Structured edits regenerate this file; direct edits are preserved until the next structured regeneration.",
    'import * as MFM from "/src/main.ts";',
    "",
    "const {",
    "  defineElement, Empty, Res, EW, WINDOW_OFFSETS,",
    "  chance, destroySelf, destroyTarget, ifSelf, ifSelfState, ifTarget, moveAny, moveTarget, mutateTarget,",
    "  neighborCount, selectRandom, sequence, swapAny, swapTarget, target, targetAny, writeSelf, writeTarget,",
    "} = MFM;",
    "",
  ];

  config.elements.forEach((element, index) => {
    const variable = variables[index];
    const typeName = normalizedNames[index];
    const classes = normalizeClassifications(element.classes);
    const color = colorNumber(element.color).toString(16).padStart(6, "0");
    const stateSource = element.stateSource.trim() || "{}";
    lines.push(`export const ${variable} = defineElement({`);
    lines.push(`  name: ${JSON.stringify(typeName)},`);
    lines.push(`  symbol: ${JSON.stringify(typeName.replace(/[^A-Z0-9]/g, "").slice(0, 3) || "ELM")},`);
    lines.push(`  color: 0x${color},`);
    lines.push(`  classes: ${JSON.stringify(classes)},`);
    lines.push(`  state: ${stateSource},`);
    if (element.kind === "program") {
      lines.push(`  program: ${element.code.trim() || "[]"},`);
    } else {
      lines.push("  behavior: (self, ew, runtime) => {");
      if (element.code.trim()) lines.push(indent(element.code.trimEnd(), 4));
      lines.push("  },");
    }
    lines.push("});", "");
  });

  lines.push(`export const elements = [Empty${variables.length ? `, ${variables.join(", ")}` : ""}, Res];`);
  lines.push("", `const studioSnapshot = ${config.snapshot ? JSON.stringify(config.snapshot) : "null"};`, "");
  lines.push("function applyStudioSnapshot(engine, snapshot) {");
  lines.push("  let skipped = 0;");
  lines.push("  for (const [x, y, typeName, state, color, classes, age] of snapshot.cells) {");
  lines.push("    try {");
  lines.push("      if (!engine.paint(x, y, typeName, state ?? {})) continue;");
  lines.push("    } catch (error) {");
  lines.push("      if (error instanceof Error && error.message.startsWith(\"Unknown element type:\")) {");
  lines.push("        skipped++;");
  lines.push("        continue;");
  lines.push("      }");
  lines.push("      throw error;");
  lines.push("    }");
  lines.push("    const cell = engine.grid.coordinateToIndex(x, y);");
  lines.push("    engine.grid.arrays.colors[cell] = color >>> 0;");
  lines.push("    engine.grid.arrays.ages[cell] = age >>> 0;");
  lines.push("    let classBits = 0;");
  lines.push("    for (const classification of classes ?? []) classBits |= engine.registry.bitForClassification(classification);");
  lines.push("    engine.grid.arrays.classBits[cell] = classBits >>> 0;");
  lines.push("  }");
  lines.push("  if (skipped) console.warn(`Skipped ${skipped} snapshot cells whose element types are no longer registered.`);");
  lines.push("}", "");
  lines.push("export function setup(engine, context) {");
  lines.push("  if (studioSnapshot) {");
  lines.push("    applyStudioSnapshot(engine, studioSnapshot);");
  lines.push("    return;");
  lines.push("  }");
  lines.push("  const { width, height, paintRect } = context;");
  const setupCode = normalizeSetupCode(config.setupCode);
  if (setupCode) lines.push(indent(setupCode, 2));
  else if (variables.length) {
    lines.push(`  paintRect(${variables[0]}, width * 0.25, height * 0.2, width * 0.75, height * 0.8, 0.25);`);
  }
  lines.push("}", "");
  return lines.join("\n");
}
