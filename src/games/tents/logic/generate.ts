import {
  TENT_COUNTS,
  createEmptyGrid,
  getAdjacentIdxs,
  getCellCount,
  getLineIdxs,
  getTouchingIdxs,
  type Cell,
  type Grid,
  type Puzzle,
  type Size,
} from './board';
import { countTents } from './checks';
import { isSolvableByLogic, type Technique } from './logicSolver';
import { getRandomInt, shuffle } from './rng';

export type Level = 'easy' | 'medium' | 'hard';

export const LEVELS: readonly Level[] = ['easy', 'medium', 'hard'];

const EASY_TECHNIQUES: readonly Technique[] = [
  'noTree',
  'aroundTent',
  'lineFull',
  'lineRest',
  'lastCell',
];

const MEDIUM_TECHNIQUES: readonly Technique[] = [
  ...EASY_TECHNIQUES,
  'pairing',
  'corner',
  'segments',
];

/** Techniques a player needs at most per level. Each puzzle is solvable with these alone. */
export const LEVEL_TECHNIQUES: Readonly<Record<Level, readonly Technique[]>> = {
  easy: EASY_TECHNIQUES,
  medium: MEDIUM_TECHNIQUES,
  hard: [...MEDIUM_TECHNIQUES, 'lineCombinations'],
};

/** The next-lower level. A Medium or Hard puzzle must not be solvable with its techniques. */
const LOWER_LEVEL: Readonly<Record<Level, Level | null>> = {
  easy: null,
  medium: 'easy',
  hard: 'medium',
};

/** Maximum number of random boards to try. Far above the number that a puzzle needs. */
export const MAX_ATTEMPTS = 5000;

export interface GeneratedPuzzle {
  readonly puzzle: Puzzle;
  /** The tents of the solution. All other cells are null. */
  readonly tents: Grid;
  readonly rngState: number;
}

/** A random board. `puzzle` is null when the tents did not fit. */
interface LayoutResult {
  readonly puzzle: Puzzle | null;
  readonly tents: Grid;
  readonly rngState: number;
}

/** Places tents that do not touch in a shuffled cell order, each with its own tree. */
function createLayout(size: Size, rngState: number): LayoutResult {
  const order = shuffle(
    rngState,
    Array.from({ length: getCellCount(size) }, (_, cellIdx) => cellIdx),
  );
  let currentState = order.state;
  const tents: Cell[] = [...createEmptyGrid(size)];
  const treeIdxs = new Set<number>();
  for (const cellIdx of order.value) {
    if (treeIdxs.size === TENT_COUNTS[size]) {
      break;
    }
    if (
      treeIdxs.has(cellIdx) ||
      getTouchingIdxs(cellIdx, size).some(
        (touchingIdx) => tents[touchingIdx] === 'tent',
      )
    ) {
      continue;
    }
    // No adjacent cell has a tent here, so each one without a tree can hold the new tree.
    const treeOptionIdxs = getAdjacentIdxs(cellIdx, size).filter(
      (adjacentIdx) => !treeIdxs.has(adjacentIdx),
    );
    if (treeOptionIdxs.length === 0) {
      continue;
    }
    const pick = getRandomInt(currentState, treeOptionIdxs.length);
    currentState = pick.state;
    tents[cellIdx] = 'tent';
    treeIdxs.add(treeOptionIdxs[pick.value] ?? -1);
  }
  const puzzle: Puzzle | null =
    treeIdxs.size === TENT_COUNTS[size]
      ? {
          size,
          treeIdxs: [...treeIdxs].sort((left, right) => left - right),
          lineCounts: getLineIdxs(size).map((line) => countTents(tents, line)),
        }
      : null;
  return { puzzle, tents, rngState: currentState };
}

function hasLevel(puzzle: Puzzle, level: Level): boolean {
  const lowerLevel = LOWER_LEVEL[level];
  return (
    (lowerLevel === null ||
      !isSolvableByLogic(puzzle, LEVEL_TECHNIQUES[lowerLevel])) &&
    isSolvableByLogic(puzzle, LEVEL_TECHNIQUES[level])
  );
}

/**
 * Generates a puzzle with exactly one solution that is solvable with the level's techniques.
 * Medium and Hard puzzles need a technique of their own level. Tries random boards until one
 * has the level. Throws after `MAX_ATTEMPTS` boards.
 */
export function generatePuzzle(
  size: Size,
  level: Level,
  rngState: number,
): GeneratedPuzzle {
  let currentState = rngState;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const {
      puzzle,
      tents,
      rngState: nextState,
    } = createLayout(size, currentState);
    currentState = nextState;
    if (puzzle !== null && hasLevel(puzzle, level)) {
      return { puzzle, tents, rngState: currentState };
    }
  }
  throw new Error(
    `No ${level} puzzle of size ${String(size)} in ${String(MAX_ATTEMPTS)} attempts`,
  );
}
