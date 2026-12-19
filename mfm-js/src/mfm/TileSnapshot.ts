import { Element } from "./Element";
import { ElementRegistry } from "./ElementRegistry";
import { ElementTypeLookup } from "./PhysicsSet";
import { RandomSource } from "./RandomSource";
import { Tile } from "./Tile";

export interface AtomSnapshot {
  x: number;
  y: number;
  type: string;
  state?: Record<string, unknown>;
  classifications?: string[];
}

export interface TileSnapshot {
  version: 1;
  width: number;
  height: number;
  atoms: AtomSnapshot[];
}

const cloneSerializable = (value: unknown): unknown => {
  if (value === null || value === undefined) return value;
  const type = typeof value;
  if (type === "boolean" || type === "number" || type === "string") return value;
  if (type === "function" || type === "symbol" || type === "bigint") return undefined;

  if (Array.isArray(value)) {
    return value.map((item) => cloneSerializable(item));
  }

  if (value instanceof Set) {
    return Array.from(value, (item) => cloneSerializable(item));
  }

  if (value instanceof Map) {
    const out: Record<string, unknown> = {};
    value.forEach((v, k) => {
      const cloned = cloneSerializable(v);
      if (cloned !== undefined) {
        out[String(k)] = cloned;
      }
    });
    return out;
  }

  if (type === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const cloned = cloneSerializable(v);
      if (cloned !== undefined) {
        out[k] = cloned;
      }
    }
    return out;
  }

  return undefined;
};

export const captureTileSnapshot = (tile: Tile): TileSnapshot => {
  const atoms: AtomSnapshot[] = [];

  for (const site of tile.sitesArray) {
    const atom = site.atom;
    if (!atom || atom.isCore("EMPTY")) continue;

    const { x, y } = site.location.coordinate;
    const state = cloneSerializable(atom.state) as Record<string, unknown> | undefined;
    const classifications = Array.from(atom.classes).sort();

    atoms.push({
      x,
      y,
      type: atom.TYPE.name,
      state,
      classifications,
    });
  }

  return {
    version: 1,
    width: tile.width,
    height: tile.height,
    atoms,
  };
};

export const restoreTileSnapshot = (
  tile: Tile,
  snapshot: TileSnapshot,
  registry: ElementTypeLookup = ElementRegistry
): void => {
  if (!snapshot || snapshot.version !== 1) {
    throw new Error(`Unsupported tile snapshot version: ${snapshot?.version}`);
  }

  if (snapshot.width !== tile.width || snapshot.height !== tile.height) {
    throw new Error(
      `Snapshot dimensions (${snapshot.width}x${snapshot.height}) do not match tile dimensions (${tile.width}x${tile.height}).`
    );
  }

  // Validate all atoms before mutating the tile so failures leave the tile untouched.
  const prepared: Array<{ x: number; y: number; atom: Element }> = [];

  for (const entry of snapshot.atoms) {
    if (entry.x < 0 || entry.y < 0 || entry.x >= tile.width || entry.y >= tile.height) {
      throw new Error(`Snapshot atom "${entry.type}" at (${entry.x}, ${entry.y}) is out of bounds.`);
    }

    const elementType = registry.getType(entry.type);
    if (!elementType || !elementType.CREATE) {
      throw new Error(`Unknown element type "${entry.type}" in snapshot registry.`);
    }

    const restoredState = entry.state ? (cloneSerializable(entry.state) as Record<string, unknown>) : undefined;
    const atom: Element = elementType.CREATE(undefined, restoredState);
    if (restoredState) {
      Object.assign(atom.state, restoredState);
    }

    if (entry.classifications) {
      const desired = new Set(entry.classifications.map((c) => c.toUpperCase()));
      for (const existing of Array.from(atom.classes)) {
        if (!desired.has(existing)) {
          atom.declassify(existing);
        }
      }
      for (const cls of desired) {
        if (!atom.classes.has(cls)) {
          atom.classifyAs(cls);
        }
      }
    }

    prepared.push({ x: entry.x, y: entry.y, atom });
  }

  tile.clear();

  for (const { x, y, atom } of prepared) {
    const site = tile.getSiteByXY(x, y);
    if (site) {
      site.atom = atom;
    }
  }
};

export const createTileFromSnapshot = (
  snapshot: TileSnapshot,
  registry: ElementTypeLookup = ElementRegistry,
  random?: RandomSource
): Tile => {
  const tile = new Tile(snapshot.width, snapshot.height, random);
  restoreTileSnapshot(tile, snapshot, registry);
  return tile;
};
