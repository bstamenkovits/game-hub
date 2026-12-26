import { getLineIdxs, type Grid, type Size } from './board';
import { isBoardSolved } from './checks';
import {
  BLUE,
  EMPTY,
  GREEN,
  toGrid,
  toWorkCells,
  type WorkCells,
} from './solver';

/**
 * Logic solver. Solves a puzzle with human techniques only, without guessing.
 * All techniques are sound. If the solver fills the grid, the puzzle has exactly one solution.
 *
 * Techniques, simplest first:
 * - pair: `XX_` or `_XX` → the empty cell is Y.
 * - sandwich: `X_X` → the empty cell is Y.
 * - count: a line has size / 2 of X → its empty cells are Y.
 * - advancedCount: a line needs exactly one more X. For each empty cell p: if X at p
 *   forces Y into every other empty cell of the line and that makes three Y in a row,
 *   p is Y.
 * - uniqueLines: a line with two empty cells (one X and one Y missing) must not become
 *   equal to a full line of the same direction.
 */

export type Technique =
  'pair' | 'sandwich' | 'count' | 'advancedCount' | 'uniqueLines';

/** Simplest technique first. The solver always tries the simplest allowed technique. */
export const TECHNIQUE_ORDER: readonly Technique[] = [
  'pair',
  'sandwich',
  'count',
  'advancedCount',
  'uniqueLines',
];

type LineTechnique = (
  cells: WorkCells,
  line: readonly number[],
  size: Size,
) => number;

function getValue(cells: WorkCells, cellIdx: number | undefined): number {
  return cellIdx === undefined ? EMPTY : (cells[cellIdx] ?? EMPTY);
}

function getOtherValue(value: number): number {
  return value === BLUE ? GREEN : BLUE;
}

function fillIfEmpty(
  cells: WorkCells,
  cellIdx: number | undefined,
  value: number,
): number {
  if (cellIdx === undefined || cells[cellIdx] !== EMPTY) {
    return 0;
  }
  cells[cellIdx] = value;
  return 1;
}

function countValue(
  cells: WorkCells,
  line: readonly number[],
  value: number,
): number {
  let count = 0;
  for (const cellIdx of line) {
    if (cells[cellIdx] === value) count++;
  }
  return count;
}

function applyPair(cells: WorkCells, line: readonly number[]): number {
  let filledCount = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const value = getValue(cells, line[i]);
    if (value !== EMPTY && getValue(cells, line[i + 1]) === value) {
      filledCount += fillIfEmpty(cells, line[i - 1], getOtherValue(value));
      filledCount += fillIfEmpty(cells, line[i + 2], getOtherValue(value));
    }
  }
  return filledCount;
}

function applySandwich(cells: WorkCells, line: readonly number[]): number {
  let filledCount = 0;
  for (let i = 0; i + 2 < line.length; i++) {
    const value = getValue(cells, line[i]);
    if (value !== EMPTY && getValue(cells, line[i + 2]) === value) {
      filledCount += fillIfEmpty(cells, line[i + 1], getOtherValue(value));
    }
  }
  return filledCount;
}

function applyCount(
  cells: WorkCells,
  line: readonly number[],
  size: Size,
): number {
  let filledCount = 0;
  for (const value of [BLUE, GREEN]) {
    if (countValue(cells, line, value) === size / 2) {
      for (const cellIdx of line) {
        filledCount += fillIfEmpty(cells, cellIdx, getOtherValue(value));
      }
    }
  }
  return filledCount;
}

function hasRunOfThree(lineValues: readonly number[], value: number): boolean {
  for (let i = 0; i + 2 < lineValues.length; i++) {
    if (
      lineValues[i] === value &&
      lineValues[i + 1] === value &&
      lineValues[i + 2] === value
    ) {
      return true;
    }
  }
  return false;
}

function applyAdvancedCount(
  cells: WorkCells,
  line: readonly number[],
  size: Size,
): number {
  const half = size / 2;
  let filledCount = 0;
  for (const value of [BLUE, GREEN]) {
    // Read the line again: the first pass can fill cells.
    const lineValues = line.map((cellIdx) => getValue(cells, cellIdx));
    const emptyPositions = lineValues.flatMap((lineValue, position) =>
      lineValue === EMPTY ? [position] : [],
    );
    if (emptyPositions.length < 2) continue;
    if (countValue(cells, line, value) !== half - 1) continue;
    const otherValue = getOtherValue(value);
    for (const position of emptyPositions) {
      const trialValues = lineValues.map((lineValue, trialPosition) => {
        if (lineValue !== EMPTY) return lineValue;
        return trialPosition === position ? value : otherValue;
      });
      if (hasRunOfThree(trialValues, otherValue)) {
        filledCount += fillIfEmpty(cells, line[position], otherValue);
      }
    }
  }
  return filledCount;
}

function isLineFull(cells: WorkCells, line: readonly number[]): boolean {
  return line.every((cellIdx) => cells[cellIdx] !== EMPTY);
}

function matchesFullLine(
  trialValues: readonly number[],
  cells: WorkCells,
  fullLines: readonly (readonly number[])[],
): boolean {
  return fullLines.some((fullLine) =>
    fullLine.every(
      (cellIdx, position) => cells[cellIdx] === trialValues[position],
    ),
  );
}

function createUniqueLinesTechnique(
  lineIdxs: readonly (readonly number[])[],
  size: Size,
): LineTechnique {
  const rowLines = lineIdxs.slice(0, size);
  const colLines = lineIdxs.slice(size);
  return (cells, line) => {
    const half = size / 2;
    if (
      countValue(cells, line, BLUE) !== half - 1 ||
      countValue(cells, line, GREEN) !== half - 1
    ) {
      return 0;
    }
    const sameDirectionLines = rowLines.includes(line) ? rowLines : colLines;
    const fullLines = sameDirectionLines.filter(
      (otherLine) => otherLine !== line && isLineFull(cells, otherLine),
    );
    const lineValues = line.map((cellIdx) => getValue(cells, cellIdx));
    const firstEmpty = lineValues.indexOf(EMPTY);
    const secondEmpty = lineValues.indexOf(EMPTY, firstEmpty + 1);
    const createTrial = (firstValue: number): number[] =>
      lineValues.map((value, position) => {
        if (position === firstEmpty) return firstValue;
        if (position === secondEmpty) return getOtherValue(firstValue);
        return value;
      });
    const isBlueFirstBlocked = matchesFullLine(
      createTrial(BLUE),
      cells,
      fullLines,
    );
    const isGreenFirstBlocked = matchesFullLine(
      createTrial(GREEN),
      cells,
      fullLines,
    );
    if (isBlueFirstBlocked === isGreenFirstBlocked) {
      return 0;
    }
    const firstValue = isBlueFirstBlocked ? GREEN : BLUE;
    return (
      fillIfEmpty(cells, line[firstEmpty], firstValue) +
      fillIfEmpty(cells, line[secondEmpty], getOtherValue(firstValue))
    );
  };
}

function getLineTechnique(
  technique: Technique,
  lineIdxs: readonly (readonly number[])[],
  size: Size,
): LineTechnique {
  switch (technique) {
    case 'pair':
      return applyPair;
    case 'sandwich':
      return applySandwich;
    case 'count':
      return applyCount;
    case 'advancedCount':
      return applyAdvancedCount;
    case 'uniqueLines':
      return createUniqueLinesTechnique(lineIdxs, size);
  }
}

/** Applies one technique to every line, in place. Returns the number of cells it filled. */
function applyTechnique(
  cells: WorkCells,
  lineTechnique: LineTechnique,
  lineIdxs: readonly (readonly number[])[],
  size: Size,
): number {
  let filledCount = 0;
  for (const line of lineIdxs) {
    filledCount += lineTechnique(cells, line, size);
  }
  return filledCount;
}

/**
 * Solves `grid` with the allowed techniques. Returns the full grid when the techniques fill
 * every cell and the result breaks no rule, else null. Does not change `grid`.
 * The solver always applies the simplest allowed technique that makes progress.
 */
export function solveByLogic(
  grid: Grid,
  size: Size,
  techniques: readonly Technique[],
): Grid | null {
  const lineIdxs = getLineIdxs(size);
  const lineTechniques = TECHNIQUE_ORDER.filter((technique) =>
    techniques.includes(technique),
  ).map((technique) => getLineTechnique(technique, lineIdxs, size));
  const cells = toWorkCells(grid);

  let hasProgress = true;
  while (hasProgress && cells.includes(EMPTY)) {
    hasProgress = lineTechniques.some(
      (lineTechnique) =>
        applyTechnique(cells, lineTechnique, lineIdxs, size) > 0,
    );
  }
  if (cells.includes(EMPTY)) {
    return null;
  }
  const solution = toGrid(cells);
  return isBoardSolved(solution, size) ? solution : null;
}

/** True when the allowed techniques fill the whole grid and the result breaks no rule. */
export function isSolvableByLogic(
  grid: Grid,
  size: Size,
  techniques: readonly Technique[],
): boolean {
  return solveByLogic(grid, size, techniques) !== null;
}

/** Applies one technique to every line once. Returns the new grid. Does not change `grid`. */
export function applyTechniqueOnce(
  grid: Grid,
  size: Size,
  technique: Technique,
): Grid {
  const lineIdxs = getLineIdxs(size);
  const cells = toWorkCells(grid);
  applyTechnique(
    cells,
    getLineTechnique(technique, lineIdxs, size),
    lineIdxs,
    size,
  );
  return toGrid(cells);
}
