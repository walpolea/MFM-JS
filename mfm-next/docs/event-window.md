# The event window

Every element behavior is centered on one site and sees a fixed radius-4 Manhattan diamond: 41 sites total. Index `0` is the center, or origin.

```text
  .   .   .   .  38   .   .   .   .
  .   .   .  31  22  33   .   .   .
  .   .  25  15  10  17  27   .   .
  .  29  13   5   2   7  19  35   .
 37  21   9   1   0   4  12  24  40
  .  30  14   6   3   8  20  36   .
  .   .  26  16  11  18  28   .   .
  .   .   .  32  23  34   .   .   .
  .   .   .   .  39   .   .   .   .
```

The missing corners are not valid event-window sites. The geometry is intentionally local: an atom cannot scan the grid, path-plan globally, or directly observe remote state.

## What happens during one event

1. The scheduler chooses a center site.
2. The atom at that center gets one behavior invocation.
3. The element reads and mutates sites in the event window.
4. Those mutations are immediately visible to later operations in the same event.
5. The event ends; another center is chosen elsewhere or later.

Within one event, operations are atomic relative to other events. Across events, there is no transaction boundary. If a mechanism needs several events, assume other atoms can interfere between them.

## Coordinates and direction

The coordinate system is grid-like:

- `1` is west;
- `2` is north;
- `3` is south;
- `4` is east;
- increasing `y` is downward in the usual screen/grid sense.

Thus falling uses `EW.S` and rising uses `EW.N`.

## Prefer named `EW` sets

Raw indexes are sometimes useful for legacy ports and specialized geometry, but named sets are clearer and less error-prone.

| Constant | Meaning |
| --- | --- |
| `EW.ORIGIN` | center only, index `0` |
| `EW.W`, `EW.N`, `EW.S`, `EW.E` | immediate cardinal neighbors |
| `EW.NW`, `EW.SW`, `EW.NE`, `EW.SE` | immediate diagonal neighbors |
| `EW.ADJACENT4WAY` | immediate cardinal neighbors |
| `EW.DIAGONAL4WAY` | immediate diagonal neighbors |
| `EW.ADJACENT8WAY` | immediate cardinal plus diagonal neighbors |
| `EW.HORIZONTAL` | immediate west/east |
| `EW.N_DIAGONALS`, `EW.S_DIAGONALS` | upper/lower diagonal pairs |
| `EW.N_TRIAD`, `EW.S_TRIAD` | cardinal plus diagonals toward north/south |
| `EW.LAYER1` … `EW.LAYER4` | Manhattan-distance layers |
| `EW.W_LINE`, `EW.N_LINE`, `EW.S_LINE`, `EW.E_LINE` | cardinal rays within the window |
| `EW.NW_LINE` etc. | diagonal rays within the window |
| `EW.EQUATOR` | west/east horizontal line through the origin |
| `EW.PRIME_MERIDIAN` | north/south vertical line through the origin |
| `EW.*_QUADRANT` | directional quadrant sets |
| `EW.ALL` | all 41 sites, including the origin |
| `EW.ALLADJACENT` | all sites except the origin |

Inspect `src/core/offsets.ts` before relying on a less-obvious set. In particular, `EW.EQUATOR`, `EW.PRIME_MERIDIAN`, and `EW.ALL` include index `0`.

## Validity and edges

Grid edges clip the event window. Imperative code can use:

```ts
ew.exists(index)
ew.type(index)       // -1 outside the valid grid
ew.typeName(index)   // "OUT_OF_BOUNDS" outside the valid grid
```

Declarative target selection ignores invalid sites automatically.

Edges are not walls unless your element treats them that way. A directional agent that only moves into `EMPTY` will become stuck at an edge unless it reverses, turns, decays, or otherwise has a fallback.

## Candidate selection

`targetAny`, `selectRandom`, `ew.firstRandom`, and `ew.filter(..., true)` select uniformly among valid candidates matching the query, not uniformly among raw indexes.

That distinction matters near edges and in crowded scenes. If only one candidate is valid, it is selected with probability one. If no candidate matches, selection returns failure/`-1`.

## Spatial scale is a design tool

The event window is large enough for non-trivial mechanisms:

- immediate contact: layer 1;
- close diagonals and near approaches: layer 2;
- sensing and repulsion pressure: layer 3;
- edge-of-awareness migration and trail following: layer 4.

Because an atom can act up to four sites away, movement is not limited to one-site steps. This can be useful, but long-range jumps inside the window can also feel discontinuous or overwrite important intermediate structure. Use immediate motion for physical materials unless the element is intentionally teleporting, projecting, or repelling.

## The window is all coordination you get

Robust coordination has to be encoded locally. Common approaches are:

- direct contact and swapping;
- counts of nearby atoms;
- headings written into neighbors;
- decaying trails;
- resource/waste elements;
- dynamic classifications;
- structured arrangements of inert or semi-inert elements.

If a design needs information beyond radius 4, propagate it through the grid using other atoms or persistent material rather than reaching outside the event model.
