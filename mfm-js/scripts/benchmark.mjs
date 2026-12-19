import { performance } from "node:perf_hooks";
import { DReg, Empty, Sand, Tile } from "../dist/mfm.js";

function seedBenchmarkRandoms(seed = 0xdecafbad) {
  let state = seed >>> 0;
  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };

  Math.random = next;
  crypto.getRandomValues = (array) => {
    for (let i = 0; i < array.length; i++) {
      array[i] = Math.floor(next() * 0x100000000);
    }
    return array;
  };
}

function mb(bytes) {
  return (bytes / 1024 / 1024).toFixed(1);
}

function measureCreation(width, height, iterations = 5) {
  new Tile(width, height);
  globalThis.gc?.();

  const start = performance.now();
  for (let i = 0; i < iterations; i++) {
    new Tile(width, height);
  }
  const elapsed = performance.now() - start;

  globalThis.gc?.();
  const beforeMem = process.memoryUsage().heapUsed;
  const retainedTile = new Tile(width, height);
  const afterMem = process.memoryUsage().heapUsed;
  console.log(`create ${width}x${height}: ${(elapsed / iterations).toFixed(1)}ms avg, retained heap ${mb(afterMem - beforeMem)}MB`);
  return retainedTile;
}

function fillSparse(tile, create, every = 4) {
  for (const site of tile.sitesArray) {
    const { x, y } = site.location.coordinate;
    site.atom = (x + y) % every === 0 ? create() : Empty.CREATE();
  }
}

function measureSimulation(label, create) {
  seedBenchmarkRandoms();
  const tile = new Tile(256, 128);
  fillSparse(tile, create);

  const frames = 60;
  const updatesPerFrame = tile.width * tile.height;
  const start = performance.now();

  for (let frame = 0; frame < frames; frame++) {
    for (let i = 0; i < updatesPerFrame; i++) {
      const { atom, ew } = tile.getRandomSiteSeeded();
      atom.behave(ew);
    }
  }

  const elapsed = performance.now() - start;
  const updates = frames * updatesPerFrame;
  console.log(`${label}: ${(updates / elapsed / 1000).toFixed(2)}M updates/s, AER ${(updates / (tile.width * tile.height) / (elapsed / 1000)).toFixed(1)}/site/s`);
}

for (const [width, height] of [[64, 64], [256, 128], [512, 256]]) {
  measureCreation(width, height);
}

measureSimulation("simulate sparse sand 256x128", Sand.CREATE);
measureSimulation("simulate sparse dreg 256x128", DReg.CREATE);
