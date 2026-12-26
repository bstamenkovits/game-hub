import { getCellCount, type Cell, type Grid, type Size } from './board';
import { isSolvableByLogic, type Technique } from './logicSolver';
import { getRandomInt, shuffle } from './rng';
import {
  BLUE,
  EMPTY,
  GREEN,
  propagateForcedCells,
  toGrid,
  type WorkCells,
} from './solver';

export type Level = 'easy' | 'medium' | 'hard';

export const LEVELS: readonly Level[] = ['easy', 'medium', 'hard'];

/** Techniques a player needs at most per level. Each puzzle is solvable with these alone. */
export const LEVEL_TECHNIQUES: Readonly<Record<Level, readonly Technique[]>> = {
  easy: ['pair', 'sandwich', 'count'],
  medium: ['pair', 'sandwich', 'count', 'advancedCount'],
  hard: ['pair', 'sandwich', 'count', 'advancedCount', 'uniqueLines'],
};

/** The next-lower level. A Medium or Hard puzzle must not be solvable with its techniques. */
const LOWER_LEVEL: Readonly<Record<Level, Level | null>> = {
  easy: null,
  medium: 'easy',
  hard: 'medium',
};

/** Maximum number of attempts to get a puzzle that needs its level's own technique. */
export const MAX_ATTEMPTS = 20;

export interface GeneratedPuzzle {
  readonly givens: Grid;
  readonly solution: Grid;
  readonly rngState: number;
}

/** Working data while the full solution is filled. Changed in place, local to one call. */
interface FillState {
  rngState: number;
}

/** Fills `cells` by randomized backtracking. Returns the full cells, or null on a dead end. */
function fillCells(
  cells: WorkCells,
  size: Size,
  fillState: FillState,
): WorkCells | null {
  if (!propagateForcedCells(cells, size)) {
    return null;
  }
  const emptyIdx = cells.indexOf(EMPTY);
  if (emptyIdx < 0) {
    return cells;
  }
  const pick = getRandomInt(fillState.rngState, 2);
  fillState.rngState = pick.state;
  const values = pick.value === 0 ? [BLUE, GREEN] : [GREEN, BLUE];
  for (const value of values) {
    const nextCells = cells.slice();
    nextCells[emptyIdx] = value;
    const filledCells = fillCells(nextCells, size, fillState);
    if (filledCells !== null) {
      return filledCells;
    }
  }
  return null;
}

function createSolution(
  size: Size,
  rngState: number,
): { solution: Grid; rngState: number } {
  const fillState: FillState = { rngState };
  const filledCells = fillCells(
    new Int8Array(getCellCount(size)),
    size,
    fillState,
  );
  if (filledCells === null) {
    throw new Error(`No solution found for size ${String(size)}`);
  }
  return { solution: toGrid(filledCells), rngState: fillState.rngState };
}

/** Removes cells in shuffled order while the puzzle stays solvable with `techniques`. */
function removeCells(
  solution: Grid,
  size: Size,
  techniques: readonly Technique[],
  rngState: number,
): { givens: Grid; rngState: number } {
  const cellIdxs = Array.from(
    { length: getCellCount(size) },
    (_, cellIdx) => cellIdx,
  );
  const order = shuffle(rngState, cellIdxs);
  const cells: Cell[] = [...solution];
  for (const cellIdx of order.value) {
    const removedCell = cells[cellIdx] ?? null;
    cells[cellIdx] = null;
    if (!isSolvableByLogic(cells, size, techniques)) {
      cells[cellIdx] = removedCell;
    }
  }
  return { givens: cells, rngState: order.state };
}

function needsLevelTechnique(givens: Grid, size: Size, level: Level): boolean {
  const lowerLevel = LOWER_LEVEL[level];
  return (
    lowerLevel === null ||
    !isSolvableByLogic(givens, size, LEVEL_TECHNIQUES[lowerLevel])
  );
}

/**
 * Generates a puzzle with exactly one solution that is solvable with the level's techniques.
 * Medium and Hard puzzles must need their level's own technique. After `MAX_ATTEMPTS`
 * attempts without one, the last attempt is returned.
 */
export function generatePuzzle(
  size: Size,
  level: Level,
  rngState: number,
): GeneratedPuzzle {
  let currentState = rngState;
  let lastPuzzle: GeneratedPuzzle | null = null;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const filled = createSolution(size, currentState);
    const removed = removeCells(
      filled.solution,
      size,
      LEVEL_TECHNIQUES[level],
      filled.rngState,
    );
    currentState = removed.rngState;
    lastPuzzle = {
      givens: removed.givens,
      solution: filled.solution,
      rngState: currentState,
    };
    if (needsLevelTechnique(removed.givens, size, level)) {
      return lastPuzzle;
    }
  }
  if (lastPuzzle === null) {
    throw new Error('MAX_ATTEMPTS must be at least 1');
  }
  return lastPuzzle;
}
