import { getBoxIdx, getColIdx, getRowIdx, type Cell, type Grid } from './board';

/**
 * Backtracking solver. Used digits per row, column and box are bitmasks:
 * bit `d` is set when digit `d` (1-9) is in that unit.
 */

const CELL_COUNT = 81;
const UNIT_COUNT = 9;
/** Bits 1-9 set: all digits. */
const ALL_DIGITS_MASK = 0x3fe;

/**
 * Working data for one `countSolutions` call. The search changes it in place.
 * It never leaves `countSolutions`, so `countSolutions` stays pure.
 */
interface SolverState {
  readonly cells: Cell[];
  readonly rowMasks: number[];
  readonly colMasks: number[];
  readonly boxMasks: number[];
  readonly emptyCellIdxs: readonly number[];
}

interface CellChoice {
  readonly cellIdx: number;
  readonly candidateMask: number;
}

function getDigitBit(digit: number): number {
  return 1 << digit;
}

function countBits(mask: number): number {
  let count = 0;
  let remaining = mask;
  while (remaining !== 0) {
    remaining &= remaining - 1;
    count++;
  }
  return count;
}

function isCell(value: unknown): value is Cell {
  return (
    Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 9
  );
}

function getUsedMask(state: SolverState, cellIdx: number): number {
  return (
    (state.rowMasks[getRowIdx(cellIdx)] ?? 0) |
    (state.colMasks[getColIdx(cellIdx)] ?? 0) |
    (state.boxMasks[getBoxIdx(cellIdx)] ?? 0)
  );
}

/** Flips `bit` in the masks of the cell's row, column and box, and writes `digit` to the cell. */
function writeDigit(
  state: SolverState,
  cellIdx: number,
  digit: Cell,
  bit: number,
): void {
  const rowIdx = getRowIdx(cellIdx);
  const colIdx = getColIdx(cellIdx);
  const boxIdx = getBoxIdx(cellIdx);
  state.cells[cellIdx] = digit;
  state.rowMasks[rowIdx] = (state.rowMasks[rowIdx] ?? 0) ^ bit;
  state.colMasks[colIdx] = (state.colMasks[colIdx] ?? 0) ^ bit;
  state.boxMasks[boxIdx] = (state.boxMasks[boxIdx] ?? 0) ^ bit;
}

/** Builds the working data. Returns null when a digit repeats in a row, column or box. */
function createSolverState(grid: Grid): SolverState | null {
  const state: SolverState = {
    cells: new Array<Cell>(CELL_COUNT).fill(0),
    rowMasks: new Array<number>(UNIT_COUNT).fill(0),
    colMasks: new Array<number>(UNIT_COUNT).fill(0),
    boxMasks: new Array<number>(UNIT_COUNT).fill(0),
    emptyCellIdxs: grid.flatMap((cell, cellIdx) =>
      cell === 0 ? [cellIdx] : [],
    ),
  };
  for (let cellIdx = 0; cellIdx < CELL_COUNT; cellIdx++) {
    const digit = grid[cellIdx] ?? 0;
    if (digit === 0) {
      continue;
    }
    const bit = getDigitBit(digit);
    if ((getUsedMask(state, cellIdx) & bit) !== 0) {
      return null;
    }
    writeDigit(state, cellIdx, digit, bit);
  }
  return state;
}

/** Picks the empty cell with the fewest candidates (MRV). Returns null when no cell is empty. */
function findBestEmptyCell(state: SolverState): CellChoice | null {
  let bestChoice: CellChoice | null = null;
  let bestCount = Number.POSITIVE_INFINITY;
  for (const cellIdx of state.emptyCellIdxs) {
    if (state.cells[cellIdx] !== 0) {
      continue;
    }
    const candidateMask = ~getUsedMask(state, cellIdx) & ALL_DIGITS_MASK;
    const candidateCount = countBits(candidateMask);
    if (candidateCount < bestCount) {
      bestChoice = { cellIdx, candidateMask };
      bestCount = candidateCount;
      if (candidateCount <= 1) {
        break;
      }
    }
  }
  return bestChoice;
}

/** Counts solutions from the current state, and stops after `remaining` solutions. */
function searchSolutions(state: SolverState, remaining: number): number {
  const choice = findBestEmptyCell(state);
  if (choice === null) {
    return 1;
  }
  let found = 0;
  for (let digit = 1; digit <= 9; digit++) {
    const bit = getDigitBit(digit);
    if ((choice.candidateMask & bit) === 0) {
      continue;
    }
    writeDigit(state, choice.cellIdx, digit as Cell, bit);
    found += searchSolutions(state, remaining - found);
    writeDigit(state, choice.cellIdx, 0, bit);
    if (found >= remaining) {
      return found;
    }
  }
  return found;
}

/**
 * Counts the solutions of `grid`, and stops at `limit`.
 * Returns 0 for an invalid grid (wrong length, a value outside 0-9, or a repeated digit
 * in a row, column or box). Does not mutate `grid`.
 */
export function countSolutions(grid: Grid, limit: number): number {
  if (!Number.isInteger(limit) || limit <= 0) {
    throw new RangeError(
      `limit must be a positive integer, got ${String(limit)}`,
    );
  }
  if (grid.length !== CELL_COUNT || !grid.every(isCell)) {
    return 0;
  }
  const state = createSolverState(grid);
  if (state === null) {
    return 0;
  }
  return searchSolutions(state, limit);
}
