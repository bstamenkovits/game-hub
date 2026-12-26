import type { Board, Puzzle } from './board';
import { isBoardSolved } from './checks';
import {
  TECHNIQUE_ORDER,
  applyTechniques,
  findNextStep,
  type LogicStep,
  type Technique,
} from './logicSolver';

/**
 * Hints. A hint shows one logic step: the cells that are stars or cannot hold a star, and why.
 * The caller solves the puzzle with `solveByLogic`. The game state does not hold the solution.
 *
 * Order of checks:
 * 1. The first star (row-major) that is not in the solution.
 * 2. The first mark on a star of the solution.
 * 3. The simplest logic step. The simple × steps next to a star and in a full unit are applied
 *    to an internal copy of the board and never show as a hint.
 * 4. Fallback: the first missing star of the solution.
 */

export type Hint =
  | {
      readonly kind: 'step';
      readonly technique: Technique;
      readonly value: 'star' | 'mark';
      /** The cells to fill, ascending. All are empty on the board. */
      readonly cellIdxs: readonly number[];
      readonly reasonIdxs: readonly number[];
      readonly text: string;
    }
  | {
      readonly kind: 'wrongCell';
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

const SIMPLE_MARK_TECHNIQUES: readonly Technique[] = [
  'starNeighbors',
  'unitFull',
];

type UnitKind = 'row' | 'column' | 'region';

function getUnitKind(unitIdx: number, puzzle: Puzzle): UnitKind {
  if (unitIdx < puzzle.size) return 'row';
  return unitIdx < 2 * puzzle.size ? 'column' : 'region';
}

/** For example "row 3". Regions have no number on the board, so the text points to the highlight. */
function getUnitName(unitIdx: number, puzzle: Puzzle): string {
  const kind = getUnitKind(unitIdx, puzzle);
  return kind === 'region'
    ? 'the highlighted region'
    : `${kind} ${String((unitIdx % puzzle.size) + 1)}`;
}

/** For example "row 3" or "rows 3 to 4". The lines are adjacent. */
function getLinesName(lineUnitIdxs: readonly number[], puzzle: Puzzle): string {
  const firstUnitIdx = lineUnitIdxs[0] ?? 0;
  const lastUnitIdx = lineUnitIdxs.at(-1) ?? firstUnitIdx;
  if (firstUnitIdx === lastUnitIdx) return getUnitName(firstUnitIdx, puzzle);
  const kind = getUnitKind(firstUnitIdx, puzzle);
  const firstNumber = (firstUnitIdx % puzzle.size) + 1;
  const lastNumber = (lastUnitIdx % puzzle.size) + 1;
  return `${kind}s ${String(firstNumber)} to ${String(lastNumber)}`;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function createConclusion(step: LogicStep): string {
  const isSingle = step.cellIdxs.length === 1;
  if (step.value === 'star') {
    return isSingle ? 'So this cell is a star.' : 'So these cells are stars.';
  }
  return isSingle
    ? 'So this cell cannot hold a star.'
    : 'So these cells cannot hold a star.';
}

function countMissingStars(
  unitIdx: number,
  puzzle: Puzzle,
  board: Board,
): number {
  const { size, starCount, regions } = puzzle;
  const kind = getUnitKind(unitIdx, puzzle);
  const placedCount = board.filter((cell, cellIdx) => {
    if (cell !== 'star') return false;
    if (kind === 'row') return Math.floor(cellIdx / size) === unitIdx;
    if (kind === 'column') return cellIdx % size === unitIdx - size;
    return regions[cellIdx] === unitIdx - 2 * size;
  }).length;
  return starCount - placedCount;
}

function createConfinementReason(step: LogicStep, puzzle: Puzzle): string {
  const { reasonUnitIdxs, targetUnitIdxs } = step;
  const isRegionReason =
    getUnitKind(reasonUnitIdxs[0] ?? 0, puzzle) === 'region';
  const lineUnitIdxs = isRegionReason ? targetUnitIdxs : reasonUnitIdxs;
  const linesName = getLinesName(lineUnitIdxs, puzzle);
  if (step.technique === 'confinement') {
    return isRegionReason
      ? `All open cells of the highlighted region are in ${linesName}.`
      : `All open cells of ${linesName} are in one region.`;
  }
  if (isRegionReason) {
    return reasonUnitIdxs.length === 1
      ? `The highlighted region needs all missing stars of ${linesName}.`
      : `The highlighted regions need all missing stars of ${linesName}.`;
  }
  return targetUnitIdxs.length === 1
    ? `${capitalize(linesName)} need all missing stars of one region.`
    : `${capitalize(linesName)} need all missing stars of ${String(targetUnitIdxs.length)} regions.`;
}

function createStepText(step: LogicStep, puzzle: Puzzle, board: Board): string {
  const unitIdx = step.reasonUnitIdxs[0] ?? 0;
  const unitName = getUnitName(unitIdx, puzzle);
  const missingCount = countMissingStars(unitIdx, puzzle, board);
  const starsText =
    missingCount === 1 ? '1 star' : `${String(missingCount)} stars`;
  const conclusion = createConclusion(step);
  switch (step.technique) {
    case 'starNeighbors':
      return `Stars do not touch. ${conclusion}`;
    case 'unitFull':
      return `${capitalize(unitName)} has all its stars. ${conclusion}`;
    case 'lastCells':
      return `${capitalize(unitName)} needs ${starsText} and has ${
        missingCount === 1
          ? '1 open cell'
          : `${String(missingCount)} open cells`
      }. ${conclusion}`;
    case 'unitPlacements':
      return step.value === 'star'
        ? `Every way to place ${starsText} in ${unitName} uses ${
            step.cellIdxs.length === 1 ? 'this cell' : 'these cells'
          }. ${conclusion}`
        : `Every way to place ${starsText} in ${unitName} blocks ${
            step.cellIdxs.length === 1 ? 'this cell' : 'these cells'
          }. ${conclusion}`;
    case 'confinement':
    case 'multiConfinement':
      return `${createConfinementReason(step, puzzle)} ${conclusion}`;
  }
}

function findWrongCellHint(board: Board, solution: Board): Hint | null {
  const wrongStarIdx = board.findIndex(
    (cell, cellIdx) => cell === 'star' && solution[cellIdx] !== 'star',
  );
  if (wrongStarIdx !== -1) {
    return {
      kind: 'wrongCell',
      cellIdx: wrongStarIdx,
      text: 'This star is wrong.',
    };
  }
  const wrongMarkIdx = board.findIndex(
    (cell, cellIdx) => cell === 'mark' && solution[cellIdx] === 'star',
  );
  return wrongMarkIdx === -1
    ? null
    : { kind: 'wrongCell', cellIdx: wrongMarkIdx, text: 'This × is wrong.' };
}

/**
 * Returns the hint for a board, or null when the board is solved. `solution` is the full board
 * from `solveByLogic`, or null when the techniques do not solve the puzzle.
 */
export function getHint(
  puzzle: Puzzle,
  board: Board,
  solution: Board | null,
): Hint | null {
  if (isBoardSolved(puzzle, board)) {
    return null;
  }
  if (solution === null) {
    return { kind: 'unavailable', text: NO_HINT_TEXT };
  }
  const wrongCellHint = findWrongCellHint(board, solution);
  if (wrongCellHint !== null) {
    return wrongCellHint;
  }
  const simplifiedBoard = applyTechniques(
    puzzle,
    board,
    SIMPLE_MARK_TECHNIQUES,
  );
  const step = findNextStep(puzzle, simplifiedBoard, TECHNIQUE_ORDER);
  if (step !== null) {
    return {
      kind: 'step',
      technique: step.technique,
      value: step.value,
      cellIdxs: step.cellIdxs,
      reasonIdxs: step.reasonIdxs,
      text: createStepText(step, puzzle, board),
    };
  }
  const missingStarIdx = solution.findIndex(
    (cell, cellIdx) => cell === 'star' && board[cellIdx] !== 'star',
  );
  return {
    kind: 'fallback',
    cellIdx: missingStarIdx,
    text: 'No simple step found. This cell must be a star.',
  };
}
