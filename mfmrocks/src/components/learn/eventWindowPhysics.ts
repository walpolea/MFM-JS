import {
  Element,
  EventWindow,
  ScopedElementRegistry,
  type EWIndex,
  type ICoordinate,
  type PhysicsSet,
  type Tile,
  type TileSnapshot,
} from "mfm-js";

export class Beacon extends Element {
  static CREATE = Beacon.CREATOR(
    {
      name: "BEACON",
      symbol: "BCN",
      class: Beacon,
      color: 0xf59e0b,
      classifications: ["BEACON"],
    },
    {},
    { registerGlobal: false }
  );

  behave(ew: EventWindow) {
    super.behave(ew);
  }
}

export class Barrier extends Element {
  static CREATE = Barrier.CREATOR(
    {
      name: "BARRIER",
      symbol: "WAL",
      class: Barrier,
      color: 0x64748b,
      classifications: ["BARRIER"],
    },
    {},
    { registerGlobal: false }
  );

  behave(ew: EventWindow) {
    super.behave(ew);
  }
}

export class Spark extends Element {
  static CREATE = Spark.CREATOR(
    {
      name: "SPARK",
      symbol: "SPK",
      class: Spark,
      color: 0xf43f5e,
      classifications: ["SPARK"],
    },
    { ttl: 2 },
    { registerGlobal: false }
  );

  behave(ew: EventWindow) {
    super.behave(ew);
    const remaining = (this.rd("ttl") ?? 2) - 1;
    this.wr("ttl", remaining);
    if (remaining <= 0) {
      ew.destroy(0);
    }
  }
}

export class Seeker extends Element {
  static CREATE = Seeker.CREATOR(
    {
      name: "SEEKER",
      symbol: "SKR",
      class: Seeker,
      color: 0x22d3ee,
      classifications: ["SEEKER"],
    },
    {},
    { registerGlobal: false }
  );

  behave(ew: EventWindow) {
    super.behave(ew);

    // 1. Check Layer 1 for an adjacent BEACON: if reached, emit a SPARK into an adjacent EMPTY cell.
    const adjacentBeacons = ew.filterByType(EventWindow.LAYER1, "BEACON");
    if (adjacentBeacons.length > 0) {
      this.wr("slideDir", null);
      const emptyAdjacent = ew.filter(EventWindow.LAYER1, "EMPTY", true);
      if (emptyAdjacent.length > 0) {
        ew.mutate(emptyAdjacent[0], Spark.CREATE);
      }
      return;
    }

    // 2. Scan the entire 41-site EventWindow (Layers 1..4) for any visible BEACON.
    const visibleBeacons = ew.filterByType(EventWindow.ALLADJACENT, "BEACON");
    const emptyNeighbors = ew.filterByType(EventWindow.LAYER1, "EMPTY");

    if (emptyNeighbors.length === 0) return;

    if (visibleBeacons.length > 0) {
      // Pick the closest BEACON by Manhattan distance inside the EventWindow.
      let bestBeaconIndex = visibleBeacons[0];
      let bestBeaconDist = Infinity;
      for (const idx of visibleBeacons) {
        const off = EventWindow.WINDOW_OFFSETS[idx];
        const dist = Math.abs(off.x) + Math.abs(off.y);
        if (dist < bestBeaconDist) {
          bestBeaconDist = dist;
          bestBeaconIndex = idx;
        }
      }

      const targetOffset = EventWindow.WINDOW_OFFSETS[bestBeaconIndex];
      const primaryX: EWIndex | null = targetOffset.x > 0 ? 4 : targetOffset.x < 0 ? 1 : null;
      const primaryY: EWIndex | null = targetOffset.y > 0 ? 3 : targetOffset.y < 0 ? 2 : null;
      const savedSlide = this.rd("slideDir") as EWIndex | null;

      // If currently sliding around a barrier, take the opening as soon as the blocked axis clears;
      // otherwise keep sliding along the barrier rather than doubling back.
      if (savedSlide) {
        const blockedAxis = savedSlide === 2 || savedSlide === 3 ? primaryX : primaryY;
        if (blockedAxis !== null) {
          if (emptyNeighbors.includes(blockedAxis)) {
            this.wr("slideDir", null);
            ew.swap(blockedAxis);
            return;
          }
          if (emptyNeighbors.includes(savedSlide)) {
            ew.swap(savedSlide);
            return;
          }
        }
      }

      const improvingMoves = emptyNeighbors.filter((moveIdx) => {
        const moveOffset = EventWindow.WINDOW_OFFSETS[moveIdx];
        const dist = Math.abs(targetOffset.x - moveOffset.x) + Math.abs(targetOffset.y - moveOffset.y);
        return dist < bestBeaconDist;
      });

      if (improvingMoves.length > 0) {
        this.wr("slideDir", null);
        const chosen = ew.random(improvingMoves);
        if (chosen !== undefined) {
          ew.swap(chosen);
          return;
        }
      }

      // Direct path is blocked (e.g. by a BARRIER): slide perpendicularly to route around it.
      const perpCandidates: EWIndex[] = (Math.abs(targetOffset.x) >= Math.abs(targetOffset.y) ? [2, 3] : [1, 4]).filter(
        (idx) => emptyNeighbors.includes(idx as EWIndex)
      ) as EWIndex[];

      const slideMove = perpCandidates.length > 0 ? ew.random(perpCandidates) : ew.random(emptyNeighbors);
      if (slideMove !== undefined) {
        this.wr("slideDir", slideMove);
        ew.swap(slideMove);
        return;
      }
    }

    // 3. No BEACON within Manhattan distance 4: wander randomly to an adjacent EMPTY cell.
    this.wr("slideDir", null);
    const wander = ew.random(emptyNeighbors);
    if (wander !== undefined) {
      ew.swap(wander);
    }
  }
}

export const EVENT_WINDOW_PHYSICS: PhysicsSet = {
  name: "EventWindow Lesson Physics",
  elements: [Seeker.CREATE.TYPE, Beacon.CREATE.TYPE, Barrier.CREATE.TYPE, Spark.CREATE.TYPE],
  documentation: [
    {
      type: "SEEKER",
      summary: "Scans its 41-site EventWindow for a BEACON.",
      rule: "Moves toward the nearest BEACON inside Manhattan distance 4, emits a SPARK when adjacent, or wanders randomly when no BEACON is in range.",
    },
    {
      type: "BEACON",
      summary: "Stationary landmark visible to SEEKER.",
      rule: "Takes no action on its own; only detectable when it falls inside an acting atom's EventWindow.",
    },
    {
      type: "BARRIER",
      summary: "Inert wall that blocks movement.",
      rule: "Prevents swapping into its site, but does not block EventWindow visibility.",
    },
    {
      type: "SPARK",
      summary: "Short-lived signal emitted next to a BEACON.",
      rule: "Destroys itself after 2 of its own events, returning its site to EMPTY.",
    },
  ],
};

export const EVENT_WINDOW_REGISTRY = ScopedElementRegistry.fromPhysicsSet(EVENT_WINDOW_PHYSICS);

export interface LessonScenario {
  id: string;
  title: string;
  summary: string;
  seed: string;
  defaultInspect: ICoordinate;
  snapshot: TileSnapshot;
}

export const EVENT_WINDOW_SCENARIOS: LessonScenario[] = [
  {
    id: "beyond-horizon",
    title: "1. Beyond the Horizon",
    summary:
      "SEEKER starts 5 cells west of BEACON — one cell outside Layer 4. Step to watch it wander blindly until BEACON enters its 41-site EventWindow.",
    seed: "horizon-42",
    defaultInspect: { x: 3, y: 5 },
    snapshot: {
      version: 1,
      width: 13,
      height: 11,
      atoms: [
        { x: 3, y: 5, type: "SEEKER" },
        { x: 8, y: 5, type: "BEACON" },
      ],
    },
  },
  {
    id: "edge-clipping",
    title: "2. Edge Clipping",
    summary:
      "Near the top-left corner, EventWindow sites outside the grid are undefined rather than wrapping. BEACON sits at the exact eastern tip of Layer 4 (EW #40).",
    seed: "corner-7",
    defaultInspect: { x: 1, y: 1 },
    snapshot: {
      version: 1,
      width: 13,
      height: 11,
      atoms: [
        { x: 1, y: 1, type: "SEEKER" },
        { x: 5, y: 1, type: "BEACON" },
        { x: 3, y: 0, type: "BARRIER" },
        { x: 3, y: 2, type: "BARRIER" },
      ],
    },
  },
  {
    id: "wall-sight",
    title: "3. Walls & Local Sight",
    summary:
      "EventWindows read all 41 sites within Manhattan distance 4 — even across a BARRIER. SEEKER senses BEACON in Layer 3 and routes around the wall.",
    seed: "wall-19",
    defaultInspect: { x: 4, y: 5 },
    snapshot: {
      version: 1,
      width: 13,
      height: 11,
      atoms: [
        { x: 4, y: 5, type: "SEEKER" },
        { x: 7, y: 5, type: "BEACON" },
        { x: 6, y: 4, type: "BARRIER" },
        { x: 6, y: 5, type: "BARRIER" },
        { x: 6, y: 6, type: "BARRIER" },
      ],
    },
  },
];

export const getLayerForIndex = (index: EWIndex): 0 | 1 | 2 | 3 | 4 => {
  if (index === 0) return 0;
  const off = EventWindow.WINDOW_OFFSETS[index];
  return (Math.abs(off.x) + Math.abs(off.y)) as 1 | 2 | 3 | 4;
};

export interface EventWindowInspection {
  origin: ICoordinate;
  originType: string;
  validSites: number;
  clippedSites: number;
  beaconsInWindow: Array<{ index: EWIndex; layer: number; coord: ICoordinate }>;
}

export const inspectEventWindow = (tile: Tile, origin: ICoordinate): EventWindowInspection | null => {
  const site = tile.getSiteByCoordinate(origin);
  if (!site) return null;

  let validSites = 0;
  const beaconsInWindow: Array<{ index: EWIndex; layer: number; coord: ICoordinate }> = [];

  for (let i = 0; i < EventWindow.WINDOW_OFFSETS.length; i++) {
    const idx = i as EWIndex;
    const neighbor = site.ew.getSite(idx);
    if (!neighbor) continue;
    validSites++;
    if (idx > 0 && neighbor.atom.is("BEACON")) {
      beaconsInWindow.push({
        index: idx,
        layer: getLayerForIndex(idx),
        coord: { ...neighbor.location.coordinate },
      });
    }
  }

  return {
    origin: { ...origin },
    originType: site.atom.TYPE.name,
    validSites,
    clippedSites: EventWindow.WINDOW_OFFSETS.length - validSites,
    beaconsInWindow,
  };
};
