# Robust-first element design

Robust-first computing is summarized by the creed:

> First be robust. Then as correct as possible. Then as efficient as necessary.

For `mfm-next` element authors, this is not an abstract slogan. It is the difference between writing a small serial program that happens to live in a grid cell and writing an element whose collective behavior survives random ordering, congestion, partial damage, and incomplete information.

## The machine your elements actually run on

The execution contract an element should assume is:

- The grid is a large two-dimensional space of sites.
- Each site contains at most one atom.
- Atoms are selected for events stochastically, not in a deterministic scan order.
- An event is centered on one atom and exposes only that atom's radius-4 event window.
- Operations within the event are synchronous and atomic with respect to other events.
- Between two events by the same atom, arbitrarily many other events may occur.
- There is no global clock, global atom list, central controller, or reliable multi-event transaction available to element code.

`mfm-next` schedules events efficiently in parallel, but that parallelism is an implementation detail. Element physics should depend only on local event semantics, never on tile boundaries, worker counts, or event ordering.

## Why robust-first changes element design

A serial program can assume that step 2 happens immediately after step 1 and that the world did not change underneath it. An MFM element cannot. A robust element therefore behaves more like a living or ecological mechanism:

- it continually re-senses instead of remembering exact plans;
- it uses redundant copies or repeated attempts rather than one critical action;
- it repairs damage locally instead of requiring a perfect initial configuration;
- it leaves information in the environment when coordination is needed;
- it bounds growth and recycles dead material so one element does not permanently consume the grid;
- it degrades to diffusion, dormancy, wandering, or harmless waiting when its preferred conditions are absent.

This usually produces systems that are statistically correct rather than exactly correct. That is a feature. The goal is not to make every individual atom make the ideal decision every time; it is to make the collective behavior keep working when individual decisions fail.

## The robust-first element checklist

When designing an element, answer these questions before writing code.

### 1. What can the atom know locally?

List the types, classifications, neighbor counts, and state fields it can sense inside the event window. If the design needs a global count, global map, or central registry, redesign it as a local approximation.

Examples:

- use `neighborCount(EW.ADJACENT8WAY, Mine).gte(3, ...)` instead of a global population cap;
- use a trail element or dynamic classification instead of remembering a path globally;
- use headings or local link state instead of object references to remote atoms.

### 2. What is the atom's neutral dynamics?

What happens when there is no resource, threat, wall, or signal nearby? Common choices are:

- diffuse into empty space;
- remain dormant;
- continue in the current heading;
- search or wander;
- decay into inert material.

Without an explicit neutral behavior, agents often freeze at boundaries or congest around obstacles.

### 3. What gets overwritten or consumed?

Be precise about occupancy semantics:

- `swap` preserves both atoms;
- `move` copies the acting atom into the target and replaces the origin;
- `mutate` replaces the target in place;
- `destroy` writes `EMPTY`.

A surprising number of fragile systems are just movement semantics mistakes. See [Declarative program rules](./program-rules.md#movement-actions-are-not-interchangeable).

### 4. How does the mechanism avoid unbounded growth?

Replication is easy; stopping replication is the robust part. Use one or more of:

- probabilistic replication denominators;
- local density counts;
- finite energy or charge state;
- age- or lifespan-based decay;
- consumers, predators, or recycling reactions;
- congestion-dependent movement failure.

### 5. What happens if events arrive in the wrong order?

Try mentally swapping or deleting events. Does the atom deadlock? Does a linked structure become corrupt? Does a trail point forever in the wrong direction?

Robust designs usually have one of these properties:

- idempotence: repeating the same event is safe;
- repair: later events detect and correct stale local state;
- decay: bad structures disappear even if repair never happens;
- redundancy: multiple agents can complete the same job.

### 6. What happens at high density?

A rule that works in an empty test scene may never fire in a crowded ecosystem. Check whether targets must be `EMPTY`, whether movement can make progress when boxed in, and whether local counting creates a pressure valve.

### 7. What happens at low density or after damage?

A robust organism or structure should not require every piece to be present. Use regrowth, local reconnection, or graceful decomposition. If a behavior depends on a linked arrangement, stale links should eventually be cleared and orphaned pieces should become harmless or recyclable.

### 8. Which parts should be probabilistic?

Probability is a coordination primitive, not merely noise. It can:

- prevent synchronized lockstep behavior;
- break symmetry;
- make growth or decay tunable;
- reduce congestion;
- implement rare mutation or exploration.

Remember that `chance(n)` means one-in-`n`, so larger denominators are rarer events.

## Mechanism vocabulary

| Robust-first mechanism | mfm-next tools |
| --- | --- |
| Diffusion / neutral motion | `diffuseInto`, `diffuse8Into`, `swap.patrol`, `swapRandom` |
| Gravity and fluid displacement | `fallInto`, `flowInto`, `riseInto`, `sinkInto`, `floatInto`, `swap.*` |
| Local sensing | `EW` sets, `is`, `any`, `all`, `count`, `firstRandom`, `filter` |
| Density feedback | `neighborCount`, `ew.count` |
| Replication | `move`, `moveTarget`, `moveAny`, careful `mutate` propagation |
| Consumption / recycling | `destroy`, `destroyTarget`, `mutate` into resource or waste |
| Aging / finite lifetimes | `self.age`, `decay`, `makeDecay`, declarative state countdowns |
| Directional agents | `heading` state plus the public wayfinding helpers |
| Stigmergy / trails | decaying trail elements, state writes, dynamic classifications |
| Attraction / repulsion | `makeAttractor`, `makeAvoider`, `makeRepeller` |
| Local consensus | neighbor counts, copying neighbor headings/state, local phase propagation |
| Redundancy | multiple independent agents, repeated probabilistic attempts |
| Exact identity | element-definition or numeric-id queries |
| Family identity | classification queries and dynamic class bits |

## Design loop

A practical authoring loop is:

1. Write the intended local physics in prose: sensing, condition, action, fallback.
2. Build the smallest declarative `program` version.
3. Test one atom and one small deterministic neighborhood.
4. Paint a dense and a sparse scene in the studio.
5. Damage the scene: erase pieces, block paths, crowd the element, or mix in competing elements.
6. Only then optimize or lower more behavior into compiled rules.

If an element only works in the pristine initial scene, it is not yet robust-first.

## Common anti-patterns

### Treating event order as a pipeline

Bad: “First I write a link, then the neighbor will definitely read it next.”

Better: “I write a link and repeatedly validate it; if it is stale, I clear or repair it.”

### Using `move` when relocation without destruction was intended

`move` overwrites the destination with a copy of self. If the destination contains an atom that should survive, use `swap` or do not act.

### Assuming classification means exact type

Strings intentionally match families. If one impostor sharing a class would break the mechanism, query the element definition instead.

### Depending on one keystone atom

If a single atom dying halts the system, replicate the function or let neighbors locally re-elect/rebuild the missing role.

### Letting failure be permanent

The grid is adversarial enough without permanent stale state. Give expensive mistakes a lifetime, a repair rule, or a consumer.

### Optimizing before the mechanism survives

Declarative fast kernels are valuable, but robustness comes first. A fast fragile rule is still fragile.

## Further reading

- [An Introduction to Robust-First Computation](https://www.andrewwalpole.com/blog/an-introduction-to-robust-first-computation/)
- [Robust-first Computing Wiki](http://robust.cs.unm.edu/doku.php)
- [Neutral Dynamics in the Movable Feast Machine](http://robust.cs.unm.edu/doku.php?id=concepts:neutral_dynamics)
- [Indefinite Scalability](http://robust.cs.unm.edu/doku.php?id=introduction:indefinite_scalability)
