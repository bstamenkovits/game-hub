/**
 * Board model. A board is size x size cells in row-major order.
 * Rows, columns and regions are numbered 0 to size - 1.
 */

export type Size = 6 | 8 | 10 | 12;

export const SIZES: readonly Size[] = [6, 8, 10, 12];

/** Stars in each row, column and region. */
export type StarCount = 1 | 2;

export const STAR_COUNTS: readonly StarCount[] = [1, 2];

/** Smallest size with 2 stars. 6x6 has no valid 2-star board, and 8x8 has only 2. */
const MIN_TWO_STAR_SIZE: Size = 10;

/** null is an empty cell. A mark is the player's note "no star here". */
export type Cell = 'mark' | 'star' | null;

/** size * size cells, row-major. */
export type Board = readonly Cell[];

/** The region index of each cell, row-major. */
export type RegionMap = readonly number[];

export interface Puzzle {
  readonly size: Size;
  readonly starCount: StarCount;
  readonly regions: RegionMap;
}

export function isSize(value: unknown): value is Size {
  return SIZES.includes(value as Size);
}

export function isStarCount(value: unknown): value is StarCount {
  return STAR_COUNTS.includes(value as StarCount);
}

export function isStarCountAllowed(size: Size, starCount: StarCount): boolean {
  return starCount === 1 || size >= MIN_TWO_STAR_SIZE;
}

export function getCellCount(size: Size): number {
  return size * size;
}

export function getRowIdx(cellIdx: number, size: Size): number {
  return Math.floor(cellIdx / size);
}

export function getColIdx(cellIdx: number, size: Size): number {
  return cellIdx % size;
}

export function createEmptyBoard(size: Size): Board {
  return new Array<Cell>(getCellCount(size)).fill(null);
}

type NeighborTable = readonly (readonly number[])[];

function computeNeighborTable(
  size: Size,
  isNeighbor: (rowDistance: number, colDistance: number) => boolean,
): NeighborTable {
  const cellIdxs = Array.from({ length: getCellCount(size) }, (_, i) => i);
  return cellIdxs.map((cellIdx) =>
    cellIdxs.filter((otherIdx) =>
      isNeighbor(
        Math.abs(getRowIdx(cellIdx, size) - getRowIdx(otherIdx, size)),
        Math.abs(getColIdx(cellIdx, size) - getColIdx(otherIdx, size)),
      ),
    ),
  );
}

const TOUCHING_TABLES = new Map<Size, NeighborTable>(
  SIZES.map((size) => [
    size,
    computeNeighborTable(
      size,
      (rowDistance, colDistance) => Math.max(rowDistance, colDistance) === 1,
    ),
  ]),
);

const SIDE_TABLES = new Map<Size, NeighborTable>(
  SIZES.map((size) => [
    size,
    computeNeighborTable(
      size,
      (rowDistance, colDistance) => rowDistance + colDistance === 1,
    ),
  ]),
);

/** The cells that touch a cell, also diagonally, ascending. */
export function getTouchingIdxs(
  cellIdx: number,
  size: Size,
): readonly number[] {
  return TOUCHING_TABLES.get(size)?.[cellIdx] ?? [];
}

/** The cells that share a side with a cell, ascending. */
export function getSideNeighborIdxs(
  cellIdx: number,
  size: Size,
): readonly number[] {
  return SIDE_TABLES.get(size)?.[cellIdx] ?? [];
}

/**
 * Cell indices of every unit: the rows first (top to bottom), then the columns
 * (left to right), then the regions. Each unit lists its cells in ascending order.
 */
export function getUnitIdxs(
  size: Size,
  regions: RegionMap,
): readonly (readonly number[])[] {
  const units: number[][] = Array.from({ length: 3 * size }, () => []);
  regions.forEach((regionIdx, cellIdx) => {
    units[getRowIdx(cellIdx, size)]?.push(cellIdx);
    units[size + getColIdx(cellIdx, size)]?.push(cellIdx);
    units[2 * size + regionIdx]?.push(cellIdx);
  });
  return units;
}

function countReachableCells(
  startIdx: number,
  size: Size,
  regions: RegionMap,
): number {
  const reachedIdxs = new Set([startIdx]);
  const openIdxs = [startIdx];
  for (
    let cellIdx = openIdxs.pop();
    cellIdx !== undefined;
    cellIdx = openIdxs.pop()
  ) {
    for (const neighborIdx of getSideNeighborIdxs(cellIdx, size)) {
      if (
        regions[neighborIdx] === regions[startIdx] &&
        !reachedIdxs.has(neighborIdx)
      ) {
        reachedIdxs.add(neighborIdx);
        openIdxs.push(neighborIdx);
      }
    }
  }
  return reachedIdxs.size;
}

/** True when the map has one region index per cell and exactly `size` connected regions. */
export function isRegionMapValid(regions: RegionMap, size: Size): boolean {
  if (
    regions.length !== getCellCount(size) ||
    !regions.every(
      (regionIdx) =>
        Number.isInteger(regionIdx) && regionIdx >= 0 && regionIdx < size,
    )
  ) {
    return false;
  }
  return getUnitIdxs(size, regions)
    .slice(2 * size)
    .every((regionIdxs) => {
      const startIdx = regionIdxs[0];
      return (
        startIdx !== undefined &&
        countReachableCells(startIdx, size, regions) === regionIdxs.length
      );
    });
}
