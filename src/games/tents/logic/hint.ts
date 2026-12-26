import {
  getAdjacentIdxs,
  getLineIdxs,
  isFreeCell,
  type Grid,
  type Puzzle,
  type Size,
} from './board';
import { countTents, isBoardSolved } from './checks';
import { TECHNIQUE_ORDER, findSimplestStep, type Step } from './logicSolver';

/**
 * Hints. A hint shows one step of the logic solver and marks all cells of the step.
 * The caller solves the puzzle with `solveByLogic`. The game state does not hold the solution.
 *
 * Order of checks:
 * 1. The first mark (row-major) that differs from the solution.
 * 2. The first step of the simplest technique in `TECHNIQUE_ORDER` that finds one.
 * 3. Fallback: the first tent of the solution (row-major) that is not on the board.
 */

export type Hint =
  | { readonly kind: 'step'; readonly step: Step; readonly text: string }
  | {
      readonly kind: 'wrongMark';
      readonly cellIdx: number;
      readonly text: string;
    }
  | {
      readonly kind: 'fallback';
      readonly cellIdx: number;
      readonly text: string;
    }
  | { readonly kind: 'unavailable'; readonly text: string };

/** Shown when the puzzle cannot be solved by logic, so no solution is known. */
export const NO_HINT_TEXT = 'No hint available.';

/** `singular` for a count of 1, else `plural`. */
function getCountText(count: number, singular: string, plural: string): string {
  return count === 1 ? singular : plural;
}

/** "Row N" or "Column N", counted from 1. */
export function getLineName(lineIdx: number, size: Size): string {
  return lineIdx < size
    ? `Row ${String(lineIdx + 1)}`
    : `Column ${String(lineIdx - size + 1)}`;
}

/** "Row N needs K more tents" for the clue of the step. */
function createNeedText(
  puzzle: Puzzle,
  lineIdx: number,
  missingCount: number,
): string {
  const tentText = getCountText(missingCount, 'tent', 'tents');
  return `${getLineName(lineIdx, puzzle.size)} needs ${String(missingCount)} more ${tentText}`;
}

function createPairingText(puzzle: Puzzle, values: Grid, step: Step): string {
  if (step.marks[0]?.mark === 'tent') {
    return 'The other tents next to this tree belong to other trees. This cell is its tent.';
  }
  const freeCount = getAdjacentIdxs(
    step.reasonIdxs[0] ?? -1,
    puzzle.size,
  ).filter((cellIdx) => isFreeCell(puzzle, values, cellIdx)).length;
  const markCount = step.marks.length;
  // A free cell can stay open because it is also next to another tree.
  const cellsText =
    freeCount > markCount
      ? getCountText(markCount, 'marked cell is', 'marked cells are')
      : getCountText(markCount, 'other free cell is', 'other free cells are');
  return `This tree already has its tent. Its ${cellsText} grass.`;
}

/** The text that explains `step` on the board before the step. */
export function createStepText(
  puzzle: Puzzle,
  values: Grid,
  step: Step,
): string {
  const markCount = step.marks.length;
  const lineIdx = step.lineIdx ?? 0;
  const missingCount =
    (puzzle.lineCounts[lineIdx] ?? 0) -
    countTents(values, getLineIdxs(puzzle.size)[lineIdx] ?? []);

  switch (step.technique) {
    case 'noTree':
      return getCountText(
        markCount,
        'This cell is not next to a tree, so it is grass.',
        'These cells are not next to a tree, so they are grass.',
      );
    case 'aroundTent':
      return `Tents cannot touch. ${getCountText(
        markCount,
        'The marked cell next to this tent is grass.',
        'The cells around this tent are grass.',
      )}`;
    case 'lineFull': {
      const tentsText = getCountText(
        puzzle.lineCounts[lineIdx] ?? 0,
        'its tent',
        'all its tents',
      );
      const cellsText = getCountText(markCount, 'cell is', 'cells are');
      return `${getLineName(lineIdx, puzzle.size)} has ${tentsText}. Its other ${cellsText} grass.`;
    }
    case 'lineRest':
      return `${createNeedText(puzzle, lineIdx, missingCount)} and has ${String(markCount)} empty ${getCountText(
        markCount,
        'cell. It is a tent.',
        'cells. They are all tents.',
      )}`;
    case 'lastCell':
      return 'This tree has only one free cell. That cell is a tent.';
    case 'pairing':
      return createPairingText(puzzle, values, step);
    case 'corner':
      return 'The tent of this tree goes in one of its free cells. Each of them touches this cell, so it is grass.';
    case 'segments':
      return `${createNeedText(puzzle, lineIdx, missingCount)}. That is the maximum that fits, so the ${getCountText(
        markCount,
        'marked cell is',
        'marked cells are',
      )} certain.`;
    case 'lineCombinations':
      return `${createNeedText(puzzle, lineIdx, missingCount)}. The ${getCountText(
        markCount,
        'marked cell is',
        'marked cells are',
      )} the same for each way to place ${getCountText(missingCount, 'it', 'them')}.`;
  }
}

/** Index of the first mark (row-major) that differs from the solution, or -1. */
export function findWrongMarkIdx(values: Grid, solution: Grid): number {
  return values.findIndex(
    (value, cellIdx) => value !== null && value !== solution[cellIdx],
  );
}

/**
 * The hint for the board. `solution` comes from `solveByLogic`: it has a mark on each cell
 * without a tree. It is null when the puzzle cannot be solved by logic.
 * Returns null only when the board is solved. Does not change its inputs.
 */
export function getHint(
  puzzle: Puzzle,
  values: Grid,
  solution: Grid | null,
): Hint | null {
  if (isBoardSolved(puzzle, values)) {
    return null;
  }
  if (solution === null) {
    return { kind: 'unavailable', text: NO_HINT_TEXT };
  }

  const wrongMarkIdx = findWrongMarkIdx(values, solution);
  if (wrongMarkIdx >= 0) {
    return {
      kind: 'wrongMark',
      cellIdx: wrongMarkIdx,
      text:
        values[wrongMarkIdx] === 'tent'
          ? 'This tent is wrong.'
          : 'This grass mark is wrong.',
    };
  }

  const step = findSimplestStep(puzzle, values, TECHNIQUE_ORDER);
  if (step !== null) {
    return { kind: 'step', step, text: createStepText(puzzle, values, step) };
  }

  return {
    kind: 'fallback',
    cellIdx: solution.findIndex(
      (value, cellIdx) => value === 'tent' && values[cellIdx] !== 'tent',
    ),
    text: 'No simple step found. This cell must be a tent.',
  };
}
