import { Empty } from "../elements/core/Empty";
import { IElementType } from "./Element";
import { EventWindow } from "./EventWindow";
import type { RandomSource } from "./RandomSource";
import type { EventRecorder } from "./SimulationEvent";
import { Site } from "./Site";
import { ICoordinate, TileCoordinate } from "./TileCoordinate";

export class Tile {
  width: number;
  height: number;
  private declare _sites: Map<string, Site>;
  sitesArray: Site[];
  eventWindowIndexes: Int32Array;
  random?: RandomSource;
  eventRecorder: EventRecorder | null = null;

  get sites(): Map<string, Site> {
    if (!this._sites) {
      this._sites = new Map<string, Site>();
      for (const site of this.sitesArray) {
        this._sites.set(site.id, site);
      }
    }
    return this._sites;
  }

  rands: Array<number>;
  cur: number = 0;

  isRunning: boolean = false;

  constructor(_width: number = 1, _height: number = 1, random?: RandomSource) {
    this.width = _width;
    this.height = _height;
    this.random = random;
    this.create();

    this.seedRandoms();
  }

  seedRandoms() {
    this.rands = new Array<number>();
    var array = new Uint32Array(16000);
    /* @ts-ignore */
    crypto.getRandomValues(array);

    for (var i = 0; i < array.length; i++) {
      this.rands.push(array[i] % (this.width * this.height));
    }
  }

  getSiteIndexByCoordinate(c: ICoordinate): number {
    if (c.x < 0 || c.y < 0 || c.x >= this.width || c.y >= this.height) return -1;
    return c.x * this.height + c.y;
  }

  getSiteByXY(x: number, y: number): Site {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return undefined;
    return this.sitesArray[x * this.height + y];
  }

  getSiteByCoordinate(c: ICoordinate): Site {
    return this.getSiteByXY(c.x, c.y);
  }

  getSiteById(id: string): Site {
    return this.getSiteByCoordinate(TileCoordinate.IdToCoordinate(id));
  }

  getRandomSite(): Site {
    if (this.random) {
      return this.getSiteByXY(this.random.integerBelow(this.width), this.random.integerBelow(this.height));
    }
    return this.getSiteByXY(~~(Math.random() * this.width), ~~(Math.random() * this.height));
  }

  getRandomSiteSeeded(): Site {
    if (this.cur > 15998) {
      this.seedRandoms();
      this.cur = 0;
    }
    this.cur++;
    return this.sitesArray[this.rands[this.cur]];
  }

  getRandomSiteInRange(range: number[]) {
    const y = ~~(Math.random() * (range[1] - range[0])) + range[0];
    const x = ~~(Math.random() * (range[3] - range[2])) + range[2];
    return this.getSiteByXY(x, y);
  }

  getRandomSiteInRangeSeeded(range: number[]) {
    if (this.cur > 15997) {
      this.seedRandoms();
      this.cur = 0;
    }
    this.cur++;

    const y = (this.rands[this.cur] % (range[1] - range[0])) + range[0];
    const x = (this.rands[this.cur + 1] % (range[3] - range[2])) + range[2];
    return this.getSiteByXY(x, y);
  }

  create() {
    this.sitesArray = new Array<Site>(this.width * this.height);

    let siteIndex = 0;
    for (let i: number = 0; i < this.width; i++) {
      //across columns (x)
      for (let j: number = 0; j < this.height; j++) {
        //down rows (y)
        const coordinate: ICoordinate = { x: i, y: j };
        const tc: TileCoordinate = new TileCoordinate(TileCoordinate.CoordinateToId(coordinate), coordinate);
        const site = new Site(tc);
        this.sitesArray[siteIndex++] = site;
      }
    }

    this.createEventWindowIndexes();

    //pregenerate each site's EventWindow and assign it into the site
    for (const site of this.sitesArray) {
      site.ew = new EventWindow(this, site.location.coordinate);
    }
  }

  private createEventWindowIndexes() {
    const offsets = EventWindow.WINDOW_OFFSETS;
    this.eventWindowIndexes = new Int32Array(this.sitesArray.length * offsets.length);

    for (let siteIndex = 0; siteIndex < this.sitesArray.length; siteIndex++) {
      const { x, y } = this.sitesArray[siteIndex].location.coordinate;
      const windowOffset = siteIndex * offsets.length;

      for (let i = 0; i < offsets.length; i++) {
        const xOffset = x + offsets[i].x;
        const yOffset = y + offsets[i].y;
        this.eventWindowIndexes[windowOffset + i] = xOffset >= 0 && yOffset >= 0 && xOffset < this.width && yOffset < this.height ? xOffset * this.height + yOffset : -1;
      }
    }
  }

  add(atomizer, x = 0, y = 0) {
    if (x >= 0 && y >= 0 && x < this.width && y < this.height) {
      const atom = atomizer();
      let site: Site = this.getSiteByCoordinate({ x, y });
      if (site) {
        site.atom = atom;
      }
    }
  }

  exportAtoms() {
    const atomMap = {};
    this.sitesArray
      .filter((s) => !s.atom.is("EMPTY"))
      .forEach((s) => {
        if (atomMap[s.atom.TYPE.name]) {
          atomMap[s.atom.TYPE.name] += `-${s.location.coordinate.x}x${s.location.coordinate.y}`;
        } else {
          atomMap[s.atom.TYPE.name] = `${s.atom.TYPE.name}`;
          atomMap[s.atom.TYPE.name] += `-${s.location.coordinate.x}x${s.location.coordinate.y}`;
        }
      });

    console.log(atomMap);
    return Object.values(atomMap);
  }

  clear(t: string = undefined) {
    if (t) {
      this.sitesArray.forEach((s) => {
        if (s.atom.is(t)) s.mutate(Empty.CREATE());
      });
    } else {
      this.sitesArray.forEach((s) => {
        s.mutate(Empty.CREATE());
      });
    }
  }
}
