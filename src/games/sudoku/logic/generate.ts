import type { Cell, Digit, Grid } from './board';
import { getBoxIdx, getColIdx, getRowIdx } from './board';
import { shuffle } from './rng';
import { isSolvableByLogic, type Technique } from './logicSolver';

export type Level = 'easy' | 'medium' | 'hard';

/** Target number of givens per level. */
export const LEVEL_GIVENS: Readonly<Record<Level, number>> = {
  easy: 40,
  medium: 32,
  hard: 26,
};

/** Techniques a player needs at most per level. Each puzzle is solvable with these alone. */
export const LEVEL_TECHNIQUES: Readonly<Record<Level, readonly Technique[]>> = {
  easy: ['nakedSingle', 'hiddenSingle'],
  medium: [
    'nakedSingle',
    'hiddenSingle',
    'lockedCandidates',
    'nakedPair',
    'hiddenPair',
  ],
  hard: [
    'nakedSingle',
    'hiddenSingle',
    'lockedCandidates',
    'nakedPair',
    'hiddenPair',
    'nakedTriple',
    'hiddenTriple',
    'xWing',
  ],
};

/** Maximum number of attempts to reach the exact target count. */
const MAX_ATTEMPTS = 20;

const CELL_COUNT = 81;
const DIGITS: readonly Digit[] = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const ALL_CELL_IDXS: readonly number[] = Array.from(
  { length: CELL_COUNT },
  (_, cellIdx) => cellIdx,
);

export interface GeneratedPuzzle {
  readonly givens: Grid;
  readonly solution: Grid;
  readonly rngState: number;
}

/** Working data while the full solution is filled. Changed in place, local to one call. */
interface FillState {
  readonly cells: Cell[];
  rngState: number;
}

function canPlaceDigit(
  cells: readonly Cell[],
  cellIdx: number,
  digit: Digit,
): boolean {
  const rowIdx = getRowIdx(cellIdx);
  const colIdx = getColIdx(cellIdx);
  const boxIdx = getBoxIdx(cellIdx);
  for (let otherIdx = 0; otherIdx < CELL_COUNT; otherIdx++) {
    if (
      cells[otherIdx] === digit &&
      (getRowIdx(otherIdx) === rowIdx ||
        getColIdx(otherIdx) === colIdx ||
        getBoxIdx(otherIdx) === boxIdx)
    ) {
      return false;
    }
  }
  return true;
}

/** Fills cells from `cellIdx` to the end by randomized backtracking. Returns true on success. */
function fillFromCell(state: FillState, cellIdx: number): boolean {
  if (cellIdx === CELL_COUNT) {
    return true;
  }
  const shuffled = shuffle(state.rngState, DIGITS);
  state.rngState = shuffled.state;
  for (const digit of shuffled.value) {
    if (!canPlaceDigit(state.cells, cellIdx, digit)) {
      continue;
    }
    state.cells[cellIdx] = digit;
    if (fillFromCell(state, cellIdx + 1)) {
      return true;
    }
    state.cells[cellIdx] = 0;
  }
  return false;
}

/** Creates a random valid full grid. */
function createSolution(rngState: number): {
  solution: Grid;
  rngState: number;
} {
  const state: FillState = {
    cells: new Array<Cell>(CELL_COUNT).fill(0),
    rngState,
  };
  fillFromCell(state, 0);
  return { solution: state.cells, rngState: state.rngState };
}

function countGivens(grid: Grid): number {
  return grid.filter((cell) => cell !== 0).length;
}

/**
 * Removes cells from `solution` in a random order. Keeps a removal only when `techniques`
 * alone still solve the puzzle. This also means the puzzle has exactly one solution.
 * Stops at `targetGivens`.
 */
function removeCells(
  solution: Grid,
  targetGivens: number,
  techniques: readonly Technique[],
  rngState: number,
): { givens: Grid; rngState: number } {
  const order = shuffle(rngState, ALL_CELL_IDXS);
  const givens: Cell[] = [...solution];
  let givenCount = CELL_COUNT;
  for (const cellIdx of order.value) {
    if (givenCount <= targetGivens) {
      break;
    }
    const removed = givens[cellIdx] ?? 0;
    givens[cellIdx] = 0;
    if (isSolvableByLogic(givens, techniques)) {
      givenCount--;
    } else {
      givens[cellIdx] = removed;
    }
  }
  return { givens, rngState: order.state };
}

/**
 * Generates a puzzle with exactly one solution and `LEVEL_GIVENS[level]` givens.
 * The techniques in `LEVEL_TECHNIQUES[level]` alone solve the puzzle, without guessing.
 * Tries up to 20 times. If no attempt reaches the target, returns the attempt with
 * the fewest givens.
 */
export function generatePuzzle(
  level: Level,
  rngState: number,
): GeneratedPuzzle {
  const targetGivens = LEVEL_GIVENS[level];
  let currentRngState = rngState;
  let bestPuzzle: GeneratedPuzzle | null = null;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const filled = createSolution(currentRngState);
    const emptied = removeCells(
      filled.solution,
      targetGivens,
      LEVEL_TECHNIQUES[level],
      filled.rngState,
    );
    currentRngState = emptied.rngState;
    const puzzle: GeneratedPuzzle = {
      givens: emptied.givens,
      solution: filled.solution,
      rngState: currentRngState,
    };
    if (
      bestPuzzle === null ||
      countGivens(puzzle.givens) < countGivens(bestPuzzle.givens)
    ) {
      bestPuzzle = puzzle;
    }
    if (countGivens(puzzle.givens) === targetGivens) {
      return puzzle;
    }
  }

  if (bestPuzzle === null) {
    throw new Error('MAX_ATTEMPTS must be above 0');
  }
  // Return the RNG state after the last attempt, not after the best one.
  return { ...bestPuzzle, rngState: currentRngState };
}
