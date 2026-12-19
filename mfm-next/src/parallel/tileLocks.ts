export interface OwnedTile {
  readonly id: number;
  readonly column: number;
  readonly row: number;
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

export interface TileGridLayout {
  readonly width: number;
  readonly height: number;
  readonly tileSize: number;
  readonly tileWidth: number;
  readonly tileHeight: number;
  readonly tilesX: number;
  readonly tilesY: number;
  readonly tiles: OwnedTile[];
  readonly verticalEdgeCount: number;
  readonly horizontalEdgeCount: number;
  readonly cornerCount: number;
  readonly lockCount: number;
}

export function createTileGridLayout(width: number, height: number, tileWidth: number = 128, tileHeight: number = tileWidth): TileGridLayout {
  if (!Number.isInteger(tileWidth) || tileWidth < 1 || !Number.isInteger(tileHeight) || tileHeight < 1) {
    throw new Error(`Tile dimensions must be positive integers, received ${tileWidth}×${tileHeight}`);
  }
  const tilesX = Math.max(1, Math.ceil(width / tileWidth));
  const tilesY = Math.max(1, Math.ceil(height / tileHeight));
  const tiles: OwnedTile[] = [];

  for (let row = 0; row < tilesY; row++) {
    for (let column = 0; column < tilesX; column++) {
      const x0 = column * tileWidth;
      const y0 = row * tileHeight;
      tiles.push({
        id: row * tilesX + column,
        column,
        row,
        x0,
        y0,
        x1: Math.min(width, x0 + tileWidth),
        y1: Math.min(height, y0 + tileHeight),
      });
    }
  }

  const verticalEdgeCount = Math.max(0, tilesX - 1) * tilesY;
  const horizontalEdgeCount = tilesX * Math.max(0, tilesY - 1);
  const cornerCount = Math.max(0, tilesX - 1) * Math.max(0, tilesY - 1);
  return {
    width,
    height,
    tileSize: tileWidth,
    tileWidth,
    tileHeight,
    tilesX,
    tilesY,
    tiles,
    verticalEdgeCount,
    horizontalEdgeCount,
    cornerCount,
    lockCount: verticalEdgeCount + horizontalEdgeCount + cornerCount,
  };
}


export function assignTilesToWorkers(layout: TileGridLayout, workerCount: number): OwnedTile[][] {
  const assignments: OwnedTile[][] = Array.from({ length: workerCount }, () => []);
  const areas = new Array<number>(workerCount).fill(0);
  const tilesByArea = [...layout.tiles].sort((a, b) => (b.x1 - b.x0) * (b.y1 - b.y0) - (a.x1 - a.x0) * (a.y1 - a.y0));

  for (const tile of tilesByArea) {
    let worker = 0;
    for (let index = 1; index < workerCount; index++) if (areas[index] < areas[worker]) worker = index;
    assignments[worker].push(tile);
    areas[worker] += (tile.x1 - tile.x0) * (tile.y1 - tile.y0);
  }
  return assignments;
}

export function createTileLocks(layout: TileGridLayout, shared: boolean = true): Int32Array {
  if (shared) {
    if (typeof SharedArrayBuffer === "undefined") throw new Error("SharedArrayBuffer is required for tile locking");
    return new Int32Array(new SharedArrayBuffer(layout.lockCount * 4));
  }
  return new Int32Array(new ArrayBuffer(layout.lockCount * 4));
}

export function verticalEdgeLockId(layout: TileGridLayout, boundaryColumn: number, row: number): number {
  return row * (layout.tilesX - 1) + boundaryColumn;
}

export function horizontalEdgeLockId(layout: TileGridLayout, column: number, boundaryRow: number): number {
  return layout.verticalEdgeCount + boundaryRow * layout.tilesX + column;
}

export function cornerLockId(layout: TileGridLayout, boundaryColumn: number, boundaryRow: number): number {
  return layout.verticalEdgeCount + layout.horizontalEdgeCount + (boundaryRow - 1) * (layout.tilesX - 1) + boundaryColumn - 1;
}

function insertLockId(ids: Int32Array, count: number, id: number): number {
  for (let index = 0; index < count; index++) if (ids[index] === id) return count;
  let position = count;
  ids[position] = id;
  count++;
  while (position > 0 && ids[position - 1] > ids[position]) {
    const value = ids[position - 1];
    ids[position - 1] = ids[position];
    ids[position] = value;
    position--;
  }
  return count;
}

export function boundaryLockIds(
  layout: TileGridLayout,
  tile: OwnedTile,
  x: number,
  y: number,
  radius: number,
  ids: Int32Array
): number {
  const guard = radius * 2 + 1;
  const nearLeft = x - tile.x0 < guard && tile.x0 > 0;
  const nearRight = tile.x1 - 1 - x < guard && tile.x1 < layout.width;
  const nearTop = y - tile.y0 < guard && tile.y0 > 0;
  const nearBottom = tile.y1 - 1 - y < guard && tile.y1 < layout.height;
  let count = 0;

  if (nearLeft) count = insertLockId(ids, count, verticalEdgeLockId(layout, tile.column - 1, tile.row));
  if (nearRight) count = insertLockId(ids, count, verticalEdgeLockId(layout, tile.column, tile.row));
  if (nearTop) count = insertLockId(ids, count, horizontalEdgeLockId(layout, tile.column, tile.row - 1));
  if (nearBottom) count = insertLockId(ids, count, horizontalEdgeLockId(layout, tile.column, tile.row));

  if (nearLeft && nearTop) count = insertLockId(ids, count, cornerLockId(layout, tile.column, tile.row));
  if (nearRight && nearTop) count = insertLockId(ids, count, cornerLockId(layout, tile.column + 1, tile.row));
  if (nearLeft && nearBottom) count = insertLockId(ids, count, cornerLockId(layout, tile.column, tile.row + 1));
  if (nearRight && nearBottom) count = insertLockId(ids, count, cornerLockId(layout, tile.column + 1, tile.row + 1));

  return count;
}

export function acquireAtomicLocks(locks: Int32Array, ids: Int32Array, count: number): number {
  let spins = 0;
  for (let index = 0; index < count; index++) {
    const id = ids[index];
    while (Atomics.compareExchange(locks, id, 0, 1) !== 0) spins++;
  }
  return spins;
}

export function releaseAtomicLocks(locks: Int32Array, ids: Int32Array, count: number): void {
  for (let index = count - 1; index >= 0; index--) Atomics.store(locks, ids[index], 0);
}
