/**
 * Board model. A grid is 81 cells in row-major order.
 * Rows, columns and boxes are numbered 0-8. Boxes are numbered row-major.
 */

export type Digit = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

/** 0 is an empty cell. */
export type Cell = 0 | Digit;

/** 81 cells, row-major. */
export type Grid = readonly Cell[];

const SIZE = 9;
const BOX = 3;
const CELL_COUNT = SIZE * SIZE;

export function getRowIdx(cellIdx: number): number {
  return Math.floor(cellIdx / SIZE);
}

export function getColIdx(cellIdx: number): number {
  return cellIdx % SIZE;
}

export function getBoxIdx(cellIdx: number): number {
  return (
    Math.floor(getRowIdx(cellIdx) / BOX) * BOX +
    Math.floor(getColIdx(cellIdx) / BOX)
  );
}

function computePeerIdxs(cellIdx: number): readonly number[] {
  const peerIdxs: number[] = [];
  for (let otherIdx = 0; otherIdx < CELL_COUNT; otherIdx++) {
    if (
      otherIdx !== cellIdx &&
      (getRowIdx(otherIdx) === getRowIdx(cellIdx) ||
        getColIdx(otherIdx) === getColIdx(cellIdx) ||
        getBoxIdx(otherIdx) === getBoxIdx(cellIdx))
    ) {
      peerIdxs.push(otherIdx);
    }
  }
  return peerIdxs;
}

const PEER_IDXS: readonly (readonly number[])[] = Array.from(
  { length: CELL_COUNT },
  (_, cellIdx) => computePeerIdxs(cellIdx),
);

/** Indices of the 20 cells that share a row, column or box with `cellIdx`, ascending. */
export function getPeerIdxs(cellIdx: number): readonly number[] {
  const peerIdxs = PEER_IDXS[cellIdx];
  if (peerIdxs === undefined) {
    throw new RangeError(`cellIdx must be 0-80, got ${String(cellIdx)}`);
  }
  return peerIdxs;
}
