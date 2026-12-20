# Imperative behaviors and capabilities

Use `behavior` when an element needs logic that the declarative rule language cannot yet express: linked-structure maintenance, directional agents, multi-step local bookkeeping, dynamic scanning, or prototype physics.

```ts
export const Probe = defineElement({
  name: "PROBE",
  state: { energy: 3 },
  behavior: (self, ew, runtime) => {
    const energy = self.read("energy") ?? 0;
    if (energy <= 0) {
      ew.destroy(0);
      return;
    }

    self.write("energy", energy - 1);
    const target = ew.firstRandom(EW.ADJACENT4WAY, "EMPTY");
    if (target >= 0) ew.mutate(target, "PROBE", { energy: energy - 1 });
  },
});
```

Imperative behavior is fully expressive JavaScript/TypeScript, but it is not currently lowered to generated fast kernels. Prefer declarative rules for hot, stable physics.

## The behavior arguments

### `self`: the center atom

Useful members:

| Member | Meaning |
| --- | --- |
| `self.type` | numeric type id |
| `self.typeName` | uppercase registered type name |
| `self.age` | number of times this atom's site has executed since the current type was written |
| `self.color` | current rendered color; mutable |
| `self.read(field)` | read numeric state, or `undefined` if the current type lacks the field |
| `self.write(field, value)` | write numeric state if the field exists |
| `self.is(query)` | exact/classification query against self |
| `self.classifyAs(name)` | add a dynamic classification bit |
| `self.declassify(name)` | remove a dynamic classification bit |

`age` is per-atom event experience, not global time. It resets when a site is overwritten with a type through `writeType`/`mutate`; it is copied by `move` and exchanged by `swap`.

Dynamic classifications allocate from the same limited 32-bit classification budget as initial classes and compiled string queries. Use them for meaningful physical roles, not as unlimited ad-hoc tags.

### `ew`: the event-window view

Useful sensing methods:

| Method | Meaning |
| --- | --- |
| `ew.exists(index)` | whether the index maps to a valid grid site |
| `ew.type(index)` | numeric type, or `-1` outside the grid |
| `ew.typeName(index)` | type name, or `"OUT_OF_BOUNDS"` |
| `ew.is(index, query)` | query one site |
| `ew.selfIs(query)` | query the center |
| `ew.any(indexes, query)` / `ew.all(indexes, query)` | aggregate Boolean sensing |
| `ew.count(indexes, query?)` | count valid matches |
| `ew.firstRandom(indexes, query?)` | uniformly choose one valid matching index, or `-1` |
| `ew.filter(indexes, query?, oneRandom?)` | collect matching indexes, or choose one randomly |
| `ew.read(index, field)` | read another atom's numeric state |

Useful mutation methods:

| Method | Meaning |
| --- | --- |
| `ew.write(index, field, value)` | write another atom's state; returns whether the field existed |
| `ew.swap(target, origin = 0)` | exchange two complete atoms |
| `ew.move(target, leaving?, origin = 0, leavingState?)` | copy origin to target, then write `leaving` at origin |
| `ew.mutate(target, element, state?)` | replace target in place |
| `ew.replace(...)` | alias for `mutate` |
| `ew.mutateMany(indexes, element, state?)` | mutate several sites; returns count changed |
| `ew.destroy(target = 0)` | write `EMPTY` at target |
| `ew.cell(index)` | advanced flat-cell conversion |
| `ew.random` | seeded random source for the current engine/worker |

The same movement semantics as declarative rules apply: `swap` preserves both atoms, `move` copies/overwrites, and `mutate` replaces in place. Strings passed as the element input to `move`, `mutate`, or `replace` are exact registered type references; string type/classification matching applies only in query positions.

### `runtime`: advanced context

Most elements need only `self` and `ew`. `runtime` exposes the registry, grid, and random source for advanced user-level mechanisms such as preserving the exact runtime type of a variant:

```ts
const element = runtime.registry.definitionForType(self.type) ?? Builder;
```

Do not use `runtime` to create hidden global coordination. It is physically possible because JavaScript is unrestricted, but it undermines the robust-first model and will not port to future restricted backends.

## Movement capabilities

`swapRandom` and the `swap` object implement common material movement:

```ts
swapRandom(ew, EW.ADJACENT4WAY, "EMPTY", 2); // one-in-2

swap.down(ew);       // into EMPTY south
swap.side(ew);       // into EMPTY down-diagonals
swap.slip(ew);       // horizontal equator into EMPTY
swap.patrol(ew);     // adjacent 4-way diffusion
swap.patrol8(ew);    // adjacent 8-way diffusion
swap.sink(ew);       // downward triad through WATER
swap.float(ew);      // upward triad through WATER
```

The optional chance is a one-in-`n` denominator.

These helpers are small and transparent. Read `src/capabilities/swap.ts` when adapting them; often the right answer for a new material is to compose the same `EW` sets explicitly in declarative rules.

## Decay capabilities

Decay is a robustness mechanism: stale trails, failed structures, and temporary signals eventually recycle themselves.

```ts
behavior: (self, ew) => {
  if (decay(self, ew, 100, 2)) return;
  // normal behavior while alive
}
```

or with a factory:

```ts
const shortLived = makeDecay(50, 2);

behavior: (self, ew) => {
  if (shortLived(self, ew)) return;
}
```

Both use `self.age` and a one-in-`deathChance` probability after `lifeSpan` is exceeded.

## Wayfinding capabilities

The wayfinding helpers are public authoring API. They represent headings as sixteen clockwise numeric values:

```text
0 E, 1 ESE, 2 SE, 3 SSE, 4 S, 5 SSW, 6 SW, 7 WSW,
8 W, 9 WNW, 10 NW, 11 NNW, 12 N, 13 NNE, 14 NE, 15 ENE
```

Common constants include `HEADING_E`, `HEADING_S`, `HEADING_W`, `HEADING_N`, and `HEADING_COUNT`. Cardinal and diagonal headings have one direct move; tertiary headings randomly choose one of their two nearest adjacent moves.

Useful functions:

| Function | Meaning |
| --- | --- |
| `normalizeHeading(heading)` | wrap into `0..15` |
| `slightLeft/Right`, `veerLeft/Right`, `turnLeft/Right` | relative turns |
| `reverseHeading` | opposite direction |
| `randomHeading(random, headings?)` | choose any or one of a subset |
| `directionalMoveIndex(heading, random)` | immediate event-window index for a heading |
| `directionIndex(heading)` | representative event-window index for a heading |
| `frontIndexes/behindIndexes/leftIndexes/rightIndexes` | directional sensing sets |
| `moveInHeading(ew, heading, query?, leaving?, leavingState?)` | copy-move in an explicit heading |
| `moveDirectionally(self, ew, query?, leaving?, leavingState?)` | copy-move using `self` state `heading` |
| `swapInHeading(ew, heading, query?)` | swap in an explicit heading |
| `swapDirectionally(self, ew, query?)` | swap using `self` state `heading` |
| `direct(ew, index, heading)` | write a heading into a target that declares one |
| `headingAfterMove(self, ew, movedTo, heading)` | persist updated heading at the moved copy or at self if blocked |

A minimal directional agent:

```ts
export const Walker = defineElement({
  name: "WALKER",
  classes: ["DIRECTIONAL", "DIRECTABLE"],
  state: { heading: -1 },
  behavior: (self, ew) => {
    let heading = self.read("heading") ?? -1;
    if (heading < 0) {
      self.write("heading", randomHeading(ew.random));
      return;
    }

    const front = frontIndexes(heading)[0];
    if (!ew.exists(front)) heading = reverseHeading(heading);

    const movedTo = moveDirectionally(self, ew, "EMPTY");
    if (movedTo < 0) heading = slightRandomHeading(heading, ew.random);
    headingAfterMove(self, ew, movedTo, heading);
  },
});
```

The first event often just initializes state. That is normal in a stochastic local system; do not treat initialization as a fatal failure.

## Attraction, avoidance, and repulsion

The interaction factories return capabilities with the same `(self, ew)` argument order as a behavior.

### `makeRepeller(query, fromIndexes?, toIndexes?)`

Finds matching atoms in `fromIndexes` and moves one of them away into an empty site in `toIndexes`, preferring the opposing mapped direction. Use it for congestion relief or active repulsion of other atoms.

```ts
const repelDirectional = makeRepeller("DIRECTIONAL");

behavior: (self, ew) => {
  repelDirectional(self, ew);
}
```

### `makeAvoider(query, fromIndexes?, toIndexes?)`

If matching atoms are nearby, moves **self** into a random empty escape site. Use it when the sensing atom should flee or spread out.

### `makeAttractor(query, view, swapTypes = "EMPTY")`

Finds an attractor in `view`, derives its direction, and swaps self toward it through sites matching `swapTypes`. Use it for clustering, cohesion, and simple structure formation.

These are deliberately approximate local mechanisms. They do not guarantee globally optimal spacing; they create pressure toward or away from local evidence.

## Imperative robust-first guidelines

- Re-sense every event instead of assuming the last state of the neighborhood.
- Treat missing state fields as absent information, not necessarily zero.
- Give blocked agents a turn, reverse, decay, or diffusion fallback.
- Avoid global mutable JavaScript objects for coordination; they are outside the grid and break the local physical model.
- Keep per-event allocations low once a behavior becomes hot, but do not optimize before the mechanism is understood.
- Port stable high-frequency behavior back to `program` rules when the declarative IR can express it.
