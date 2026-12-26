import { getColIdx, getRowIdx, type Size } from './board';

/** Geometry of a drag over the board. */

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface BoardRect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** The cell at a point, or null when the point is outside the board. */
export function getCellIdxFromPoint(
  point: Point,
  rect: BoardRect,
  size: Size,
): number | null {
  const colIdx = Math.floor(((point.x - rect.left) / rect.width) * size);
  const rowIdx = Math.floor(((point.y - rect.top) / rect.height) * size);
  const isInside = colIdx >= 0 && colIdx < size && rowIdx >= 0 && rowIdx < size;
  return isInside ? rowIdx * size + colIdx : null;
}

/**
 * The cells on a straight line between two cells: without the first cell, with the last one.
 * Fills the cells that a fast move skips.
 */
export function getCellIdxsBetween(
  fromIdx: number,
  toIdx: number,
  size: Size,
): readonly number[] {
  const fromRowIdx = getRowIdx(fromIdx, size);
  const fromColIdx = getColIdx(fromIdx, size);
  const rowDistance = getRowIdx(toIdx, size) - fromRowIdx;
  const colDistance = getColIdx(toIdx, size) - fromColIdx;
  const stepCount = Math.max(Math.abs(rowDistance), Math.abs(colDistance));
  return Array.from({ length: stepCount }, (_, i) => {
    const progress = (i + 1) / stepCount;
    const rowIdx = fromRowIdx + Math.round(rowDistance * progress);
    const colIdx = fromColIdx + Math.round(colDistance * progress);
    return rowIdx * size + colIdx;
  });
}
