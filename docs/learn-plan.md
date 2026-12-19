# `/learn` planning: interactive MFM explainers and puzzles

## Goal

Create a `/learn` section on mfm.rocks where visitors use small, bespoke physics sets to understand MFM concepts interactively. Lessons should support manual event stepping, explanations of what happened, and puzzle scenarios where users place elements before pressing run.

## What exists now

The engine already has useful foundations:

- `Tile` owns a contiguous `sitesArray` and precomputed `EventWindow` neighborhoods.
- `Site.ew` gives every site a reusable local neighborhood.
- Element behavior is ordinary JavaScript/TypeScript through `atom.behave(ew)`.
- `ElementRegistry` groups registered element types.
- `Tile.exportAtoms()` can export non-empty atom types and coordinates for sharing.

The missing piece is not another element type; it is a control and introspection layer.

## Missing engine capabilities

1. **Renderer-independent simulation control.** Renderers currently own the update loop. Lessons need pause, exact step, tick count, reset, and goal evaluation independent of rendering.
2. **A single-event step API.** The current primitive is effectively “run many random behavior invocations per frame.” `/learn` needs “advance one atom event.”
3. **Controllable randomness.** `Tile.getRandomSiteSeeded` uses pregenerated randomness, but the sequence comes from `crypto.getRandomValues`, so it is not reproducible. `EventWindow`, `Wayfinder`, and elements also call `Math.random` directly.
4. **Event records.** `behave` imperatively mutates the world. The system cannot currently explain which atom acted, what it saw, or what changed.
5. **Lossless serialization.** `exportAtoms()` loses atom state, dynamic classifications, type overrides, and seed/metadata.
6. **Edit/run/reset lifecycle.** Puzzles need an initial snapshot, placement mode, run/pause, reset, and completion evaluation.
7. **Scoped physics sets.** `ElementRegistry` is global and mutable. Lessons and remote elements need isolated registries so one lesson cannot pollute another.
8. **Neighborhood/event overlays.** Explaining an `EventWindow` requires visual overlays for origin, neighborhood layers, targets, and mutations.
9. **Goal predicates.** There is no engine-level way to ask whether a puzzle objective was satisfied.

## Proposed architecture

### Simulation controller

Add an engine-owned controller:

```ts
interface SimulationController {
  readonly tile: Tile;
  readonly tick: number;
  running: boolean;
  step(count?: number): SimulationEvent[];
  run(): void;
  pause(): void;
  reset(snapshot: TileSnapshot): void;
}
```

One step should mean one behavior invocation for one selected site. Existing playground renderers can remain compatibility-driven initially, but `/learn` should use the controller from the start.

### Injectable randomness

Introduce a small random-source interface and thread it through `Tile`, `EventWindow`, `Wayfinder`, and element helpers:

```ts
interface RandomSource {
  next(): number;
  integerBelow(max: number): number;
}
```

The default can remain non-deterministic. Lessons and tests should be able to use a seeded source, both for reproducible lesson scripts and for intentionally comparing different random outcomes from the same starting world.

### Event records

Instrument the mutation boundary in `EventWindow` (`mutate`, `move`, `swap`, `destroy`, and related helpers):

```ts
interface SimulationEvent {
  tick: number;
  origin: Coordinate;
  originTypeBefore: string;
  operations: SimulationOperation[];
}
```

Generate mechanical explanations first: “DREG at 12,8 swapped with EMPTY at 12,9.” Lessons can layer friendlier copy over common patterns. Do not require every element author to hand-write explanations.

Optional before/after neighborhood snapshots can support deep inspection, but should be opt-in because they are expensive.

### Lossless snapshots

Add a versioned snapshot format:

```ts
interface TileSnapshot {
  version: 1;
  width: number;
  height: number;
  atoms: Array<{
    x: number;
    y: number;
    type: string;
    state?: Record<string, unknown>;
    classifications?: string[];
  }>;
}
```

This becomes the basis for reset, lesson initial states, puzzle saves, and shareable scenarios. Restoration should go through a scoped registry so missing types fail clearly.

### Scoped physics sets

A lesson should declare exactly which elements are available:

```ts
interface PhysicsSet {
  name: string;
  elements: IElementType[];
  documentation?: ElementDocumentation[];
}
```

This also prepares for the future remote-element workflow without permanently mutating the global registry.

### Renderer overlays

The lesson renderer needs an annotation layer above atom colors:

- selected origin cell;
- EventWindow layers/bounds;
- target cells involved in the last operation;
- movement/mutation highlights;
- optional labels for a stepped event.

The canvas-bitmap renderer is a good base for this because it is simple, even though it is not a large-grid performance solution.

### Lessons and puzzles

Use data-driven lesson definitions:

```ts
interface LessonDefinition {
  slug: string;
  title: string;
  physicsSet: PhysicsSet;
  initialWorld: TileSnapshot;
  steps: LessonStep[];
}
```

Initial goal types can be simple:

- count atoms of a type/classification in a region;
- detect whether an atom reaches a region;
- require a pattern at fixed coordinates;
- require survival, extinction, or containment after N ticks.

## Phased implementation

### Phase 1: control foundations

Build controller stepping, injectable randomness, snapshots, and tests.

Exit criterion: a script can load a snapshot, step exactly N events, serialize the result, and reproduce it from the same seed.

### Phase 2: event observability

Build mutation records, origin/operation capture, optional neighborhood snapshots, and generated explanations.

Exit criterion: a test can place known atoms, run one step, and assert both the resulting world and the event record.

### Phase 3: lesson player shell

Build `/learn`, one lesson route, controller-driven canvas rendering, run/pause/step controls, overlays, and an explanation panel.

Exit criterion: a visitor can manually step through a small world and see what acted, what it saw, and what changed.

### Phase 4: first concept lessons

Recommended first lessons:

1. **The EventWindow** — origin, layers, edge behavior, and local-only information.
2. **Non-deterministic update order** — reset identical worlds with different seeds and compare outcomes.
3. **Atoms as local rules** — contrast a few tiny bespoke behaviors.
4. **Classifications** — target families of elements rather than concrete types.

Use tiny grids and bespoke physics sets rather than the full mfm.rocks palette.

### Phase 5: puzzle mode

Build edit/run modes, limited inventories, reset-to-initial snapshot, goal evaluation, success/failure messaging, and optional step/time budgets.

Start with simple goals like “get one walker to the exit” or “keep the reactor isolated for 500 ticks.”

## Recommended first vertical slice

Build only this first:

1. controller stepping and snapshots;
2. mutation event records;
3. one `/learn/event-window` lesson;
4. one tiny bespoke physics set;
5. manual stepping with overlays and generated explanations.

That exercises the full architecture without requiring a complete lesson CMS, puzzle editor, or remote element loader.

## Open questions

- Should a step mean one randomly selected atom event, one complete grid scan, or both modes? For teaching MFM, one atom event is the clearer primitive.
- Should puzzle state be shareable as URLs, saved in local storage, or both?
- Should first lessons use bundled physics only, or should remote module loading be part of the initial architecture?
- How much explanation should be generated mechanically versus written per lesson?
- Should puzzle success be exact under a fixed seed or tolerant of non-deterministic outcomes?
