# Authoring abstraction opportunities

This document records DX gaps discovered while auditing `mfm-next` from an element author's perspective. It separates what is now available from what remains open, so documentation and implementation can evolve deliberately instead of accumulating ad-hoc helpers.

## Now built into the public authoring API

### Canonical wayfinding helpers

Directional-agent utilities previously lived inside the legacy `elements/mfmjs` implementation area. They are now canonical public capabilities exported from `src/capabilities/wayfinding.ts` and `src/main.ts`.

The API uses behavior-consistent argument order:

```ts
moveDirectionally(self, ew, "EMPTY");
swapDirectionally(self, ew, "ANY");
```

This makes directional agents a supported user-level mechanism rather than an internal legacy-port detail.

### Canonical interaction factories

Attraction, avoidance, and repulsion are now public user-level capabilities:

```ts
makeAttractor(...)(self, ew)
makeAvoider(...)(self, ew)
makeRepeller(...)(self, ew)
```

They are useful for clustering, spacing, congestion relief, flocking, and mesh-like structures.

### Consistent decay helpers

The public decay API now matches behavior argument order:

```ts
decay(self, ew, lifeSpan, deathChance);
makeDecay(lifeSpan, deathChance)(self, ew);
```

The duplicate legacy wrapper now re-exports the canonical implementation rather than maintaining a second copy.

### First declarative physics combinators

The first high-level declarative movement vocabulary is available in `src/compiler/physics.ts`:

- `diffuseInto`
- `diffuse8Into`
- `fallInto`
- `flowInto`
- `riseInto`
- `sinkInto`
- `floatInto`

These compile to ordinary `targetAny` program rules. They are intentionally small and transparent, and should be judged by whether they make common material physics clearer without hiding event-window semantics.

## Open abstraction gaps

### 1. Ergonomic multi-branch target interactions

Complex reactions still drop quickly into low-level `selectRandom`/`ifTarget` composition. The DReg program is correct but not friendly as a first authoring experience.

Possible direction:

```ts
targetAny(EW.ADJACENT4WAY).match({
  whenEmpty: [...],
  whenDreg: [...],
  otherwise: [...],
});
```

or a generalized `onTarget(query).then(...)` binder. The key semantic requirement is preserving one target selection across branches.

### 2. Target-state sensing in declarative rules

Declarative programs can write target state but cannot yet branch on target state except through manual imperative behavior. Many robust mechanisms need rules such as “consume energy if neighbor charge is above 2.”

Possible direction: `ifTargetState(field, comparison, value, then, otherwise?)`.

### 3. Direction-aware declarative movement

Directional agents currently require imperative behavior because declarative rules cannot index geometry through self state. There is no declarative equivalent of “target the site in front of me according to my `heading` field.”

Possible direction: dynamic directional target nodes, or geometry combinators parameterized by state.

### 4. Origin-excluding geometric sets

`EW.EQUATOR`, `EW.PRIME_MERIDIAN`, and `EW.ALL` include the origin. This is geometrically correct but often surprising for interaction queries. The new physics helpers internally avoid the origin where appropriate, but authors using raw sets still need to know the trap.

Possible direction: additional explicit sets such as `EW.EQUATOR_OPEN` / `EW.PRIME_MERIDIAN_OPEN`, or a `withoutOrigin(indexes)` helper. Naming needs care so geometry remains honest.

### 5. Probability ergonomics

The MFM one-in-`n` convention is precise but unfamiliar:

```ts
chance(4) // 25%
```

Authors coming from conventional probability APIs may expect `0.25` or `25%`. The convention should remain visible because state denominators use it, but a conversion helper or clearer type/name could reduce mistakes.

Possible direction: `oneIn(n)` naming in fluent positions, `probability(p)` conversion helper, or both.

### 6. State schema type safety

State fields are plain strings in rules and imperative reads/writes. TypeScript cannot currently catch a misspelled field or mismatch between writer and target schema.

Possible direction: typed schema helpers or element factories that carry field names as types. This must not compromise the dynamic module/studio workflow.

### 7. Classification ergonomics and bit budget

Classifications are powerful but global within a registry and limited to 32 bits. Registering a type does not consume a bit for its type name, but the current declarative compiler allocates a bit for every distinct string query it compiles, including exact type-name strings. Dynamic classifications consume bits too. Authors need better visibility into which classifications consume bits and why, and the compiler needs a deliberate exact-type/string-query bit-allocation design.

Possible direction: registration diagnostics, explicit classification declaration, or tooling that reports bit allocation.

### 8. Signal/perception capability parity

Legacy `mfm-js` experimented with signals and perception. `mfm-next` currently has wayfinding and interaction pressure, but no canonical signal emission/reception abstraction.

A robust-first signal system should be physical: signal atoms in the grid, decaying, directional, inspectable, and vulnerable to congestion. It should not become a hidden event bus.

### 9. Building/growth combinators

The legacy `Build` capability and current `Builder` port suggest reusable bounded-propagation patterns, but there is no canonical public helper yet.

Possible direction: a user-level factory for bounded local propagation plus final transformation, explicitly parameterized by path geometry, step count, and resulting element.

### 10. Event explanation and tracing

The studio can inspect atoms, but it cannot yet explain “what just happened” in terms of selected target, query, branch, and mutation. That capability would be valuable both pedagogically and for debugging robust mechanisms.

This is engine/tooling work rather than a pure authoring helper and should coordinate with engine roadmap ownership.

### 11. Rule composition ergonomics

Array-producing helpers require spread syntax:

```ts
program: [...fallInto(), diffuseInto()]
```

That is explicit but not elegant. A composition helper could make mixed rule groups cleaner:

```ts
program: rules(fallInto(), diffuseInto())
```

This is small, but it would be pure DX sugar and should not obscure fallthrough semantics.

### 12. State-copying transformation

`mutate` resets type state to defaults plus overrides. Some construction/reaction patterns need “transform target but carry selected fields forward.” Authors can do this imperatively, but there is no declarative or ergonomic capability.

Possible direction: explicit `stateOverrides` composition helpers or a mutation variant that copies named fields when both schemas declare them.

## Design guidance for future abstractions

A good authoring abstraction should:

- compile to visible event-window semantics rather than hidden engine privilege;
- preserve local-only information flow;
- make target selection and fallthrough clearer, not more magical;
- be composable with exact/classification queries;
- degrade gracefully when candidates are absent;
- remain testable with `runEventAt`;
- avoid global state or central coordination.

If an abstraction only saves keystrokes but makes the physics harder to reason about, it is not a good fit.
