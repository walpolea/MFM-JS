---
name: mfm-elements
description: Design, implement, debug, and validate mfm-next declarative elements and custom element modules
argument-hint: "[element idea, module, or bug]"
allowed-tools:
  - read
  - grep
  - glob
  - exec
  - edit
  - write
---

You are authoring elements for `mfm-next`, the typed-array/parallel MFM engine in this repository. Treat `mfm-next/ELEMENTS.md` as the authoritative developer API. Read it before designing or changing elements unless you have already read it in this session.

## Required orientation

Read or inspect these files as needed:

- `mfm-next/ELEMENTS.md` — authoring API and semantics
- `mfm-next/docs/README.md` — task-oriented robust-first element-builder guide index
- `mfm-next/demo/custom-elements.ts` — working browser module example
- `mfm-next/src/elements/core/` — one file per standard Sand/Water/DReg element implementation
- `mfm-next/src/elements/mfmjs/` — one file per legacy mfm-js compatibility element port
- `mfm-next/src/compiler/program.ts` — actual declarative IR semantics
- `mfm-next/test/core.test.mjs` — deterministic authoring/test patterns

Do not guess semantics from old `mfm-js`; `mfm-next` uses typed numeric state, exact type ids, and explicit query semantics.

## Authoring preferences

Prefer this order:

1. **Declarative `program` rules** for local physics, movement, reactions, probabilities, counts, and state.
2. **Imperative `behavior`** for prototypes or mechanisms not expressible in the IR yet.
3. **Expert `kernel`** only when hand-optimization is the explicit goal.

Use fluent target rules where possible:

```ts
targetAny(EW.S).is("EMPTY").swap()
targetAny(EW.HORIZONTAL).is("EMPTY").chance(2).swap()
neighborCount(EW.ADJACENT8WAY, Fizz).gte(3, [rules])
```

Use low-level `selectRandom` when several branches/actions must act on the same randomly selected target. Separate `targetAny` rules reselect targets independently.

## Fast-kernel awareness

The compiler generates a flattened numeric kernel for the complete current declarative IR: target binding, aggregate `swapAny`/`moveAny`, exact/classification queries, static or self-state chances, self/target/state/neighbor-count branches, `sequence`, target swap/move/mutate/destroy actions, self destruction, and self/target state writes. Numeric mutation state overrides are supported. Generation failure or out-of-window indexes still fall back to the slower closure-compiled reference implementation. That fallback is correct, just slower. When optimizing a hot element, verify the generated/fast path with the compiler tests or `kernel.name` in a scratch Node script; `programImplementation: "interpreted"` forces the reference path for debugging or differential validation.

## Semantic traps to check

- Program arrays are ordered **fallthrough** chains: once a rule succeeds, later rules do not execute in that event.
- `writeSelf` normally succeeds, so by itself it terminates a rule chain. Use `sequence([...])` for independent actions that must all happen.
- `sequence` is not a conditional branch; it executes every step.
- `chance(4)` means one-in-four, not 4%. `{ selfState: "field" }` reads the state value as that denominator.
- Strings are classification queries. Element definitions and numeric ids are exact-type queries.
- Every element is addressable by its type name in string queries, but type names do not consume classification bits. Use exact element definitions when identity matters.
- `move` copies self to the target and writes the leaving element at the origin. `mutate` changes the target in place. `swap` exchanges full state.
- A module's `elements` array must contain `EMPTY` first and must have stable ordering because workers independently reconstruct the registry.
- Some geometric `EW` sets contain the origin where their original MFM geometric definition does; check `src/core/offsets.ts` before relying on them for non-EMPTY queries.

## Implementation workflow

When asked to create or alter an element:

1. Clarify the intended local physics in terms of sensing, conditions, and actions within the 41-site event window.
2. Design the smallest declarative rule set that expresses it.
3. Use named `EW` sets rather than raw numeric indexes where practical.
4. Declare state fields before referencing them in state-driven chances, comparisons, or writes.
5. Add the element to a module's `elements` array, preserving `EMPTY` first.
6. Optionally provide or update `setup(engine, { width, height, paintRect })` so the browser demo creates a meaningful test scene.
7. Add a deterministic test when semantics are nontrivial: create an `Engine`, paint atoms, use `runEventAt`, then inspect `typeAt`, `typeNameAt`, or `readStateAt`.

## Verification workflow

Run targeted verification first:

```bash
cd mfm-next
npm run typecheck
npm test
```

For browser validation, prefer the studio loop:

```text
http://127.0.0.1:5174/?elements=studio
```

Use the structured **Element studio** editor first: select or add an element, then edit its name, color, classification chips, state object literal, implementation kind, and code. The studio regenerates a plain-JavaScript module automatically; the generated source remains available as an advanced escape hatch. Choose **Apply + carry scene** when iterating on behavior because it snapshots the live grid before reloading and preserves same-name elements' positions, state, age, colors, and dynamic classifications. Choose **Apply & reload** when intentionally restarting from procedural setup or the active scene snapshot. **Snapshot scene as setup** captures a painted/evolved scene as initial setup; **Clear snapshot** returns to setup code.

Studio modules are plain JavaScript and import the API from `/src/main.ts`; applying reloads the page, recompiles the module in the main thread and workers, and preserves the source in browser localStorage. Display-name renames keep generated variables stable and record type-history so snapshots can migrate old atoms. For the file-backed examples instead of the editable studio, use:

```text
http://127.0.0.1:5174/?elements=/demo/custom-elements.ts
http://127.0.0.1:5174/?elements=/demo/mfmjs-elements.ts
```

The second module demonstrates the imperative legacy mfm-js compatibility catalog: colored granular variants, structural walls/builders, Goops, SwapLines, ForkBomb/AntiForkBomb, linked SwapWorms, Loopers, Wanderers, Directors, Swamp organisms, HardCell3, WormTrap, MeshNet, Sentry, and Signal. Legacy headings, phases, modes, statuses, and SwapLine line identities are numeric state in these ports; inspect `src/elements/mfmjs/wayfinding.ts` before changing directional agents. Looper trails use exact inert trail element types rather than active Directors.

If the dev server is not running, start it from the repository root with `npm run dev:next`. Verify that:

- the module loads with an empty page-level error message;
- the custom elements appear in the palette;
- painting works;
- pause/reset/clear still work;
- the visual behavior matches the intended physics;
- shift-click inspection reports the expected type, implementation tier, state, and neighborhood;
- site AER and the per-tile AER range/overlay are plausible.

Run broader validation before committing engine-facing changes:

```bash
npm run validate:next:statistical
```

Run `npm run bench:next:tile:matrix` if the change affects hot declarative execution. Use `MFM_MATRIX_REPS=2` or `3` for more robust comparisons and pause/close interactive browser demos first because their workers compete for CPU. Benchmarks on this machine are noisy; compare trends, not single-digit differences.

## Debugging guidance

When behavior is wrong, do not rebuild blindly:

- check whether the wrong target is being selected;
- check exact-type versus classification matching;
- check fallthrough versus `sequence` semantics;
- check whether a state-driven probability denominator is zero or very large;
- use a tiny deterministic `runEventAt` test before browser debugging;
- remember that browser workers execute continuously, so transient initial scenes may rapidly evolve away.

## Output expectations

When reporting completed element work, summarize:

- the physics rules implemented;
- whether the element uses `program`, `behavior`, or `kernel`;
- tests/browser verification performed;
- any expressiveness gap discovered in the declarative IR.
