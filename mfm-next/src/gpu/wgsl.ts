import type { ElementRegistry } from "../core/registry";
import type { ElementDefinition, ElementInput, TypeQuery } from "../core/definition";
import type { ProgramNode, ChanceInput, StateWriteMode, StateComparison } from "../compiler/program";
import { programAccessRadius } from "../compiler/program";
import { WINDOW_OFFSETS, EVENT_WINDOW_RADIUS } from "../core/offsets";

export interface WgslCompileResult {
  readonly wgsl: string;
  readonly spacing: number;
  readonly phases: number;
  readonly stateStride: number;
  readonly maxStateWidth: number;
  readonly activeTypeCount: number;
  readonly unsupportedTypes: readonly string[];
}

const NONE = "0xffffffffu";

const wgslFloat = (value: number): string => {
  if (!Number.isFinite(value)) throw new Error(`Non-finite literal ${value} is not supported in WGSL output`);
  const text = String(value);
  return text.includes(".") || text.includes("e") || text.includes("E") ? text : `${text}.0`;
};

interface EmitContext {
  readonly registry: ElementRegistry;
  readonly owner: ElementDefinition;
  readonly stateStride: number;
  readonly lines: string[];
  readonly helpers: Map<string, string>;
  nextId: number;
  depth: number;
  readonly targetStack: string[]; // variable names of bound target cells (or NONE sentinel)
}

/**
 * Compiles every declarative-program element in the registry into a single WebGPU
 * compute megakernel. Execution model: each thread handles one lattice center,
 * switches on the center type, and runs that type's fallthrough rule chain.
 *
 * Key semantic notes:
 * - classification membership is static per type in the declarative IR, so every
 *   query compiles to a u32 type-set mask tested as (1u << types[c]) & mask
 * - state is stored as f32 (WebGPU has no f64); integer-valued states are exact
 *   up to 2^24
 * - the grid is unpadded: window validity is exactly coordinate bounds checking
 */
export function compileMegakernel(registry: ElementRegistry): WgslCompileResult {
  let helperCounter = 0;
  const typeCount = registry.elements.length;
  if (typeCount > 32) throw new Error(`WGSL backend supports at most 32 element types, received ${typeCount}`);

  const stateStride = registry.stateStride;
  const maxStateWidth = registry.elements.reduce((width, element) => Math.max(width, element.stateWidth), 0);

  const activeTypes = registry.elements.filter((element) => !element.dormant);
  const gpuTypes = activeTypes.filter((element) => element.definition.program !== undefined);
  const unsupportedTypes = activeTypes.filter((element) => element.definition.program === undefined).map((element) => element.name);

  let maxRadius = 1;
  for (const element of gpuTypes) {
    maxRadius = Math.max(maxRadius, programAccessRadius(element.definition.program!));
  }
  maxRadius = Math.min(maxRadius, EVENT_WINDOW_RADIUS);
  const spacing = maxRadius * 2 + 1;

  const maskForQuery = (query: TypeQuery | undefined): number => {
    const full = typeCount === 32 ? 0xffffffff : ((1 << typeCount) - 1) >>> 0;
    if (query === undefined) return full >>> 0;
    if (Array.isArray(query)) {
      let mask = 0;
      for (const item of query) mask |= maskForQuery(item);
      return mask >>> 0;
    }
    let exactId: number | undefined;
    let classBit: number | undefined;
    if (typeof query === "string") {
      exactId = registry.typeIdForName(query);
      classBit = registry.bitForClassification(query);
    } else {
      exactId = registry.resolveType(query as ElementInput);
    }
    let mask = 0;
    for (const element of registry.elements) {
      if (exactId !== undefined && element.id === exactId) mask |= 1 << element.id;
      else if (classBit !== undefined && (element.initialClassBits & classBit) !== 0) mask |= 1 << element.id;
    }
    return mask >>> 0;
  };

  const emit = (ctx: EmitContext, text: string) => {
    ctx.lines.push(`${"  ".repeat(ctx.depth)}${text}`);
  };
  const gensym = (ctx: EmitContext, prefix: string): string => `${prefix}${ctx.nextId++}`;
  const typeTest = (mask: number, cellExpr: string): string => `(((1u << types[${cellExpr}]) & ${mask}u) != 0u)`;

  const writeTypeHelper = (ctx: EmitContext, typeId: number): string => {
    const name = `init_type_${typeId}`;
    if (ctx.helpers.has(name)) return name;
    const element = registry.elements[typeId];
    const body: string[] = [];
    body.push(`fn ${name}(cell: u32) {`);
    body.push(`  types[cell] = ${typeId}u;`);
    body.push(`  ages[cell] = 0u;`);
    for (let slot = 0; slot < element.stateDefaults.length; slot++) {
      body.push(`  states[cell * ${stateStride}u + ${slot}u] = ${wgslFloat(element.stateDefaults[slot])};`);
    }
    body.push(`}`);
    ctx.helpers.set(name, body.join("\n"));
    return name;
  };

  const comparisonExpr = (left: string, comparison: StateComparison, right: number): string => {
    const r = wgslFloat(right);
    switch (comparison) {
      case "eq": return `(${left} == ${r})`;
      case "ne": return `(${left} != ${r})`;
      case "lt": return `(${left} < ${r})`;
      case "lte": return `(${left} <= ${r})`;
      case "gt": return `(${left} > ${r})`;
      case "gte": return `(${left} >= ${r})`;
    }
  };

  const writeModeExpr = (current: string, value: number, mode: StateWriteMode | undefined): string => {
    const v = wgslFloat(value);
    switch (mode ?? "set") {
      case "set": return v;
      case "add": return `${current} + ${v}`;
      case "subtract": return `${current} - ${v}`;
      case "multiply": return `${current} * ${v}`;
      case "divide": return `${current} / ${v}`;
    }
  };

  // Emit the candidate scan for a window index set. For each index, in its own block scope:
  // bounds-check the offset coordinate and test the type mask. On match, invokes emitMatch
  // with the candidate cell variable name `qcell` in scope.
  function emitScan(ctx: EmitContext, indexes: readonly number[], mask: number, emitMatch: (cellVar: string) => void): void {
    for (const index of indexes) {
      const offset = WINDOW_OFFSETS[index];
      if (!offset) throw new Error(`Window index ${index} is out of range`);
      const txExpr = offset.x === 0 ? "sx" : `(sx + (${offset.x}))`;
      const tyExpr = offset.y === 0 ? "sy" : `(sy + (${offset.y}))`;
      emit(ctx, `{`);
      ctx.depth++;
      emit(ctx, `let qx = ${txExpr};`);
      emit(ctx, `let qy = ${tyExpr};`);
      emit(ctx, `if (qx >= 0 && qy >= 0 && u32(qx) < pw && u32(qy) < ph) {`);
      ctx.depth++;
      emit(ctx, `let qcell = (u32(qy) * pw + u32(qx));`);
      emit(ctx, `if (${typeTest(mask, "qcell")}) {`);
      ctx.depth++;
      emitMatch("qcell");
      ctx.depth--;
      emit(ctx, `}`);
      ctx.depth--;
      emit(ctx, `}`);
      ctx.depth--;
      emit(ctx, `}`);
    }
  }

  // Uniform random selection among valid matching candidates. If exactly one candidate
  // exists it is selected without consuming randomness, mirroring the CPU kernel's
  // single-index fast path. Emits emitAction(cellVar) when a target was selected;
  // emits nothing otherwise (the node then simply fails).
  function emitSelection(ctx: EmitContext, indexes: readonly number[], mask: number, emitAction: (cellVar: string) => void): void {
    if (indexes.length === 1) {
      const cellVar = gensym(ctx, "tc");
      emit(ctx, `var ${cellVar} = ${NONE};`);
      emitScan(ctx, indexes, mask, (qcell) => {
        emit(ctx, `${cellVar} = ${qcell};`);
      });
      emit(ctx, `if (${cellVar} != ${NONE}) {`);
      ctx.depth++;
      emitAction(cellVar);
      ctx.depth--;
      emit(ctx, `}`);
      return;
    }

    const countVar = gensym(ctx, "cand");
    emit(ctx, `var ${countVar} = 0u;`);
    emitScan(ctx, indexes, mask, () => {
      emit(ctx, `${countVar} = ${countVar} + 1u;`);
    });
    emit(ctx, `if (${countVar} > 0u) {`);
    ctx.depth++;
    const wantedVar = gensym(ctx, "want");
    const seenVar = gensym(ctx, "seen");
    const cellVar = gensym(ctx, "tc");
    emit(ctx, `var ${wantedVar} = rngBelow(&rng, ${countVar});`);
    emit(ctx, `var ${seenVar} = 0u;`);
    emit(ctx, `var ${cellVar} = ${NONE};`);
    emitScan(ctx, indexes, mask, (qcell) => {
      emit(ctx, `if (${seenVar} == ${wantedVar}) { ${cellVar} = ${qcell}; }`);
      emit(ctx, `${seenVar} = ${seenVar} + 1u;`);
    });
    emit(ctx, `if (${cellVar} != ${NONE}) {`);
    ctx.depth++;
    emitAction(cellVar);
    ctx.depth--;
    emit(ctx, `}`);
    ctx.depth--;
    emit(ctx, `}`);
  }

  // Emit a fallthrough chain: each node runs only if no earlier node succeeded.
  // `doneVar` must be a bool variable in scope initialized false.
  function emitChain(ctx: EmitContext, nodes: readonly ProgramNode[], doneVar: string): void {
    for (const node of nodes) {
      emit(ctx, `if (!${doneVar}) {`);
      ctx.depth++;
      emitNodeSuccess(ctx, node, doneVar);
      ctx.depth--;
      emit(ctx, `}`);
    }
  }

  // Run a nested chain with its own success variable and propagate success to `out`.
  function emitNestedChain(ctx: EmitContext, nodes: readonly ProgramNode[], out: string): void {
    if (nodes.length === 0) return;
    const inner = gensym(ctx, "dn");
    emit(ctx, `var ${inner} = false;`);
    emitChain(ctx, nodes, inner);
    emit(ctx, `if (${inner}) { ${out} = true; }`);
  }

  // Emits code that sets `<out> = true` on every success path of the node.
  // Callers guarantee `out` is false on entry.
  function emitNodeSuccess(ctx: EmitContext, node: ProgramNode, out: string): void {
    switch (node.op) {
      case "swap-any": {
        const mask = maskForQuery(node.query);
        const chanceValue = node.chance ?? 1;
        const action = (cellVar: string) => {
          emit(ctx, `swap_cells(cell, ${cellVar});`);
          emit(ctx, `${out} = true;`);
        };
        if (chanceValue !== 1) {
          emit(ctx, `if (${wgslFloat(chanceValue)} > 0.0 && rngFloat(&rng) * ${wgslFloat(chanceValue)} < 1.0) {`);
          ctx.depth++;
          emitSelection(ctx, node.indexes, mask, action);
          ctx.depth--;
          emit(ctx, `}`);
        } else {
          emitSelection(ctx, node.indexes, mask, action);
        }
        return;
      }

      case "move-any": {
        const mask = maskForQuery(node.query);
        const chanceValue = node.chance ?? 1;
        const leavingId = registry.resolveType(node.leaving);
        const action = (cellVar: string) => {
          emit(ctx, `copy_cell(cell, ${cellVar});`);
          emit(ctx, `${writeTypeHelper(ctx, leavingId)}(cell);`);
          emit(ctx, `${out} = true;`);
        };
        if (chanceValue !== 1) {
          emit(ctx, `if (${wgslFloat(chanceValue)} > 0.0 && rngFloat(&rng) * ${wgslFloat(chanceValue)} < 1.0) {`);
          ctx.depth++;
          emitSelection(ctx, node.indexes, mask, action);
          ctx.depth--;
          emit(ctx, `}`);
        } else {
          emitSelection(ctx, node.indexes, mask, action);
        }
        return;
      }

      case "select-random": {
        const mask = maskForQuery(node.query);
        emitSelection(ctx, node.indexes, mask, (cellVar) => {
          ctx.targetStack.push(cellVar);
          emitNestedChain(ctx, node.then, out);
          ctx.targetStack.pop();
        });
        return;
      }

      case "if-self": {
        const mask = maskForQuery(node.query);
        emit(ctx, `if (${typeTest(mask, "cell")}) {`);
        ctx.depth++;
        emitNestedChain(ctx, node.then, out);
        ctx.depth--;
        emit(ctx, `} else {`);
        ctx.depth++;
        emitNestedChain(ctx, node.else ?? [], out);
        ctx.depth--;
        emit(ctx, `}`);
        return;
      }

      case "if-target": {
        const target = ctx.targetStack[ctx.targetStack.length - 1];
        const mask = maskForQuery(node.query);
        const cond = target ? `(${target} != ${NONE} && ${typeTest(mask, target)})` : "false";
        emit(ctx, `if (${cond}) {`);
        ctx.depth++;
        emitNestedChain(ctx, node.then, out);
        ctx.depth--;
        emit(ctx, `} else {`);
        ctx.depth++;
        emitNestedChain(ctx, node.else ?? [], out);
        ctx.depth--;
        emit(ctx, `}`);
        return;
      }

      case "chance": {
        let denom: string;
        if (typeof node.oneIn === "number") {
          denom = wgslFloat(node.oneIn);
        } else {
          const slot = ctx.owner.state ? Object.keys(ctx.owner.state).indexOf(node.oneIn.selfState) : -1;
          if (slot < 0) throw new Error(`Program chance references undeclared self state field: ${(node.oneIn as { selfState: string }).selfState}`);
          denom = `states[cell * ${stateStride}u + ${slot}u]`;
        }
        emit(ctx, `if ((${denom}) > 0.0 && rngFloat(&rng) * (${denom}) < 1.0) {`);
        ctx.depth++;
        if (node.then.length === 0) {
          emit(ctx, `${out} = true;`);
        } else {
          emitNestedChain(ctx, node.then, out);
        }
        ctx.depth--;
        emit(ctx, `}`);
        return;
      }

      case "swap-target": {
        const target = ctx.targetStack[ctx.targetStack.length - 1];
        if (!target) return;
        emit(ctx, `if (${target} != ${NONE} && ${target} != cell) {`);
        ctx.depth++;
        emit(ctx, `swap_cells(cell, ${target});`);
        emit(ctx, `${out} = true;`);
        ctx.depth--;
        emit(ctx, `}`);
        return;
      }

      case "move-target": {
        const target = ctx.targetStack[ctx.targetStack.length - 1];
        if (!target) return;
        const leavingId = registry.resolveType(node.leaving);
        emit(ctx, `if (${target} != ${NONE} && ${target} != cell) {`);
        ctx.depth++;
        emit(ctx, `copy_cell(cell, ${target});`);
        emit(ctx, `${writeTypeHelper(ctx, leavingId)}(cell);`);
        emit(ctx, `${out} = true;`);
        ctx.depth--;
        emit(ctx, `}`);
        return;
      }

      case "mutate-target": {
        const target = ctx.targetStack[ctx.targetStack.length - 1];
        if (!target) return;
        const elementId = registry.resolveType(node.element);
        const element = registry.elements[elementId];
        emit(ctx, `if (${target} != ${NONE}) {`);
        ctx.depth++;
        emit(ctx, `${writeTypeHelper(ctx, elementId)}(${target});`);
        for (const [field, value] of Object.entries(node.stateOverrides ?? {})) {
          const slot = element.stateSlots[field];
          if (slot === undefined) throw new Error(`Unknown state field ${field} for element ${element.name}`);
          emit(ctx, `states[${target} * ${stateStride}u + ${slot}u] = ${wgslFloat(value)};`);
        }
        emit(ctx, `${out} = true;`);
        ctx.depth--;
        emit(ctx, `}`);
        return;
      }

      case "destroy-target": {
        const target = ctx.targetStack[ctx.targetStack.length - 1];
        if (!target) return;
        emit(ctx, `if (${target} != ${NONE}) {`);
        ctx.depth++;
        emit(ctx, `${writeTypeHelper(ctx, registry.emptyId)}(${target});`);
        emit(ctx, `${out} = true;`);
        ctx.depth--;
        emit(ctx, `}`);
        return;
      }

      case "destroy-self": {
        emit(ctx, `${writeTypeHelper(ctx, registry.emptyId)}(cell);`);
        emit(ctx, `${out} = true;`);
        return;
      }

      case "write-self-state": {
        const slot = ctx.owner.state ? Object.keys(ctx.owner.state).indexOf(node.field) : -1;
        if (slot < 0) throw new Error(`writeSelf references undeclared self state field: ${node.field}`);
        const expr = `states[cell * ${stateStride}u + ${slot}u]`;
        emit(ctx, `${expr} = ${writeModeExpr(expr, node.value, node.mode)};`);
        emit(ctx, `${out} = true;`);
        return;
      }

      case "write-target-state": {
        const target = ctx.targetStack[ctx.targetStack.length - 1];
        if (!target) return;
        const helperName = `wt_slot_${helperCounter++}`;
        const cases: string[] = [];
        for (const element of registry.elements) {
          const slot = element.stateSlots[node.field];
          if (slot !== undefined) cases.push(`    case ${element.id}u: { return ${slot}u; }`);
        }
        ctx.helpers.set(
          helperName,
          [`fn ${helperName}(tpe: u32) -> u32 {`, `  switch tpe {`, ...cases, `    default: { return ${NONE}; }`, `  }`, `}`].join("\n")
        );
        emit(ctx, `if (${target} != ${NONE}) {`);
        ctx.depth++;
        emit(ctx, `let wslot = ${helperName}(types[${target}]);`);
        emit(ctx, `if (wslot != ${NONE}) {`);
        ctx.depth++;
        const expr = `states[${target} * ${stateStride}u + wslot]`;
        emit(ctx, `${expr} = ${writeModeExpr(expr, node.value, node.mode)};`);
        emit(ctx, `${out} = true;`);
        ctx.depth--;
        emit(ctx, `}`);
        ctx.depth--;
        emit(ctx, `}`);
        return;
      }

      case "if-self-state": {
        const slot = ctx.owner.state ? Object.keys(ctx.owner.state).indexOf(node.field) : -1;
        if (slot < 0) throw new Error(`ifSelfState references undeclared self state field: ${node.field}`);
        const cond = comparisonExpr(`states[cell * ${stateStride}u + ${slot}u]`, node.comparison, node.value);
        emit(ctx, `if (${cond}) {`);
        ctx.depth++;
        emitNestedChain(ctx, node.then, out);
        ctx.depth--;
        emit(ctx, `} else {`);
        ctx.depth++;
        emitNestedChain(ctx, node.else ?? [], out);
        ctx.depth--;
        emit(ctx, `}`);
        return;
      }

      case "if-neighbor-count": {
        const mask = maskForQuery(node.query);
        const countVar = gensym(ctx, "ncnt");
        emit(ctx, `var ${countVar} = 0u;`);
        emitScan(ctx, node.indexes, mask, () => {
          emit(ctx, `${countVar} = ${countVar} + 1u;`);
        });
        const cond = comparisonExpr(`f32(${countVar})`, node.comparison, node.value);
        emit(ctx, `if (${cond}) {`);
        ctx.depth++;
        emitNestedChain(ctx, node.then, out);
        ctx.depth--;
        emit(ctx, `} else {`);
        ctx.depth++;
        emitNestedChain(ctx, node.else ?? [], out);
        ctx.depth--;
        emit(ctx, `}`);
        return;
      }

      case "sequence": {
        const changedVar = gensym(ctx, "sq");
        emit(ctx, `var ${changedVar} = false;`);
        for (const step of node.steps) {
          const stepVar = gensym(ctx, "st");
          emit(ctx, `var ${stepVar} = false;`);
          emit(ctx, `{`);
          ctx.depth++;
          emitNodeSuccess(ctx, step, stepVar);
          ctx.depth--;
          emit(ctx, `}`);
          emit(ctx, `${changedVar} = ${changedVar} || ${stepVar};`);
        }
        emit(ctx, `if (${changedVar}) { ${out} = true; }`);
        return;
      }
    }
  }

  // ---- assemble per-type kernel bodies (inlined in the megakernel switch) ----
  const helpers = new Map<string, string>();
  const caseBodies: { id: number; body: string }[] = [];
  for (const element of registry.elements) {
    const program = element.definition.program;
    if (!program || element.dormant) continue;
    const ctx: EmitContext = {
      registry,
      owner: element.definition,
      stateStride,
      lines: [],
      helpers,
      nextId: 0,
      depth: 3,
      targetStack: [],
    };
    emit(ctx, `var done = false;`);
    emitChain(ctx, program, "done");
    caseBodies.push({ id: element.id, body: ctx.lines.join("\n") });
  }

  const parts: string[] = [];
  parts.push(`struct Params {
  ox: u32, oy: u32, px: u32, py: u32, epoch: u32,
  width: u32, height: u32, latticeWidth: u32,
}
@group(0) @binding(0) var<uniform> params: Params;
@group(0) @binding(1) var<storage, read_write> types: array<u32>;
@group(0) @binding(2) var<storage, read_write> ages: array<u32>;
@group(0) @binding(3) var<storage, read_write> states: array<f32>;

fn rngNext(st: ptr<function, u32>) -> u32 {
  *st = *st * 747796405u + 2891336453u;
  let word = ((*st >> ((*st >> 28u) + 4u)) ^ *st) * 277803737u;
  return (word >> 22u) ^ word;
}
fn rngFloat(st: ptr<function, u32>) -> f32 {
  return f32(rngNext(st) >> 8u) * (1.0 / 16777216.0);
}
fn rngBelow(st: ptr<function, u32>, n: u32) -> u32 {
  return min(u32(rngFloat(st) * f32(n)), n - 1u);
}

fn swap_cells(a: u32, b: u32) {
  let tmpType = types[a];
  types[a] = types[b];
  types[b] = tmpType;
  let tmpAge = ages[a];
  ages[a] = ages[b];
  ages[b] = tmpAge;${
    maxStateWidth > 0
      ? `
  for (var slot = 0u; slot < ${maxStateWidth}u; slot = slot + 1u) {
    let ai = a * ${stateStride}u + slot;
    let bi = b * ${stateStride}u + slot;
    let tmp = states[ai];
    states[ai] = states[bi];
    states[bi] = tmp;
  }`
      : ""
  }
}

fn copy_cell(src: u32, dst: u32) {
  types[dst] = types[src];
  ages[dst] = ages[src];${
    maxStateWidth > 0
      ? `
  for (var slot = 0u; slot < ${maxStateWidth}u; slot = slot + 1u) {
    states[dst * ${stateStride}u + slot] = states[src * ${stateStride}u + slot];
  }`
      : ""
  }
}`);

  if (helpers.size > 0) parts.push([...helpers.values()].join("\n\n"));

  const mainLines: string[] = [];
  mainLines.push(`@compute @workgroup_size(64)`);
  mainLines.push(`fn main(@builtin(global_invocation_id) gid: vec3<u32>) {`);
  mainLines.push(`  let lx = gid.x % params.latticeWidth;`);
  mainLines.push(`  let ly = gid.x / params.latticeWidth;`);
  mainLines.push(`  let x = lx * ${spacing}u + ((params.ox + params.px) % ${spacing}u);`);
  mainLines.push(`  let y = ly * ${spacing}u + ((params.oy + params.py) % ${spacing}u);`);
  mainLines.push(`  if (x >= params.width || y >= params.height) { return; }`);
  mainLines.push(`  let cell = y * params.width + x;`);
  mainLines.push(`  let pw = params.width;`);
  mainLines.push(`  let ph = params.height;`);
  mainLines.push(`  let sx = i32(x);`);
  mainLines.push(`  let sy = i32(y);`);
  mainLines.push(`  switch types[cell] {`);
  for (const { id, body } of caseBodies) {
    mainLines.push(`    case ${id}u: {`);
    mainLines.push(`      ages[cell] = ages[cell] + 1u;`);
    mainLines.push(`      var rng = ((cell + 1u) * 2891336453u) ^ (params.epoch * 747796405u) ^ 0x9e3779b9u;`);
    mainLines.push(`      rngNext(&rng);`);
    mainLines.push(body);
    mainLines.push(`    }`);
  }
  mainLines.push(`    default: {}`);
  mainLines.push(`  }`);
  mainLines.push(`}`);
  parts.push(mainLines.join("\n"));

  return {
    wgsl: parts.join("\n\n"),
    spacing,
    phases: spacing * spacing,
    stateStride,
    maxStateWidth,
    activeTypeCount: gpuTypes.length,
    unsupportedTypes,
  };
}
