# Robust-first interaction patterns

These patterns are starting points, not fixed framework classes. Copy the small mechanisms, adapt the geometry and probabilities, and test them in crowded as well as sparse scenes.

## 1. Diffusion as neutral dynamics

Use diffusion when an element has nothing better to do. Diffusion prevents the grid from becoming a static serial data structure and gives elements repeated chances to encounter each other.

```ts
export const Dust = defineElement({
  name: "DUST",
  classes: ["GAS", "MOVABLE"],
  program: [diffuseInto()],
});
```

Variants:

- `diffuse8Into()` for diagonally mobile particles;
- `swap.patrol(ew)` in imperative behavior;
- lower/higher chances to represent temperature or viscosity.

Robustness note: diffusion is a good final fallback after more specific reactions fail.

## 2. Granular falling and displacement

Granular materials first fall into empty space, then slide diagonally, then optionally displace lighter fluids.

```ts
export const Gravel = defineElement({
  name: "GRAVEL",
  classes: ["SAND", "MOVABLE"],
  program: [
    ...fallInto(),
    sinkInto("WATER"),
  ],
});
```

The ordered chain matters. `fallInto()` is already a priority pair: straight down before diagonals. `sinkInto` runs only after empty-space falling fails.

Buoyant material reverses the displacement direction:

```ts
program: [
  ...fallInto(),
  floatInto("WATER", 1.25),
]
```

## 3. Liquid spreading

Liquids fall but also spread horizontally through the equator of the event window.

```ts
export const Oil = defineElement({
  name: "OIL",
  classes: ["LIQUID", "MOVABLE"],
  program: [...flowInto()],
});
```

Adjust viscosity with a chance denominator:

```ts
program: [...flowInto("EMPTY", 3)]
```

Larger denominators move less often and therefore feel more viscous.

## 4. Emitter / consumer resource loops

A robust ecosystem usually needs both production and removal. Emitters transform empty space into a resource; consumers use that resource.

```ts
export const Emitter = defineElement({
  name: "EMITTER",
  program: [
    targetAny(EW.ADJACENT4WAY).is("EMPTY").chance(40).mutate(Food),
  ],
});

export const Grazer = defineElement({
  name: "GRAZER",
  program: [
    targetAny(EW.ADJACENT8WAY).is(Food).destroy(),
    diffuseInto(),
  ],
});
```

The consumer falls through to diffusion when no food is available. The emitter is intentionally probabilistic so it does not fill space immediately.

## 5. Bounded replication

Unbounded replication is easy. Robust replication has local pressure feedback.

```ts
export const Lichen = defineElement({
  name: "LICHEN",
  program: [
    neighborCount(EW.ADJACENT8WAY, "LICHEN").lt(3, [
      targetAny(EW.ADJACENT4WAY).is("EMPTY").chance(12).move("LICHEN"),
    ]),
    diffuseInto(),
  ],
});
```

This is not a hard population cap, and that is fine. It is local homeostasis: dense clusters stop expanding as often, while damaged or sparse regions can regrow.

Other bounding mechanisms include finite energy, age-based decay, consumers, and mutation into inert material.

## 6. Density-regulating reactions

Neighbor counts can regulate composition rather than movement.

```ts
export const Condenser = defineElement({
  name: "CONDENSER",
  state: { flashes: 0 },
  program: [
    neighborCount(EW.ADJACENT8WAY, Fizz).gte(3, [
      sequence([
        targetAny(EW.ADJACENT8WAY).is(Fizz).mutate(Res),
        writeSelf("flashes", 1, "add"),
      ]),
    ]),
  ],
});
```

`sequence` is essential here because mutation and bookkeeping are independent effects. Without it, a successful mutation would end the chain before the count write—or vice versa depending on ordering.

## 7. Decaying trails as stigmergy

Atoms cannot leave notes in a global database, but they can leave physical evidence in the grid.

```ts
const trailDecay = makeDecay(80, 2);

export const Trail = defineElement({
  name: "TRAIL",
  classes: ["TRAIL", "DECAYABLE"],
  behavior: (self, ew) => {
    trailDecay(self, ew);
  },
});

export const Tracker = defineElement({
  name: "TRACKER",
  state: { heading: -1 },
  behavior: (self, ew) => {
    let heading = self.read("heading") ?? -1;
    if (heading < 0) {
      self.write("heading", randomHeading(ew.random));
      return;
    }

    const movedTo = moveDirectionally(self, ew, "EMPTY", Trail);
    headingAfterMove(self, ew, movedTo, heading);
  },
});
```

The trail is physical, local, inspectable, and temporary. Other elements can sense `"TRAIL"` without knowing which agent created it. Because it decays, stale information eventually disappears.

For exact trail ownership or multiple trail kinds, use separate trail element types or numeric state such as `lineId`.

## 8. Directional wandering with congestion recovery

A directional agent should have a response to being blocked.

```ts
behavior: (self, ew) => {
  let heading = self.read("heading") ?? randomHeading(ew.random);
  const movedTo = moveDirectionally(self, ew, "EMPTY");

  if (movedTo < 0) {
    heading = slightRandomHeading(heading, ew.random);
  } else if (ew.random.oneIn(10)) {
    heading = slightRandomHeading(heading, ew.random);
  }

  headingAfterMove(self, ew, movedTo, heading);
}
```

This creates exploration rather than permanent deadlock. For stronger robustness, reverse at edges or add a diffusion fallback.

## 9. Local alignment and flocking

Agents can coordinate by copying nearby state rather than using a leader.

```ts
const neighbor = ew.firstRandom(EW.ADJACENT8WAY, "FLOCKER");
if (neighbor >= 0) {
  heading = ew.read(neighbor, "heading") ?? heading;
}
```

This is approximate and occasionally wrong. That is acceptable: local consensus is robust because it has no single point of failure.

## 10. Attraction and repulsion pressure

Use attraction for cohesion and avoidance for spacing:

```ts
const attractKin = makeAttractor("KIN", [...EW.LAYER2, ...EW.LAYER3, ...EW.LAYER4]);
const avoidCrowding = makeAvoider("KIN", EW.ADJACENT8WAY, [...EW.LAYER2, ...EW.LAYER3]);

behavior: (self, ew) => {
  if (!avoidCrowding(self, ew)) attractKin(self, ew);
}
```

The result is not exact packing. It is a local pressure system that can repair sparse regions and relieve dense ones.

Use `makeRepeller` when the sensing atom should push other atoms away rather than moving itself.

## 11. Structural growth with finite propagation

Builders often propagate copies of themselves for a bounded number of steps, then transform into structure.

```ts
if (!self.read("didSpread") && empties.length && currentStep < totalSteps) {
  ew.mutateMany(empties, element, {
    currentStep: currentStep + 1,
    totalSteps,
  });
}
self.write("didSpread", 1);
if (self.age > transitionAge) ew.mutate(0, builtElement);
```

The important robust-first properties are:

- bounded `currentStep`/`totalSteps`;
- propagation through local empty sites;
- eventual transformation into inert or lower-activity material;
- no reliance on a central build planner.

## 12. Exact identity versus family identity

Use classification queries for physical roles:

```ts
targetAny(EW.S_TRIAD).is("WATER").swap()
```

Use exact definitions when a mechanism would break if another element shares the role:

```ts
targetAny(EW.ADJACENT8WAY).is(Looper).destroy()
```

A good convention is:

- classifications for material physics (`"MOVABLE"`, `"WATER"`, `"DECAYABLE"`, `"DIRECTIONAL"`);
- exact types for linked structures, paired agents, or state schemas.

## 13. Damage-tolerant linked structures

Linked worms, meshes, and lines can store local link indexes in numeric state, but those links can become stale after swaps, mutation, or deletion. Robust implementations repeatedly validate links and clear impossible ones.

The `SwapWorm` port demonstrates the pattern:

- read `ahead`/`behind` link state;
- verify that the linked index still contains the expected type;
- clear invalid links;
- decay or destroy orphaned segments;
- use `temp` state to coordinate local motion without assuming atomic multi-event transactions.

This is more complex than diffusion because multi-agent structure is inherently harder. Prototype it imperatively before expecting declarative representation.

## 14. Recycling failure

Failure should usually become something useful or harmless:

- dead organisms become `Res` or inert walls;
- old signals decay to `EMPTY`;
- blocked builders transform instead of retrying forever;
- orphaned structure segments become debris that other elements can consume.

Recycling closes material loops and keeps one failed experiment from permanently occupying the grid.
