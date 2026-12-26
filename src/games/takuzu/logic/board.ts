/**
 * Board model. A grid is size x size cells in row-major order.
 * Rows and columns are numbered 0 to size - 1.
 */

export type Size = 6 | 8 | 10 | 12 | 14;

export const SIZES: readonly Size[] = [6, 8, 10, 12, 14];

export type Tile = 'blue' | 'green';

/** null is an empty cell. */
export type Cell = Tile | null;

/** size * size cells, row-major. */
export type Grid = readonly Cell[];

export function isSize(value: unknown): value is Size {
  return SIZES.includes(value as Size);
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

export function getOtherTile(tile: Tile): Tile {
  return tile === 'blue' ? 'green' : 'blue';
}

export function createEmptyGrid(size: Size): Grid {
  return new Array<Cell>(getCellCount(size)).fill(null);
}

function computeLineIdxs(size: Size): readonly (readonly number[])[] {
  const rowLines = Array.from({ length: size }, (_, rowIdx) =>
    Array.from({ length: size }, (_, colIdx) => rowIdx * size + colIdx),
  );
  const colLines = Array.from({ length: size }, (_, colIdx) =>
    Array.from({ length: size }, (_, rowIdx) => rowIdx * size + colIdx),
  );
  return [...rowLines, ...colLines];
}

const LINE_IDXS = new Map<Size, readonly (readonly number[])[]>(
  SIZES.map((size) => [size, computeLineIdxs(size)]),
);

/**
 * Cell indices of every line: the rows first (top to bottom), then the columns (left to right).
 * Each line lists its cells in order. Line `size + colIdx` is column `colIdx`.
 */
export function getLineIdxs(size: Size): readonly (readonly number[])[] {
  const lineIdxs = LINE_IDXS.get(size);
  if (lineIdxs === undefined) {
    throw new RangeError(`Unsupported size ${String(size)}`);
  }
  return lineIdxs;
}
