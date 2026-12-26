import { getLineIdxs, type Cell, type Grid, type Size } from './board';

/**
 * Backtracking solver with forced-cell propagation.
 * It works on "work cells": an Int8Array where 0 is empty, 1 is blue and 2 is green.
 * It enforces all three rules: no three in a row, at most size / 2 of each tile per line,
 * and no two equal full rows or full columns.
 */

export const EMPTY = 0;
export const BLUE = 1;
export const GREEN = 2;

export type WorkCells = Int8Array;

export function toWorkCells(grid: Grid): WorkCells {
  return Int8Array.from(grid, (cell) => {
    if (cell === 'blue') return BLUE;
    if (cell === 'green') return GREEN;
    return EMPTY;
  });
}

export function toGrid(cells: WorkCells): Grid {
  return Array.from(cells, (value): Cell => {
    if (value === BLUE) return 'blue';
    if (value === GREEN) return 'green';
    return null;
  });
}

function getCellValue(cells: WorkCells, cellIdx: number | undefined): number {
  return cellIdx === undefined ? EMPTY : (cells[cellIdx] ?? EMPTY);
}

/** Sets `cellIdx` to `value` if it is empty. Returns true when the cell changed. */
function setIfEmpty(
  cells: WorkCells,
  cellIdx: number | undefined,
  value: number,
): boolean {
  if (cellIdx === undefined || cells[cellIdx] !== EMPTY) {
    return false;
  }
  cells[cellIdx] = value;
  return true;
}

/**
 * Applies the forced rules (pair, sandwich, count) to one line, in place.
 * Returns -1 on a contradiction, otherwise the number of cells it filled.
 */
function propagateLine(
  cells: WorkCells,
  line: readonly number[],
  half: number,
): number {
  let blueCount = 0;
  let greenCount = 0;
  for (const cellIdx of line) {
    const value = cells[cellIdx];
    if (value === BLUE) blueCount++;
    else if (value === GREEN) greenCount++;
  }
  if (blueCount > half || greenCount > half) {
    return -1;
  }

  let filledCount = 0;
  if (blueCount === half || greenCount === half) {
    const fillValue = blueCount === half ? GREEN : BLUE;
    for (const cellIdx of line) {
      if (setIfEmpty(cells, cellIdx, fillValue)) filledCount++;
    }
  }

  for (let i = 0; i < line.length; i++) {
    const value = getCellValue(cells, line[i]);
    if (value === EMPTY) continue;
    const otherValue = value === BLUE ? GREEN : BLUE;
    const nextValue = getCellValue(cells, line[i + 1]);
    if (nextValue === value) {
      if (getCellValue(cells, line[i + 2]) === value) return -1;
      if (setIfEmpty(cells, line[i - 1], otherValue)) filledCount++;
      if (setIfEmpty(cells, line[i + 2], otherValue)) filledCount++;
    } else if (
      nextValue === EMPTY &&
      getCellValue(cells, line[i + 2]) === value
    ) {
      if (setIfEmpty(cells, line[i + 1], otherValue)) filledCount++;
    }
  }
  return filledCount;
}

function isLineFull(cells: WorkCells, line: readonly number[]): boolean {
  return line.every((cellIdx) => cells[cellIdx] !== EMPTY);
}

function isLineEqual(
  cells: WorkCells,
  firstLine: readonly number[],
  secondLine: readonly number[],
): boolean {
  return firstLine.every(
    (cellIdx, i) => cells[cellIdx] === getCellValue(cells, secondLine[i]),
  );
}

/** True when two full lines among `lines` are equal. */
export function hasDuplicateFullLines(
  cells: WorkCells,
  lines: readonly (readonly number[])[],
): boolean {
  const fullLines = lines.filter((line) => isLineFull(cells, line));
  for (let i = 0; i < fullLines.length; i++) {
    for (let j = i + 1; j < fullLines.length; j++) {
      if (isLineEqual(cells, fullLines[i] ?? [], fullLines[j] ?? [])) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Fills forced cells (pair, sandwich, count) in place until nothing changes.
 * Returns false when the cells break a rule.
 */
export function propagateForcedCells(cells: WorkCells, size: Size): boolean {
  const lineIdxs = getLineIdxs(size);
  const half = size / 2;
  let hasChanged = true;
  while (hasChanged) {
    hasChanged = false;
    for (const line of lineIdxs) {
      const filledCount = propagateLine(cells, line, half);
      if (filledCount < 0) return false;
      if (filledCount > 0) hasChanged = true;
    }
  }
  return (
    !hasDuplicateFullLines(cells, lineIdxs.slice(0, size)) &&
    !hasDuplicateFullLines(cells, lineIdxs.slice(size))
  );
}

function countFromCells(cells: WorkCells, size: Size, limit: number): number {
  if (!propagateForcedCells(cells, size)) {
    return 0;
  }
  const emptyIdx = cells.indexOf(EMPTY);
  if (emptyIdx < 0) {
    return 1;
  }
  let count = 0;
  for (const value of [BLUE, GREEN]) {
    const nextCells = cells.slice();
    nextCells[emptyIdx] = value;
    count += countFromCells(nextCells, size, limit - count);
    if (count >= limit) break;
  }
  return count;
}

/** Counts the solutions of `grid`, stopping at `limit`. Returns 0 for a grid that breaks a rule. */
export function countSolutions(grid: Grid, size: Size, limit: number): number {
  return countFromCells(toWorkCells(grid), size, limit);
}
