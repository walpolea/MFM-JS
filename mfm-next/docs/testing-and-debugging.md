# Testing and debugging elements

Robust-first behavior is statistical, but authoring still benefits from deterministic tests. Test local semantics first, then inspect emergent behavior in the browser.

## Fast verification commands

From `mfm-next`:

```bash
npm run typecheck
npm test
```

From the repository root:

```bash
npm run validate:next:statistical
```

Use statistical validation when changing engine-facing execution semantics. Ordinary element authoring usually starts with typecheck plus targeted tests.

## Deterministic event tests

Create an `Engine`, paint atoms, invoke `runEventAt`, and inspect the result.

```js
import test from "node:test";
import assert from "node:assert/strict";
import { defineElement, Empty, Engine, fallInto } from "../dist/mfm-next.js";

test("granules fall into empty space", () => {
  const Granule = defineElement({
    name: "TEST_GRANULE",
    program: [...fallInto()],
  });
  const engine = new Engine({ width: 5, height: 5, elements: [Empty, Granule], seed: 1 });
  engine.paint(2, 1, Granule);
  engine.runEventAt(2, 1);

  assert.equal(engine.typeAt(2, 1), engine.resolve(Empty));
  assert.equal(engine.typeAt(2, 2), engine.resolve(Granule));
});
```

Useful assertions and inspection methods:

- `engine.typeAt(x, y)`
- `engine.typeNameAt(x, y)`
- `engine.readStateAt(x, y, field)`
- `engine.resolve(ElementDefinition)`
- `engine.grid.centers` for counting
- `engine.runtime.reset(cell)` for direct imperative event-window experiments

Choose tiny grids and controlled neighborhoods. If random selection makes a test broad, assert conservation and reachable outcomes rather than one exact target.

## Compiler validation

Programs normally compile to generated fast kernels. To check:

```js
engine.registry.elements[engine.resolve(MyElement)].kernel.name === "fastProgram"
```

To force the reference implementation while debugging:

```ts
programImplementation: "interpreted"
```

A good differential test runs the same initial scene and seed against auto/generated and interpreted variants and compares trajectories or summary invariants.

## Browser studio loop

Start the demo from the repository root:

```bash
npm run dev:next
```

Open the URL printed by Vite, usually:

```text
http://127.0.0.1:5173/?elements=studio
```

Useful workflow:

1. select or add an element;
2. edit name, color, classes, state, implementation kind, and rules;
3. apply and paint a test scene;
4. use **Apply + carry scene** when iterating so the current evolved scene survives the reload;
5. use **Snapshot scene as setup** when the painted scene should become the initial setup;
6. shift-click cells to inspect type, implementation tier, state, age, classifications, and neighborhood geometry.

File-backed reference modules are also useful:

```text
http://127.0.0.1:5173/?elements=/demo/custom-elements.ts
http://127.0.0.1:5173/?elements=/demo/mfmjs-elements.ts
```

## Scenes to test deliberately

Do not only test the ideal starting arrangement. Try at least:

- one isolated atom;
- a sparse field;
- a dense block;
- edges and corners;
- mixed elements competing for the same space;
- a damaged or partially erased structure;
- long-running evolution where decay/replication balance matters.

Robust-first behavior is about exactly those imperfect conditions.

## Common semantic traps

| Symptom | Likely cause | Check |
| --- | --- | --- |
| element duplicates unexpectedly | used `move` instead of `swap` | `move` copies self and overwrites target |
| element disappears or origin becomes resource | intentional/unintentional `move` leaving element | inspect `leaving` argument/default |
| movement never happens after a state write | normal fallthrough ended at successful `writeSelf` | use `sequence` or reorder rules |
| several branches act on different neighbors | separate `targetAny` rules reselect targets | use one `selectRandom` binding |
| impostor element reacts | string query matched a shared classification | use exact element definition query |
| chance almost never/always fires | one-in-`n` misunderstanding | `chance(4)` is probability `1/4` |
| target state write silently fails | target type does not declare the field | check schema or exact target type |
| agent freezes at edge | no valid `EMPTY` target and no fallback | reverse, turn, diffuse, or decay |
| structure never repairs | stale links assumed valid | validate links every event and decay orphans |
| population explodes | replication lacks local feedback | density count, energy, consumers, or decay |
| behavior works in tests but not live scene | crowded targets no longer match | test dense and mixed scenes |

## Debugging order

1. Reproduce in a tiny deterministic test.
2. Check selected target geometry.
3. Check exact-type versus classification matching.
4. Check fallthrough versus `sequence`.
5. Check probability denominators.
6. Check state reset/copy semantics for `mutate`, `move`, and `swap`.
7. Inspect in the browser studio only after local semantics are understood.

Fix the semantic cause rather than adding more rules that mask it.
