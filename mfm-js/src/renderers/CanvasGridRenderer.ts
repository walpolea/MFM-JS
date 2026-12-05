import { EventWindow } from "../mfm/EventWindow";
import { Site } from "../mfm/Site";
import { Tile } from "../mfm/Tile";
import type { GridRenderer } from "./GridRenderer";

const IS_LITTLE_ENDIAN = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;

export class CanvasGridRenderer implements GridRenderer {
  rendererWidth: number;
  rendererHeight: number;

  tile: Tile;
  tileWidth: number;
  tileHeight: number;
  totalSites: number;
  siteSize: number;
  siteArray: Site[];

  renderSpeed: number = 1;
  fixedRenderSpeed: number = 1;
  renderMultiplier: number = 1;
  view!: HTMLCanvasElement;

  pointerDown: boolean = false;
  curSelectedElementFunction!: Function;
  selectedSite!: Site;
  mouseEnabled: boolean = true;
  brushSize: number = 1;

  private sourceCanvas!: HTMLCanvasElement;
  private sourceContext!: CanvasRenderingContext2D;
  private displayContext!: CanvasRenderingContext2D;
  private pixels!: Uint32Array;
  private imageData!: ImageData;
  private lastColors!: Uint32Array;
  private animationFrame: number = 0;
  private running: boolean = false;

  constructor(t: Tile, rendererW: number, rendererH: number) {
    this.tile = t;
    this.rendererWidth = rendererW;
    this.rendererHeight = rendererH;
    this.tileWidth = this.tile.width;
    this.tileHeight = this.tile.height;
    this.totalSites = this.tileWidth * this.tileHeight;
    this.siteSize = this.rendererWidth / this.tileWidth;
    this.siteArray = t.sitesArray;
  }

  async init() {
    this.initializeCanvas();
    this.initializeClickArea();
    this.startRendering();
  }

  private initializeCanvas() {
    this.sourceCanvas = document.createElement("canvas");
    this.sourceCanvas.width = this.tileWidth;
    this.sourceCanvas.height = this.tileHeight;
    this.sourceContext = this.sourceCanvas.getContext("2d", { alpha: false })!;

    this.view = document.createElement("canvas");
    this.view.width = this.rendererWidth;
    this.view.height = this.rendererHeight;
    this.view.style.touchAction = "none";
    this.displayContext = this.view.getContext("2d", { alpha: false })!;
    this.displayContext.imageSmoothingEnabled = true;

    const buffer = new ArrayBuffer(this.totalSites * 4);
    this.pixels = new Uint32Array(buffer);
    this.imageData = new ImageData(new Uint8ClampedArray(buffer), this.tileWidth, this.tileHeight);
    this.lastColors = new Uint32Array(this.totalSites);
    this.lastColors.fill(0xffffffff);
    this.updatePixels(true);
  }

  setRenderMultiplier(mult: number) {
    this.renderMultiplier = mult;
    this.renderSpeed = this.totalSites * mult;
    this.fixedRenderSpeed = this.totalSites * mult;
  }

  startRendering() {
    if (this.running) return;
    this.running = true;

    const tick = () => {
      if (!this.running) return;
      this.render();
      this.animationFrame = requestAnimationFrame(tick);
    };

    this.animationFrame = requestAnimationFrame(tick);
  }

  deconstruct() {
    this.running = false;
    if (this.animationFrame) cancelAnimationFrame(this.animationFrame);
    this.view.remove();
  }

  render() {
    const updates = this.fixedRenderSpeed;
    for (let i = 0; i < updates; i++) {
      const { atom, ew } = this.tile.getRandomSiteSeeded();
      atom.behave(ew);
    }

    this.updatePixels();
    this.sourceContext.putImageData(this.imageData, 0, 0);
    this.displayContext.drawImage(this.sourceCanvas, 0, 0, this.rendererWidth, this.rendererHeight);
  }

  private updatePixels(force: boolean = false) {
    let pixelIndex = 0;
    for (let y = 0; y < this.tileHeight; y++) {
      for (let x = 0; x < this.tileWidth; x++, pixelIndex++) {
        const siteIndex = x * this.tileHeight + y;
        const color = this.tile.sitesArray[siteIndex].atom.state.color;
        if (!force && this.lastColors[siteIndex] === color) continue;

        this.lastColors[siteIndex] = color;
        const r = (color >> 16) & 0xff;
        const g = (color >> 8) & 0xff;
        const b = color & 0xff;
        this.pixels[pixelIndex] = IS_LITTLE_ENDIAN ? (0xff << 24) | (b << 16) | (g << 8) | r : (r << 24) | (g << 16) | (b << 8) | 0xff;
      }
    }
  }

  initializeClickArea() {
    this.view.addEventListener("pointerdown", (e) => {
      this.pointerDown = true;
      this.view.setPointerCapture(e.pointerId);
      this.handleClick(e);
    });

    this.view.addEventListener("pointerup", (e) => {
      this.pointerDown = false;
      if (this.view.hasPointerCapture(e.pointerId)) this.view.releasePointerCapture(e.pointerId);
    });

    this.view.addEventListener("pointermove", (e) => this.handleClick(e));
  }

  getSitesFromCanvasXY(x: number, y: number, size: number = 1): Site[] {
    let sites = new Array<Site>();
    const overSite = this.getSiteFromCanvasXY(x, y);
    if (!overSite) return sites;

    switch (size) {
      case 5:
        sites.push(...EventWindow.LAYER4.map((i) => overSite.ew.getSite(i)));
      case 4:
        sites.push(...EventWindow.LAYER3.map((i) => overSite.ew.getSite(i)));
      case 3:
        sites.push(...EventWindow.LAYER2.map((i) => overSite.ew.getSite(i)));
      case 2:
        sites.push(...EventWindow.LAYER1.map((i) => overSite.ew.getSite(i)));
      case 1:
        sites.push(overSite);
    }

    return sites.filter((s) => s);
  }

  getSiteFromCanvasXY(x: number, y: number): Site {
    return this.tile.getSiteByXY(Math.floor(x / this.siteSize), Math.floor(y / this.siteSize));
  }

  handleClick(e: PointerEvent) {
    if (!this.mouseEnabled || !this.pointerDown) return;

    const rect = this.view.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * this.rendererWidth;
    const y = ((e.clientY - rect.top) / rect.height) * this.rendererHeight;
    const sites = this.getSitesFromCanvasXY(x, y, this.brushSize);
    sites.forEach((site) => this.addAtom(site));
  }

  addAtom(site: Site) {
    this.selectedSite = site;

    if (site && this.curSelectedElementFunction) {
      site.atom = this.curSelectedElementFunction();
    }
  }

  clear() {
    this.tile.clear();
  }
}
