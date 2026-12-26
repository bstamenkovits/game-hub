/**
 * Board model. A grid is size x size cells in row-major order.
 * Rows and columns are numbered 0 to size - 1.
 * The puzzle holds the trees and the clues. The grid holds the player marks.
 */

export type Size = 6 | 8 | 10 | 12;

export const SIZES: readonly Size[] = [6, 8, 10, 12];

/** Number of tents, and of trees, per size: about 20% of the cells. */
export const TENT_COUNTS: Readonly<Record<Size, number>> = {
  6: 7,
  8: 13,
  10: 20,
  12: 29,
};

export type Mark = 'grass' | 'tent';

/** null is a cell without a mark: a free cell or a tree. Use `isFreeCell` to tell them apart. */
export type Cell = Mark | null;

/** size * size cells, row-major. */
export type Grid = readonly Cell[];

export interface Puzzle {
  readonly size: Size;
  /** Cells with a tree, ascending. */
  readonly treeIdxs: readonly number[];
  /** Number of tents per line, in `getLineIdxs` order: the rows, then the columns. */
  readonly lineCounts: readonly number[];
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

export function createEmptyGrid(size: Size): Grid {
  return new Array<Cell>(getCellCount(size)).fill(null);
}

export function isTree(puzzle: Puzzle, cellIdx: number): boolean {
  return puzzle.treeIdxs.includes(cellIdx);
}

/** True when the cell is on the board and has no mark and no tree. */
export function isFreeCell(
  puzzle: Puzzle,
  values: Grid,
  cellIdx: number,
): boolean {
  return values[cellIdx] === null && !isTree(puzzle, cellIdx);
}

interface Geometry {
  readonly lineIdxs: readonly (readonly number[])[];
  /** Per cell: the cells directly above, below, left and right. */
  readonly adjacentIdxs: readonly (readonly number[])[];
  /** Per cell: the adjacent and the diagonal cells. */
  readonly touchingIdxs: readonly (readonly number[])[];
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

/** Cells whose row and column distance to `cellIdx` match `isNeighbor`, ascending. */
function computeNeighborIdxs(
  cellIdx: number,
  size: Size,
  isNeighbor: (rowDistance: number, colDistance: number) => boolean,
): readonly number[] {
  return Array.from(
    { length: getCellCount(size) },
    (_, otherIdx) => otherIdx,
  ).filter((otherIdx) =>
    isNeighbor(
      Math.abs(getRowIdx(otherIdx, size) - getRowIdx(cellIdx, size)),
      Math.abs(getColIdx(otherIdx, size) - getColIdx(cellIdx, size)),
    ),
  );
}

function computeGeometry(size: Size): Geometry {
  const cellIdxs = Array.from(
    { length: getCellCount(size) },
    (_, cellIdx) => cellIdx,
  );
  return {
    lineIdxs: computeLineIdxs(size),
    adjacentIdxs: cellIdxs.map((cellIdx) =>
      computeNeighborIdxs(
        cellIdx,
        size,
        (rowDistance, colDistance) => rowDistance + colDistance === 1,
      ),
    ),
    touchingIdxs: cellIdxs.map((cellIdx) =>
      computeNeighborIdxs(
        cellIdx,
        size,
        (rowDistance, colDistance) => Math.max(rowDistance, colDistance) === 1,
      ),
    ),
  };
}

const GEOMETRIES = new Map<Size, Geometry>(
  SIZES.map((size) => [size, computeGeometry(size)]),
);

function getGeometry(size: Size): Geometry {
  const geometry = GEOMETRIES.get(size);
  if (geometry === undefined) {
    throw new RangeError(`Unsupported size ${String(size)}`);
  }
  return geometry;
}

/**
 * Cell indices of every line: the rows first (top to bottom), then the columns (left to right).
 * Each line lists its cells in order. Line `size + colIdx` is column `colIdx`.
 */
export function getLineIdxs(size: Size): readonly (readonly number[])[] {
  return getGeometry(size).lineIdxs;
}

/** Cells directly above, below, left and right of `cellIdx`, ascending. */
export function getAdjacentIdxs(
  cellIdx: number,
  size: Size,
): readonly number[] {
  return getGeometry(size).adjacentIdxs[cellIdx] ?? [];
}

/** Cells that touch `cellIdx`, also diagonally, ascending. */
export function getTouchingIdxs(
  cellIdx: number,
  size: Size,
): readonly number[] {
  return getGeometry(size).touchingIdxs[cellIdx] ?? [];
}

/** Position on the cells of the board, in cell units. Can be outside 0 to `size`. */
export interface BoardPoint {
  readonly x: number;
  readonly y: number;
}

/** The cell at `point`, or null outside the board. */
export function getCellIdxAtPoint(
  point: BoardPoint,
  size: Size,
): number | null {
  const rowIdx = Math.floor(point.y);
  const colIdx = Math.floor(point.x);
  const isOnBoard =
    rowIdx >= 0 && rowIdx < size && colIdx >= 0 && colIdx < size;
  return isOnBoard ? rowIdx * size + colIdx : null;
}

/**
 * The cells on a straight line between two cells, both ends included (Bresenham).
 * Each cell touches the next one, so a fast drag skips no cells.
 */
export function getCellIdxsOnPath(
  fromIdx: number,
  toIdx: number,
  size: Size,
): readonly number[] {
  const toRowIdx = getRowIdx(toIdx, size);
  const toColIdx = getColIdx(toIdx, size);
  let rowIdx = getRowIdx(fromIdx, size);
  let colIdx = getColIdx(fromIdx, size);
  const rowDistance = Math.abs(toRowIdx - rowIdx);
  const colDistance = Math.abs(toColIdx - colIdx);
  const rowStep = Math.sign(toRowIdx - rowIdx);
  const colStep = Math.sign(toColIdx - colIdx);
  let error = colDistance - rowDistance;

  const cellIdxs = [fromIdx];
  while (rowIdx !== toRowIdx || colIdx !== toColIdx) {
    const doubleError = 2 * error;
    if (doubleError > -rowDistance) {
      error -= rowDistance;
      colIdx += colStep;
    }
    if (doubleError < colDistance) {
      error += colDistance;
      rowIdx += rowStep;
    }
    cellIdxs.push(rowIdx * size + colIdx);
  }
  return cellIdxs;
}
