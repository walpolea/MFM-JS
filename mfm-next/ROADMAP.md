# mfm-next roadmap

`mfm-next` is the experimental data-oriented successor to `mfm-js`. Its goal is not merely to make the existing simulator faster; it is to preserve the bottom-up, event-window-centered MFM programming model while giving common element physics a compiled, parallel execution substrate.

The central design principle is:

> Unrestricted enough to discover new physics, restricted enough to compile the common cases into extremely fast parallel execution.

## Current implementation baseline

Already implemented:

- continuous persistent-tile worker scheduling with boundary locking, including rectangular tile dimensions, flattened uniform center selection, dormant-probe fast paths, and a minimal radius-derived boundary guard
- global and per-tile AER measurement in the browser demo
- sequential, disjoint-block, batch-tile, continuous-tile, and continuous-tile-matrix benchmark entry points
- generated kernels covering the complete current declarative IR, including Sand, Water, DReg-style branch interactions, aggregate movement, sequencing, neighbor counting, and state operations; generation failure still falls back to the closure-compiled reference implementation
- a renderer fast path that converts directly from padded grid storage into the canvas `ImageData` buffer without an intermediate interior-color copy
- a first statistical sequential-vs-tile validation harness: `npm run validate:next:statistical`
- a browser custom-element module path: `?elements=/demo/custom-elements.ts`, with automatic palette registration and optional module-controlled scene setup
- live-adjustable fixed-AER pacing in the browser continuous-tile scheduler: zero pauses scheduling, positive rates pace execution, and the unbounded mode is best effort; the validation harness uses `MFM_PACING_AER`
- browser renderer controls for manual or viewport-auto-fit site zoom, full-viewport canvas breakout, grid dimensions, rectangular tiles, layout presets, and worker count
- a growing declarative program IR with random target binding, target/self branching, static and state-driven probabilities, movement/mutation actions, state arithmetic, state comparisons, neighbor counting, and explicit sequencing
- explicit query semantics: strings match classifications, while element definitions and numeric ids match exact types
- a first fluent target-rule combinator layer (`targetAny(EW.S).is("EMPTY").chance(2).swap()`) plus initial transparent movement combinators such as `fallInto` and `diffuseInto`
- named direction composites such as `EW.S_DIAGONALS`, `EW.N_TRIAD`, and `EW.S_TRIAD`
- compiled declarative Water and DReg implementations used by the browser demo

Validation finding: work-conserving tile execution can produce substantially uneven tile probe totals when tile workloads differ. In Res diffusion this reduces measured spread relative to uniform sequential probing even though directional center-of-mass bias remains small. A direct comparison showed tile probe ratios of roughly 0.74/1.18 and spread z scores of -3.31/-2.57 in work-conserving mode, while fixed-AER pacing produced tile ratios of 0.99/1.01 and reduced the worst spread z score to about 1.16. This strongly supports workload-dependent local time dilation—not locking corruption or directional bias—as the main semantic divergence.

## North-star architecture

```text
JavaScript/TypeScript element authoring
                  |
                  v
      declarative physics rule IR
          |               |
          v               v
 generated CPU kernels    future WASM/WGSL
          |               |
          v               v
 typed-array grid + parallel tile workers
                  |
                  v
        renderers and tools
```

There will remain three execution tiers:

1. **Declarative compiled physics** — portable, fast, parallelizable, and eventually GPU/WASM-capable.
2. **Imperative JavaScript physics** — unrestricted experimentation and prototyping.
3. **Expert kernels** — hand-written numeric code for maximum control and performance.

The desired authoring path is to prototype freely, then lower hot or well-understood behavior into declarative rules without abandoning the same conceptual event-window model.

## Milestone A: stabilize the execution contract

Before this becomes the stable engine, define and test the exact semantics it guarantees.

### Semantic contract

- Every center-site selection is an atomic event.
- Event windows have radius 4 and fixed 41-site geometry.
- Operations inside one event are synchronous and immediately visible within that event.
- Concurrent events never overlap unless serialized by the scheduler.
- Sequential compatibility mode remains available for debugging, replay, and statistical comparison.
- Continuous persistent-tile scheduling is the scalable bottom-up execution mode.
- Empty/dormant-site skipping must either be semantically invisible or explicitly exposed as an acceleration mode.

### Validation harness

Build repeatable statistical comparisons between sequential execution and parallel tile execution. Initial scenarios:

- Res/random-walk diffusion, useful for detecting directional bias
- sand-pile evolution, useful for detecting lattice artifacts and drift
- type and state conservation
- center-of-mass displacement and spatial variance
- AER mean and tile-to-tile variance
- lock-contention metrics

These tests should detect strong semantic divergence without requiring bit-identical stochastic trajectories.

### Measurement discipline

Track three distinct metrics:

- **center selections/probes per second** — raw site-pick throughput
- **active events per second** — useful non-dormant behavior executions
- **AER** — average center selections per site per second

AER is essential because MFM scalability is about maintaining a per-site event rate as the machine grows. Benchmarks should report grid size, worker count, workload composition, and tile-level AER range rather than only aggregate events/second.

### Open scheduler question

Continuous tile execution now supports both ends of the immediate policy spectrum:

1. **Fixed-AER tiles** — hardware-like and statistically much closer to uniform sequential probing, but throughput is capped and expensive tiles can fall behind the target.
2. **Work-conserving tiles** — maximum utilization, but local time dilation.
3. **Dynamic work stealing/ownership migration** — still the best long-term compromise, but the hardest to implement safely.

The validation harness defaults to fixed-AER pacing because its purpose is semantic regression detection. Browser execution defaults to work-conserving mode for throughput; the speed slider or `?aer=<rate>` opts into paced execution, while `?aer=0` starts with scheduling stopped. The next scheduler milestone is a balanced/adaptive policy that approaches uniform site time without leaving large amounts of CPU idle.

## Milestone B: declarative physics rules v0

The `program` tier now has a useful low-level IR, fluent target-rule combinators, explicit query semantics, neighbor counting, and sequencing. It is still not the intended end-user authoring experience because branch-heavy interactions expose low-level composition and higher-level physics operators remain unimplemented.

### Core vocabulary

The declarative rule IR should grow around:

```text
state       typed numeric fields
sensing     spatial, element, classification, and state queries
conditions  probabilities, comparisons, and counts
actions     swap, move, mutate, write, and destroy
```

Required capabilities include:

- named direction sets rather than raw numeric indexes — first composites implemented
- exact-element and classification queries — implemented: strings are classification queries; definitions/ids are exact-type queries
- random target selection with target binding — implemented
- conditional target/self rules — implemented
- static and state-driven probabilities — implemented
- neighbor counting — implemented
- state reads, writes, increments, and comparisons — implemented
- move/swap/mutate/destroy operations — implemented
- ordered rule chains with fallthrough semantics — implemented
- explicit all-step sequencing for independent actions — implemented as `sequence(...)`
- ergonomic multi-branch target interactions — not yet implemented
- public canonical wayfinding, decay, attraction, avoidance, and repulsion capabilities — implemented for imperative behaviors

### Reference ports

The first validation target has been met: Sand, Water, Res, and DReg all have declarative implementations. DReg was especially important because it requires random target binding, state-driven probabilities, mutation/movement, and branching; its successful representation makes many reaction/diffusion systems representable.

Compiled declarative implementations should continue to be compared against high-level behavior implementations for both statistical behavior and throughput as the vocabulary grows.

## Milestone C: higher-level physics combinators

Once the low-level rule IR is expressive, build a friendlier physics vocabulary on top of it. The first movement subset is implemented as transparent combinators (`diffuseInto`, `diffuse8Into`, `fallInto`, `flowInto`, `riseInto`, `sinkInto`, and `floatInto`), but richer reaction and branching vocabulary remains open.

The goal is not to hard-code privileged physics into the engine. High-level operators should compile into the same user-visible rule IR.

Possible examples:

```ts
fall.into(EMPTY);
fall.diagonallyInto(EMPTY);
displace(WATER).downhill();
diffuse.into(EMPTY);
react.with(FIRE).chance(0.2).become(FIRE);
emit(SMOKE).into(randomAdjacent(EMPTY));
```

More explicit rule syntax should remain available:

```ts
when(target(DOWN).is(EMPTY)).swap();
when(targetAny(DOWN_DIAGONALS).is(EMPTY)).swapRandom();
when(neighborCount("WOOD", 2), chance(0.05)).spawn(EMBER);
when(state("charge").above(10)).write("charge", 0);
```

This layer should invite experimentation without hiding the underlying event-window concepts.

## Milestone D: element-authoring workbench

The browser demo now contains a structured element-studio loop:

- edit individual elements by name, color, classification chips, state schema, implementation kind, and code with `?elements=studio`
- generate the underlying plain-JavaScript module while preserving a direct-source escape hatch
- apply the source and reload it as a module shared by the main thread and workers
- carry the live scene through an apply by snapshotting positions, ages, colors, dynamic classifications, and numeric state
- snapshot painted or evolved scenes as reusable initial setup, or clear the snapshot to return to procedural setup code
- keep generated variables stable across display-name renames and migrate snapshot type names through rename history
- automatically add exported elements to the painting palette
- surface module/compiler errors in the page while keeping the source editable
- load file-backed reference modules with `?elements=/demo/custom-elements.ts` or the mfm-js-inspired `?elements=/demo/mfmjs-elements.ts`
- shift-click inspect atom type, implementation tier, state, age, and classifications
- visualize the radius-4 neighborhood around the inspected cell as a text diagram
- overlay per-tile AER and scheduling imbalance on the canvas

The public authoring API is documented in `mfm-next/ELEMENTS.md`, with task-oriented robust-first element-building guides in `mfm-next/docs/`; `.devin/skills/mfm-elements/SKILL.md` dogfoods that documentation as an agent-facing authoring layer.

Remaining workbench milestones:

- true in-place hot reload without a page reload, including deliberate type/state migration semantics
- snapshot compression or chunked persistence; dense scene snapshots are currently large verbose JSON
- file watching or bidirectional synchronization with source files
- richer graphical event-window visualization and per-site inspector details
- pause and single-step simulation events

The target experience is:

> Write a small rule table, apply or hot-reload it, paint the new element, and immediately see a novel bottom-up physics behavior emerge.

## Milestone E: standard elements as user-level examples

The standard library should be written using the same public authoring capabilities available to users. Useful reference elements include:

- sand, water, gas, oil
- fire, smoke, wood, acid
- membranes and barriers
- diffusion/resource fields
- wires, signals, conductors
- simple metabolic or agent-like systems

The legacy compatibility catalog lives one-element-per-file in `src/elements/mfmjs/` and is demonstrated by `demo/mfmjs-elements.ts`. It now covers the exported mfm-js element families and many common variants: colored/floaty/bubbly granular materials, structural walls/builders, Goops, SwapLines, ForkBomb/AntiForkBomb, linked SwapWorms, Loopers, Wanderers, Directors, Swamp organisms, HardCell3, WormTrap, MeshNet, Sentry, and Signal. These are deliberately user-level `behavior` implementations rather than engine magic. Their numeric heading/mode/status adaptations should drive missing declarative-IR requirements: linked structure maintenance, directional state, directional mutation, dynamic classification/group identity, and multi-step agent bookkeeping. Behavioral fidelity remains an ongoing validation task rather than a claim of exact legacy equivalence. Recent fidelity fixes use exact Looper trail types and numeric SwapLine line identities; the latter deliberately improves legacy collision behavior so trailing lines wait and follow instead of deadlock.

If engine maintainers need privileged capabilities to write these elements, the public authoring model is incomplete.

## Milestone F: performance backends

After the rule IR stabilizes, optimize in this order:

1. **Generated CPU kernels**
   - the complete current declarative IR is covered, including random target binding, exact/classification matching, probabilities, branches, swap/move/mutate/destroy actions, state operations, sequences, neighbor counts, and aggregate `swapAny`/`moveAny` forms
   - continue flattening hot operations and constant folding without interpolating author-controlled strings into generated source
   - use the explicit interpreted compiler mode for differential regression tests as the IR grows
2. **Scheduler optimization**
   - continue reducing boundary-lock convoying and probe-loop overhead
   - measure ownership imbalance through tile AER
   - investigate work stealing or ownership migration
3. **Rendering**
   - dirty rectangles or GPU texture upload
   - avoid full-canvas conversion/upload when little changed
4. **WASM**
   - predictable numeric CPU execution once the IR is stable
5. **WebGPU** — first backend implemented and validated
   - `src/gpu/wgsl.ts` compiles declarative-program registries into a single WGSL megakernel covering the full IR; queries compile to static type-set masks since the IR cannot mutate classification bits
   - `src/gpu/engine.ts` executes spacing^2 sublattice phases per epoch (spacing follows the maximum certified access radius); within a phase event windows are mutually non-overlapping, so no locks or atomics exist anywhere
   - statistical validation passes against the CPU engine's without-replacement epoch probing (worst z 0.76 across sand/water/dreg/stateful scenarios) with exact type conservation; residual divergence from random-probing CPU is probing statistics, not compiler semantics
   - measured on AMD RDNA-1: ~1.7-3.8B events/sec radius-1 sand at 1024x512, ~0.4-1.0B with radius-4 water registered, and ~16.8B events/sec at 4096x2048 — throughput is dispatch-pipeline-bound, so the advantage grows with grid size
   - `gpu-demo.html` renders the types buffer directly on GPU and sustains ~600 epochs/sec (~315M events/sec) interactively
   - remaining work: 32-type limit (u32 type-set masks), imperative elements are inert on GPU (hybrid CPU fallback), heterogeneous per-radius phasing, dispatch-encoding cost dominates small grids, more than-32-type catalogs, demo integration with the studio palette/inspector

GPU execution needed a stable declarative IR and a deliberate conflict-resolution model; both exist now.

## Stable-v0 target shape

A credible first stable version of `mfm-next` contains:

```text
core
  typed-array grid/runtime
  sequential compatibility mode
  continuous persistent-tile scheduler
  statistical correctness harness

rules
  declarative physics compiler
  unrestricted JavaScript fallback
  user-level standard elements

studio
  browser simulation demo
  live custom elements
  inspection/replay/benchmark visualization
```

Performance targets should be stated as workload-specific AER and useful active-event rates, not merely aggregate events/second.
