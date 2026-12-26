/**
 * Board model. A grid is size x size cells in row-major order.
 * Rows and columns are numbered 0 to size - 1.
 */

export type Size = 6 | 8 | 10 | 12;

export const SIZES: readonly Size[] = [6, 8, 10, 12];

/** The fixed part of a game. The player cannot change it. */
export interface Puzzle {
  readonly size: Size;
  /** The aquarium index of each cell, row-major. Aquariums are numbered from 0 without gaps. */
  readonly aquariumIdxs: readonly number[];
  /** Number of water cells per line, in `getLineIdxs` order: rows, then columns. */
  readonly clues: readonly number[];
}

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

/** The cells that share an edge with a cell. */
export function getNeighborIdxs(cellIdx: number, size: Size): number[] {
  const rowIdx = getRowIdx(cellIdx, size);
  const colIdx = getColIdx(cellIdx, size);
  const neighborIdxs: number[] = [];
  if (rowIdx > 0) neighborIdxs.push(cellIdx - size);
  if (rowIdx < size - 1) neighborIdxs.push(cellIdx + size);
  if (colIdx > 0) neighborIdxs.push(cellIdx - 1);
  if (colIdx < size - 1) neighborIdxs.push(cellIdx + 1);
  return neighborIdxs;
}

/** The cells on a straight path between two cells, both included. */
export function getPathIdxs(
  startIdx: number,
  endIdx: number,
  size: Size,
): readonly number[] {
  const startRowIdx = getRowIdx(startIdx, size);
  const startColIdx = getColIdx(startIdx, size);
  const rowDistance = getRowIdx(endIdx, size) - startRowIdx;
  const colDistance = getColIdx(endIdx, size) - startColIdx;
  const stepCount = Math.max(Math.abs(rowDistance), Math.abs(colDistance));
  return Array.from({ length: stepCount + 1 }, (_, step) => {
    const progress = stepCount === 0 ? 0 : step / stepCount;
    const rowIdx = startRowIdx + Math.round(rowDistance * progress);
    const colIdx = startColIdx + Math.round(colDistance * progress);
    return rowIdx * size + colIdx;
  });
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
