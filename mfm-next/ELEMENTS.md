# mfm-next element authoring API

`mfm-next` keeps the MFM authoring model—small local rules reading and mutating a radius-4 event window—while storing atoms in typed arrays and compiling common rule shapes into fast numeric kernels.

There are three ways to implement an element:

| Tier | Use when | Execution |
| --- | --- | --- |
| `program` | Most local physics: movement, reactions, probabilities, state, neighbor counts | Compiled declarative rules; preferred fast path |
| `behavior` | Prototyping or logic not yet expressible declaratively | unrestricted JavaScript, slower fallback |
| `kernel` | Expert hand-optimized implementations | direct numeric runtime access |

The intended workflow is to prototype freely, then lower stable hot-path behavior into `program` rules.

## Documentation guides

This file is the API reference. For a task-oriented authoring path, use the guides in `mfm-next/docs/`:

- [Robust-first element design](./docs/robust-first-design.md)
- [The event window](./docs/event-window.md)
- [Declarative program rules](./docs/program-rules.md)
- [Imperative behaviors and capabilities](./docs/imperative-behaviors.md)
- [Interaction patterns](./docs/interaction-patterns.md)
- [Testing and debugging](./docs/testing-and-debugging.md)
- [Authoring abstraction opportunities](./docs/abstraction-opportunities.md)

## Defining elements

```ts
import { defineElement, EW, targetAny } from "mfm-next";

export const Fizz = defineElement({
  name: "FIZZ",
  color: 0x20e0ff,
  classes: ["FIZZ", "GAS"],
  state: {
    energy: 3,
  },
  program: [
    targetAny(EW.ADJACENT4WAY).is("EMPTY").swap(),
  ],
});
```

Fields:

| Field | Meaning |
| --- | --- |
| `name` | Required unique type name. Registration is uppercase-insensitive. |
| `symbol` | Optional short display symbol. |
| `color` | RGB number used by renderers. |
| `classes` | Classification tags shared by atoms of this type. |
| `state` | Named numeric state fields and defaults. |
| `program` | Ordered declarative rules. |
| `programImplementation` | Optional compiler mode: omitted/`"auto"` prefers generated kernels; `"interpreted"` forces the reference closure compiler for debugging and differential validation. |
| `behavior` | Imperative JavaScript behavior fallback. |
| `kernel` | Expert numeric kernel. |
| `dormant` | Explicitly override automatic dormancy detection. |
| `accessRadius` | Optional certified maximum event-window read/write distance (0–4). Declarative `program` elements are analyzed automatically; imperative `behavior`/`kernel` elements default conservatively to radius 4. Certify a smaller honest radius to shrink tile-boundary locking zones in parallel execution—an incorrect certification is a thread-safety bug. |

Every element type is addressable by its own type name in string queries, and merely registering a type does not allocate one of the 32 dynamic classification bits for that name. However, declarative compilation currently allocates a classification bit for each distinct string query it compiles, including type-name strings. Prefer element definitions for exact identity; they are clearer and avoid that bit pressure. Additional entries in `classes` are OR-ed into the initial classification bits.

### Source layout

Built-in elements live one-per-file under `src/elements/core/`; legacy mfm-js compatibility ports live one-per-file under `src/elements/mfmjs/`. Each folder has a small `index.ts` barrel that preserves the public exports. When adding an element, create a new PascalCase file named after the exported element rather than extending a shared implementation file.

## Registering elements and browser modules

A browser element module exports an `elements` array. `EMPTY` must be type id zero:

```ts
import { Empty } from "../src/main";

export const elements = [Empty, Fizz, Absorber];
```

Load it in the demo with the origin printed by Vite, for example:

```text
http://127.0.0.1:5173/?elements=/demo/custom-elements.ts
```

Vite uses port 5173 when it is free and may choose 5174 or another nearby port when multiple workspace demos are running.

The module is loaded independently in the main thread and every worker. Therefore:

- all workers must receive the same module URL;
- element order must be stable;
- definitions do not need object identity across worker boundaries;
- registration order determines numeric type ids.

A module may export an optional scene setup:

```ts
export function setup(engine, { width, height, paintRect }) {
  paintRect(Fizz, 20, 20, width - 20, height - 20, 0.15);
}
```

See `demo/custom-elements.ts` for a working example.

### In-browser element studio

The demo includes a first authoring loop. Open:

```text
http://127.0.0.1:5173/?elements=studio
```

or choose **Element studio** in the demo. The studio has two layers:

1. a structured per-element editor with an element list plus name, color, classification chips, state object, implementation kind (`program` array or `behavior` body), and code;
2. the generated plain-JavaScript module source as an advanced escape hatch.

Structured edits regenerate the module source after a short debounce. Generated variables intentionally remain stable across display-name renames so setup code and exact-type references do not break merely because an element was renamed. Renames are also tracked so scene snapshots can migrate atoms from the old type name to the new one.

Choose **Apply & reload** to compile the module and start from the configured setup or active snapshot. Choose **Apply + carry scene** to snapshot the live grid immediately before reloading; same-name elements then keep their positions, ages, numeric state, colors, and dynamic classifications across the reload. This is snapshot-based hot reload: the page still reloads, but the evolved scene is carried forward. **Snapshot scene as setup** uses the same capture mechanism without applying the module, turning a painted or evolved scene into the initial setup. **Clear snapshot** returns to the procedural setup code.

The edited module is stored in browser `localStorage`, compiled as a JavaScript blob module, and loaded independently by the main thread and workers. Compilation errors remain visible in the page while the source stays editable.

Studio modules must be plain browser JavaScript rather than TypeScript. Import the authoring API with:

```js
import { defineElement, Empty, EW, targetAny } from "/src/main.ts";
```

The studio rewrites that root-relative import to the current dev-server origin so it also resolves inside worker-created blob modules. `demo/studio-template.txt` is a compact file-backed example of the same module shape.

Shift-click the canvas to inspect a cell. The inspector shows the element implementation tier (`compiled program`, JavaScript `behavior`, `kernel`, or dormant/data), state fields, age, classifications, and a text diagram of the surrounding radius-4 event-window shape. The **Tile AER overlay** button visualizes the most recent per-tile average event rates over the simulation canvas.

A broad mfm-js compatibility demo is available with:

```text
http://127.0.0.1:5173/?elements=/demo/mfmjs-elements.ts
```

The module registers 63 types (including `EMPTY`): the standard core elements, colored/floaty/bubbly granular materials, structural walls and builders, Goop variants, SwapLines, ForkBomb/AntiForkBomb, SwapWorm sizes, Looper variants, Wanderer variants, Directors, Swamp organisms, HardCell3 sizes, WormTrap, MeshNet, Sentry, and Signal. The implementations are intentionally user-level imperative `behavior` ports because linked-agent bookkeeping, directional movement, object-valued legacy state, and multi-step structure maintenance are not yet expressible in the declarative IR.

The compatibility layer uses numeric state rather than legacy strings/functions/objects. Sixteen clockwise headings are encoded as `0..15` in the order `E, ESE, SE, SSE, S, SSW, SW, WSW, W, WNW, NW, NNW, N, NNE, NE, ENE`. Legacy mode, phase, and status strings are likewise encoded numerically. Directional families are consolidated where practical: for example `Director` uses a numeric `pointing` state and `SwapLine` uses numeric `heading`/`lineId` state, while common legacy variants such as `FLY`, `WONKY LOOPER`, `SMOLSW`, `BIGSW`, wall-decay durations, HardCell sizes, Goop variants, and builder grids are separate element definitions. Dynamic legacy string classifications such as per-HardCell-local ids are represented with explicit numeric state and query logic. Looper trail segments use exact `LOOP WALL`, `LOOP DIRECTOR`, and `WONKY DIRECTOR` types so decaying trails do not actively redirect their creators, and SwapLines use line ids to preserve same-line cohesion without deadlocking against independent lines.

## Event-window coordinates

An event is centered on one site. The event window contains 41 sites in a radius-4 diamond. Index zero is the center:

```text
  .   .   .   .  38   .   .   .   .
  .   .   .  31  22  33   .   .   .
  .   .  25  15  10  17  27   .   .
  .  29  13   5   2   7  19  35   .
 37  21   9   1   0   4  12  24  40
  .  30  14   6   3   8  20  36   .
  .   .  26  16  11  18  28   .   .
  .   .   .  32  23  34   .   .   .
  .   .   .   .  39   .   .   .   .
```

Prefer named `EW` sets over raw indexes:

| Constant | Indexes/meaning |
| --- | --- |
| `EW.N`, `EW.S`, `EW.W`, `EW.E` | immediate cardinal directions |
| `EW.NW`, `EW.SW`, `EW.NE`, `EW.SE` | immediate diagonals |
| `EW.ADJACENT4WAY` | immediate cardinal neighbors |
| `EW.ADJACENT8WAY` | immediate cardinal and diagonal neighbors |
| `EW.HORIZONTAL` | immediate west/east |
| `EW.N_DIAGONALS`, `EW.S_DIAGONALS` | upper/lower diagonal pairs |
| `EW.N_TRIAD`, `EW.S_TRIAD` | cardinal plus diagonals toward north/south |
| `EW.LAYER1` … `EW.LAYER4` | Manhattan-distance layers |
| `EW.N_QUADRANT` etc. | directional quadrant sets |
| `EW.ALLADJACENT` | every event-window site except the origin |

## Query semantics

Rules and imperative event-window methods accept a `TypeQuery`.

- A **string** is a type-name-or-classification query:

```ts
targetAny(EW.S).is("WATER")
```

- An **element definition** is an exact-type query:

```ts
targetAny(EW.S).is(WaterProgram)
```

- A **number** is an exact numeric type id.
- An **array** is an OR query:

```ts
targetAny(EW.S).is(["WATER", "EMPTY"])
```

Because string queries special-case registered type names as well as classification bits, strings often appear to match exact types. No automatic per-type classification bit is allocated merely by registration. Use element definitions when exact identity matters, especially when another element may intentionally share a classification.

## Program rule ordering

A `program` is an ordered rule chain with fallthrough semantics. Each rule is tried in order. Once one returns success, later rules do not run during that event.

This is ideal for movement priority:

```ts
program: [
  targetAny(EW.S).is("EMPTY").swap(),
  targetAny(EW.S_DIAGONALS).is("EMPTY").swap(),
]
```

It is not ideal for independent effects. For example, a state write normally succeeds and would prevent a later movement rule from running. Use `sequence` when multiple independent actions must all execute:

```ts
sequence([
  targetAny(EW.ADJACENT8WAY).is(Fizz).mutate(Res),
  writeSelf("flashes", 1, "add"),
])
```

`sequence` executes every step and succeeds if any step succeeded.

## Fluent target rules

`target(index)` targets one event-window index. `targetAny(indexes)` uniformly chooses one valid candidate from a set. `.is(query)` filters candidates before selection.

Actions:

```ts
targetAny(EW.S).is("EMPTY").swap();
targetAny(EW.S).is("EMPTY").move();
targetAny(EW.S).is("EMPTY").mutate(Fizz);
targetAny(EW.ADJACENT4WAY).is(Fizz).destroy();
targetAny(EW.ADJACENT4WAY).is(Fizz).write("energy", 1, "add");
```

Probabilities use the MFM `oneIn` convention: `chance(4)` means a 1-in-4 probability, not 4% or probability 4.

```ts
targetAny(EW.HORIZONTAL)
  .is("EMPTY")
  .chance(2)
  .swap();
```

A probability can come from the acting atom's state. The state value is the denominator:

```ts
targetAny(EW.ADJACENT4WAY)
  .is("EMPTY")
  .chance({ selfState: "pReplicate" })
  .move();
```

`.then(actions)` is the escape hatch for target-bound low-level actions:

```ts
targetAny(EW.ADJACENT4WAY)
  .is("EMPTY")
  .then([
    // actions compiled against the selected target
  ]);
```

Within a target binding, actions such as `swapTarget()` and `moveTarget()` refer to the selected site rather than reselecting a neighbor.

## Movement semantics

The core actions are distinct:

- `swap` exchanges self and target, including state.
- `move` copies self into target, then writes the `leaving` element—or `EMPTY` by default—at the origin.
- `mutate` replaces the target element in place; self does not move.
- `destroy` writes `EMPTY` at the target.

Strings in these element-input positions (`leaving` or the element passed to `mutate`) resolve exact registered type names. That is different from strings in query positions, which match type names or classifications.

DReg replication therefore uses `move`: the target receives a copy while the origin may become another element or empty.

## Declarative physics combinators

A small higher-level movement vocabulary is available for common material physics. These helpers return ordinary program nodes and compile through the same declarative path as hand-written rules:

| Helper | Meaning |
| --- | --- |
| `diffuseInto(query?, chance?)` | adjacent 4-way diffusion swap |
| `diffuse8Into(query?, chance?)` | adjacent 8-way diffusion swap |
| `fallInto(query?, chance?)` | straight-down then down-diagonal falling rules |
| `flowInto(query?, chance?)` | downward then horizontal liquid spreading rules |
| `riseInto(query?, chance?)` | upward then horizontal spreading rules |
| `sinkInto(query?, chance?)` | downward-triad displacement through a fluid query, default `"WATER"` |
| `floatInto(query?, chance?)` | upward-triad displacement through a fluid query, default `"WATER"` |

`fallInto`, `flowInto`, and `riseInto` return arrays, so spread them into the program chain:

```ts
program: [
  ...fallInto(),
  sinkInto("WATER"),
]
```

For multi-rule helpers, an optional chance wraps the whole movement priority chain once rather than rolling independently for each direction. They are conveniences, not privileged physics. Write explicit `targetAny` rules when an element needs different geometry or priority.

## State

Declare state fields on the element:

```ts
state: {
  energy: 3,
  charge: u32(0),
  temperature: f32(20),
}
```

Numeric defaults are accepted. Explicit scalar helpers are available: `u8`, `u16`, `u32`, `i8`, `i16`, `i32`, `f32`, and `f64`.

State operations in declarative programs:

```ts
writeSelf("energy", 1);              // set
writeSelf("energy", 1, "add");
writeSelf("energy", 1, "subtract");
writeSelf("energy", 2, "multiply");
writeSelf("energy", 2, "divide");

writeTarget("charge", 5);
writeTarget("charge", 1, "add");
```

Conditional state comparisons:

```ts
ifSelfState("energy", "lte", 1, [destroySelf()]);
```

Comparisons are `eq`, `ne`, `lt`, `lte`, `gt`, and `gte`.

## Neighbor counting

`neighborCount` compiles spatial counting conditions:

```ts
neighborCount(EW.ADJACENT8WAY, Fizz).gte(3, [
  targetAny(EW.ADJACENT8WAY).is(Fizz).mutate(Res),
]);
```

Available comparisons mirror state comparisons:

```ts
.eq(value, then, otherwise?)
.ne(value, then, otherwise?)
.lt(value, then, otherwise?)
.lte(value, then, otherwise?)
.gt(value, then, otherwise?)
.gte(value, then, otherwise?)
```

The query is optional. Omitting it counts all valid event-window sites in the index set.

## Generated fast kernels

The compiler first attempts to lower a whole `program` into a generated numeric kernel. The generated path covers the complete current declarative IR:

- `selectRandom` / fluent `target` and `targetAny` target binding
- aggregate `swapAny` and `moveAny`
- exact-type and classification queries
- static and self-state-driven `chance`
- `ifSelf`, `ifTarget`, `ifSelfState`, and `neighborCount` branches
- `sequence`
- `swapTarget`, `moveTarget`, `destroyTarget`, and `mutateTarget` (including numeric state overrides)
- `destroySelf`, `writeSelf`, and dynamic `writeTarget` state operations

Generated kernels inline matcher bits, event-window indexes, target selection, probabilities, comparison operations, and state slots. Small candidate sets are evaluated without loop or closure dispatch overhead. Sand, Water, and DReg-style interactions use this path.

If generation fails or indexes fall outside the fixed event-window geometry, the program falls back to the slower closure-composed reference compiler rather than using a hybrid fast/slow split. Author-visible rule semantics are intended to remain the same across both paths. Generated source embeds numeric ids, bits, indexes, state slots, and probabilities only; author-controlled strings are never interpolated as code. Set `programImplementation: "interpreted"` on an element definition to force the reference compiler when debugging or differential-testing the generated path.

## Low-level program nodes

The fluent helpers compile to ordinary program nodes. They can be composed directly when branch structure is clearer:

```ts
selectRandom(EW.ADJACENT4WAY, [
  ifTarget(
    "EMPTY",
    [
      chance({ selfState: "pDREG_CREATE" }, [moveTarget("DREG_PROGRAM")]),
      chance({ selfState: "pRES_CREATE" }, [moveTarget("RES")]),
      swapTarget(),
    ],
    [
      ifTarget("DREG", [chance({ selfState: "pDREG_DESTROY" }, [moveTarget()])]),
      chance({ selfState: "pANY_DESTROY" }, [moveTarget()]),
    ]
  ),
]);
```

Important low-level constructors include:

- `selectRandom(indexes, rules, query?)`
- `ifTarget(query, then, otherwise?)`
- `ifSelf(query, then, otherwise?)`
- `ifSelfState(field, comparison, value, then, otherwise?)`
- `chance(oneIn, rules)`
- `swapAny(indexes, query?, chance?)`
- `moveAny(indexes, query?, leaving?, chance?)`
- `swapTarget()`, `moveTarget(leaving?)`, `mutateTarget(element, state?)`, `destroyTarget()`
- `writeSelf(...)`, `writeTarget(...)`
- `neighborCount(...)`
- `sequence(...)`

Use `selectRandom` when several branches must act on the same randomly selected neighbor. Separate `targetAny` rules each perform a new selection.

## Imperative behavior fallback

For logic not yet represented declaratively, use `behavior`:

```ts
export const Probe = defineElement({
  name: "PROBE",
  state: { energy: 3 },
  behavior: (self, ew) => {
    const energy = self.read("energy") ?? 0;
    if (energy <= 1) {
      ew.destroy(0);
      return;
    }

    self.write("energy", energy - 1);
    const target = ew.firstRandom(EW.ADJACENT4WAY, "EMPTY");
    if (target >= 0) ew.mutate(target, "PROBE", { energy: energy - 1 });
  },
});
```

Useful event-window methods include:

- `ew.exists(index)`, `ew.type(index)`, `ew.typeName(index)`
- `ew.is(index, query)`, `ew.any(indexes, query)`, `ew.all(indexes, query)`
- `ew.count(indexes, query?)`
- `ew.firstRandom(indexes, query?)`
- `ew.filter(indexes, query?, oneRandom?)`
- `ew.read(index, field)`, `ew.write(index, field, value)`
- `ew.swap(target, origin?)`
- `ew.move(target, leaving?, origin?, leavingState?)`
- `ew.mutate(target, element, state?)`
- `ew.destroy(target?)`
- `ew.random`

Useful self methods include:

- `self.read(field)`, `self.write(field, value)`
- `self.is(query)`
- `self.classifyAs(name)`, `self.declassify(name)`
- `self.age`

Reusable imperative capabilities are exported for common robust-first mechanisms:

- granular/fluid swaps: `swapRandom`, `swap.down`, `swap.side`, `swap.slip`, `swap.patrol`, `swap.patrol8`, `swap.sink`, and `swap.float`;
- finite lifetimes: `decay(self, ew, lifeSpan, deathChance)` and `makeDecay(...)`;
- directional agents: `randomHeading`, `moveDirectionally`, `swapDirectionally`, `frontIndexes`, `reverseHeading`, `slightRandomHeading`, `headingAfterMove`, and related wayfinding helpers;
- cohesion and spacing: `makeAttractor`, `makeAvoider`, and `makeRepeller`.

These helpers use `(self, ew)` ordering when they operate as element capabilities. See `docs/imperative-behaviors.md` for details and examples.

Imperative behavior is fully expressive but cannot yet be compiled to the fastest backends. Prefer declarative rules for common high-frequency physics.

## Testing and validation

Useful commands from the repository root:

```bash
npm run typecheck
npm test
npm run validate:next:statistical
npm run bench:next
npm run bench:next:tile:matrix
```

For a small deterministic test, construct an `Engine`, paint atoms, invoke `runEventAt`, and inspect `typeAt`, `typeNameAt`, or `readStateAt`. Use `engine.registry.classificationNamesForBits(bits)` when a test or tool needs to decode atom classification bits. The tests in `mfm-next/test/core.test.mjs` contain compact examples.

## Current limitations

- Branch-heavy fluent authoring is still primitive; complex interactions use low-level nodes.
- The studio hot-reload path is snapshot-based and still reloads the page; true in-place module replacement and file synchronization are not implemented yet.
- Scene snapshots are currently verbose JSON embedded in the generated module and `localStorage`; very dense scenes may exceed storage or become expensive to regenerate. Compression/chunking is planned.
- Declarative programs do not yet expose every imperative capability.
- State storage currently uses a fixed per-site stride; unusually large schemas require engine configuration.
- GPU/WASM backends are planned after the rule IR stabilizes.
