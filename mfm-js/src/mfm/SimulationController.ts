import { ElementRegistry } from "./ElementRegistry";
import { ElementTypeLookup } from "./PhysicsSet";
import { defaultRandomSource, RandomSource } from "./RandomSource";
import { explainSimulationEvent, SimulationEvent, SimulationOperation } from "./SimulationEvent";
import { Site } from "./Site";
import { Tile } from "./Tile";
import { ICoordinate } from "./TileCoordinate";
import { captureTileSnapshot, restoreTileSnapshot, TileSnapshot } from "./TileSnapshot";

export interface SimulationControllerOptions {
  random?: RandomSource;
  registry?: ElementTypeLookup;
}

export class SimulationController {
  private _tile: Tile;
  private _tick: number = 0;
  private _lastEvent: SimulationEvent | null = null;
  private random: RandomSource;
  private registry: ElementTypeLookup;

  running: boolean = false;

  constructor(tile: Tile, options: SimulationControllerOptions = {}) {
    this._tile = tile;
    this.random = options.random ?? tile.random ?? defaultRandomSource;
    this._tile.random = this.random;
    this.registry = options.registry ?? ElementRegistry;
  }

  get tile(): Tile {
    return this._tile;
  }

  get tick(): number {
    return this._tick;
  }

  get lastEvent(): SimulationEvent | null {
    return this._lastEvent;
  }

  setRandomSource(random: RandomSource): void {
    this.random = random;
    this._tile.random = random;
  }

  step(count: number = 1): SimulationEvent[] {
    const events: SimulationEvent[] = [];
    const totalSites = this._tile.sitesArray.length;
    if (totalSites === 0 || count <= 0) return events;

    for (let i = 0; i < count; i++) {
      const siteIndex = this.random.integerBelow(totalSites);
      const site = this._tile.sitesArray[siteIndex];
      events.push(this.executeSiteEvent(site));
    }

    return events;
  }

  stepAt(coord: ICoordinate): SimulationEvent {
    const site = this._tile.getSiteByCoordinate(coord);
    if (!site) {
      throw new Error(`No site exists at coordinate (${coord.x}, ${coord.y}).`);
    }
    return this.executeSiteEvent(site);
  }

  stepNextActive(): SimulationEvent | null {
    const activeSites: Site[] = [];
    for (const site of this._tile.sitesArray) {
      if (site.atom && !site.atom.isCore("EMPTY")) {
        activeSites.push(site);
      }
    }

    if (activeSites.length === 0) return null;

    const chosen = activeSites[this.random.integerBelow(activeSites.length)];
    return this.executeSiteEvent(chosen);
  }

  run(): void {
    this.running = true;
  }

  pause(): void {
    this.running = false;
  }

  reset(snapshot: TileSnapshot, random?: RandomSource): void {
    this.running = false;
    this._tick = 0;
    this._lastEvent = null;

    if (random) {
      this.random = random;
    }

    if (snapshot.width !== this._tile.width || snapshot.height !== this._tile.height) {
      this._tile = new Tile(snapshot.width, snapshot.height, this.random);
    } else {
      this._tile.random = this.random;
    }

    restoreTileSnapshot(this._tile, snapshot, this.registry);
  }

  captureSnapshot(): TileSnapshot {
    return captureTileSnapshot(this._tile);
  }

  private executeSiteEvent(site: Site): SimulationEvent {
    const operations: SimulationOperation[] = [];
    const origin: ICoordinate = { x: site.location.coordinate.x, y: site.location.coordinate.y };
    const originTypeBefore = site.atom.TYPE.name;
    const prevRecorder = this._tile.eventRecorder;

    this._tile.eventRecorder = {
      record(operation: SimulationOperation) {
        operations.push(operation);
      },
    };

    try {
      site.atom.behave(site.ew);
    } finally {
      this._tile.eventRecorder = prevRecorder;
    }

    this._tick += 1;
    const originTypeAfter = site.atom.TYPE.name;

    const baseEvent = {
      tick: this._tick,
      origin,
      originTypeBefore,
      originTypeAfter,
      operations,
    };

    const event: SimulationEvent = {
      ...baseEvent,
      explanation: explainSimulationEvent(baseEvent),
    };

    this._lastEvent = event;
    return event;
  }
}
