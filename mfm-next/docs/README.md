# mfm-next element-builder documentation

These guides are for people authoring elements: small local rules that move, sense, react, replicate, cooperate, and survive on the MFM grid.

They complement two existing documents:

- `mfm-next/ELEMENTS.md` is the concise API reference.
- `mfm-next/ROADMAP.md` describes the engine architecture and longer-term implementation plan.

This documentation set is deliberately element-authoring oriented. It explains not only which API calls exist, but how to use them to build robust-first systems rather than fragile serial programs accidentally flattened onto a grid.

## Reading path

1. [Robust-first element design](./robust-first-design.md) — the mental model, constraints, and design checklist.
2. [The event window](./event-window.md) — the 41-site local geometry every element actually lives in.
3. [Declarative program rules](./program-rules.md) — the preferred rule vocabulary for common physics.
4. [Imperative behaviors and capabilities](./imperative-behaviors.md) — the escape hatch plus reusable movement, decay, wayfinding, attraction, and repulsion helpers.
5. [Interaction patterns](./interaction-patterns.md) — reusable robust-first mechanisms and element recipes.
6. [Testing and debugging](./testing-and-debugging.md) — deterministic tests, the browser studio, and common semantic traps.
7. [Authoring abstraction opportunities](./abstraction-opportunities.md) — DX gaps already identified, including which ones are now built in and which remain open.

## The shortest useful example

```ts
import { defineElement, diffuseInto, Empty, fallInto, sinkInto, Water } from "../src/main";

export const Gravel = defineElement({
  name: "GRAVEL",
  color: 0xc0a060,
  classes: ["GRANULAR", "MOVABLE"],
  program: [
    ...fallInto(),       // fall straight down, then down-diagonally into EMPTY
    sinkInto("WATER"),  // otherwise displace water downward/out of the way
  ],
});

export const Dust = defineElement({
  name: "DUST",
  color: 0xbbbbbb,
  classes: ["GAS", "MOVABLE"],
  program: [diffuseInto()],
});

export const elements = [Empty, Gravel, Dust, Water];
```

The important part is not the helper syntax. It is the model: each atom acts only when its site is selected, sees only its radius-4 neighborhood, uses stochastic local interactions, and leaves a system that can continue operating even when ordering, density, or neighbors change.

## Robust-first authoring in one paragraph

First be robust, then as correct as possible, then as efficient as necessary. In practice that means: no central controller, no global coordinates, no exact schedule assumptions, no fragile multi-event plans. Prefer local evidence, redundancy, decay, repair, diffusion, bounded replication, density feedback, passive trails, and behavior that remains useful when events arrive out of order. Then use the declarative compiler for hot common physics and imperative behavior only where the current rule language cannot yet express the mechanism.

## If you only remember eight rules

1. **An event is local.** You get the center plus 40 nearby sites, nothing else.
2. **An event is atomic; a plan is not.** Operations inside one event are synchronous, but the next event may be anywhere else.
3. **`swap` relocates without overwriting; `move` copies and overwrites; `mutate` replaces in place.**
4. **Program arrays fall through.** The first successful rule ends the event; use `sequence` for independent effects.
5. **String queries match type names or classifications; element definitions are exact types.**
6. **`chance(n)` means one-in-`n`.** `chance(4)` is probability `1/4`.
7. **Every mechanism needs a neutral behavior.** Decide what the atom does when nothing interesting is nearby.
8. **Design for damage and congestion.** Bounded replication, decay, redundancy, and local repair are features, not cleanup work.
