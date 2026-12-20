# Declarative program rules

`program` is the preferred implementation tier for common local physics. Programs are ordered rule chains that compile into fast numeric kernels while preserving the event-window authoring model.

Use `behavior` when prototyping or when a mechanism is not yet expressible in the rule language. Use `kernel` only for expert hand optimization.

## Rule-chain semantics

A program is an ordered **fallthrough** chain:

1. try the first rule;
2. if it succeeds, the event ends;
3. if it fails, try the next rule.

```ts
program: [
  targetAny(EW.S).is("EMPTY").swap(),
  targetAny(EW.S_DIAGONALS).is("EMPTY").swap(),
]
```

This is a priority order: straight down first, then either downward diagonal.

`sequence` is different. It executes every step and succeeds if any step succeeded:

```ts
sequence([
  targetAny(EW.ADJACENT8WAY).is(Food).destroy(),
  writeSelf("fed", 1, "add"),
])
```

Use `sequence` only when the effects are intended to be independent. A common trap is placing `writeSelf` in a normal chain: state writes normally succeed, so they terminate fallthrough and prevent later movement rules from running.

## Target rules

`target(index)` targets one index. `targetAny(indexes)` randomly selects one valid candidate from a set. `.is(query)` filters candidates before selection.

```ts
targetAny(EW.S).is("EMPTY").swap();
targetAny(EW.N).is("WATER").write("charge", 1, "add");
```

If no valid candidate matches, the rule fails and the chain falls through.

When several branches must use the same randomly selected target, use low-level `selectRandom`. Separate `targetAny` rules perform independent selections.

## Queries

| Query form | Meaning | Example |
| --- | --- | --- |
| string | type-name-or-classification query | `"WATER"`, `"MOVABLE"` |
| element definition | exact type query | `WaterProgram` |
| number | exact numeric type id | `3` |
| array | OR of the above | `["EMPTY", Tunnel]` |

Every type can be found by its own type name in a string query, and registering a type does not by itself allocate a classification bit. However, declarative compilation currently allocates a bit for each distinct string query, including type-name strings. Because strings match classifications as well as type names, use element definitions when exact identity matters; doing so also avoids classification-bit pressure.

Example:

```ts
classes: ["SAND", "MOVABLE"]

targetAny(EW.S).is("MOVABLE")  // any movable family member
targetAny(EW.S).is(Sand)       // exact SAND only
```

Do not confuse query positions with element-input positions. In `.move(leaving)`, `.mutate(element)`, `moveTarget(leaving)`, and `mutateTarget(element)`, a string is an exact registered type reference. That is useful inside a self-replicating element definition, where the element variable cannot yet be referenced:

```ts
targetAny(EW.ADJACENT4WAY).is("EMPTY").move("MY_REPLICATOR")
```

The `"EMPTY"` after `.is` is a query; the `"MY_REPLICATOR"` passed to `.move` is the exact type to leave behind.

## Movement actions are not interchangeable

| Action | Meaning | Robust-first use | Trap |
| --- | --- | --- | --- |
| `swap` | exchange complete atoms, including state | physical relocation while preserving both atoms | target may be non-empty if query allows it |
| `move` | copy self into target, then write `leaving` at the origin | replication, trail laying, directed motion | overwrites target contents; not a simple non-destructive move |
| `mutate` | replace target in place | emitters, transformation, construction | resets type, age, classifications, and state to defaults unless overridden |
| `destroy` | write `EMPTY` at target | consumption, decay, recycling | permanent unless another mechanism restores material |

For ordinary material motion into `EMPTY`, `swap` is usually the right primitive. `move` is appropriate when copying/replication is intended or when the origin deliberately becomes a trail/resource element.

## Probabilities

`chance(n)` means one-in-`n`:

```ts
targetAny(EW.ADJACENT4WAY).is("EMPTY").chance(4).swap(); // probability 1/4
```

The denominator can come from self state:

```ts
export const Replicator = defineElement({
  name: "REPLICATOR",
  state: { pReplicate: 100 },
  program: [
    targetAny(EW.ADJACENT4WAY)
      .is("EMPTY")
      .chance({ selfState: "pReplicate" })
      .move("REPLICATOR"),
  ],
});
```

Large denominators mean rarer events. A denominator of `0` never succeeds.

## State

Declare numeric state fields and defaults:

```ts
state: {
  energy: 3,
  charge: u32(0),
  temperature: f32(20),
}
```

Numeric defaults are accepted. Explicit scalar helpers are `u8`, `u16`, `u32`, `i8`, `i16`, `i32`, `f32`, and `f64`.

Declarative writes:

```ts
writeSelf("energy", 1);              // set
writeSelf("energy", 1, "add");
writeSelf("energy", 1, "subtract");
writeSelf("energy", 2, "multiply");
writeSelf("energy", 2, "divide");

writeTarget("charge", 5);
writeTarget("charge", 1, "add");
```

Conditional comparisons:

```ts
ifSelfState("energy", "lte", 1, [destroySelf()]);
```

Comparisons are `eq`, `ne`, `lt`, `lte`, `gt`, and `gte`.

Important storage semantics:

- `swap` carries state with both atoms;
- `move` copies state to the target;
- `mutate` resets state to the new element's defaults plus explicit overrides;
- target writes fail if the target's current type does not declare that field.

## Neighbor counting

`neighborCount` is the declarative density-feedback primitive:

```ts
neighborCount(EW.ADJACENT8WAY, Fizz).gte(3, [
  targetAny(EW.ADJACENT8WAY).is(Fizz).destroy(),
]);
```

Available comparisons are `eq`, `ne`, `lt`, `lte`, `gt`, and `gte`, each with optional `otherwise` branches.

This is one of the most useful robust-first tools because it replaces global population control with local homeostasis.

## High-level physics combinators

`src/compiler/physics.ts` provides the first small user-level physics vocabulary. These helpers compile down to ordinary program rules; they are not privileged engine magic.

| Helper | Rules produced | Typical use |
| --- | --- | --- |
| `diffuseInto(query = "EMPTY", chance?)` | one adjacent-4-way swap rule | neutral random diffusion |
| `diffuse8Into(query = "EMPTY", chance?)` | one adjacent-8-way swap rule | looser diffusion |
| `fallInto(query = "EMPTY", chance?)` | down, then down-diagonal swap rules | granular falling |
| `flowInto(query = "EMPTY", chance?)` | down, then horizontal equator swap rules | liquid spreading |
| `riseInto(query = "EMPTY", chance?)` | up, then horizontal equator swap rules | bubbles/gas rising |
| `sinkInto(query = "WATER", chance?)` | downward triad displacement swap | heavier material sinking through fluid |
| `floatInto(query = "WATER", chance?)` | upward triad displacement swap | buoyant material floating through fluid |

Use array-producing helpers with spread:

```ts
import { defineElement, fallInto, sinkInto } from "../src/main";

export const SandLike = defineElement({
  name: "SANDLIKE",
  classes: ["SAND", "MOVABLE"],
  program: [
    ...fallInto(),
    sinkInto("WATER"),
  ],
});
```

The optional chance uses the same one-in-`n` convention as the low-level API. For multi-rule helpers such as `fallInto`, the chance wraps the whole movement priority chain once rather than rolling independently for straight and diagonal movement. These helpers are intentionally transparent; if the exact geometry is wrong for your element, write the equivalent `targetAny` rules directly.

## Branch-heavy interactions

Use `selectRandom` when the same target must participate in multiple conditional branches:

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

The fluent layer is deliberately small. Low-level nodes remain the authoritative escape hatch for complex branching.

Useful constructors include:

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

## Compilation behavior

The compiler tries to lower the entire program into a generated fast kernel. If generation fails, it falls back to the interpreted reference implementation with the same author-visible semantics. Set:

```ts
programImplementation: "interpreted"
```

when debugging or differential-testing a program.

Compilation performance is an implementation concern, not a reason to change the physics first. Write the correct robust local mechanism, verify it, then optimize hot rules.
