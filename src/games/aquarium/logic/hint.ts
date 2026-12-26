import {
  createLevelMarks,
  getRowFromBottom,
  type Aquarium,
  type CellMark,
  type CellMarks,
} from './aquariums';
import { getRowIdx, type Puzzle, type Size } from './board';
import { isBoardSolved } from './checks';
import {
  TECHNIQUE_ORDER,
  createPuzzleGeometry,
  findStep,
  getLevelRanges,
  type LevelRange,
  type Step,
} from './logicSolver';

/**
 * Hints. A hint shows the cells of one aquarium and why they must be water or X.
 *
 * Order of checks:
 * 1. The first mark (row-major) that differs from the solution.
 * 2. Settling: water or a cross that already decides empty cells of its aquarium.
 * 3. The simplest technique in `TECHNIQUE_ORDER` that finds a step from the current marks.
 *
 * There is no other case for a puzzle that logic can solve: if the techniques solve the empty
 * board, they also find a step from every board with correct marks.
 */

export type Hint =
  | {
      readonly kind: 'deduction';
      readonly cellMark: CellMark;
      /** The cells that the step changes. */
      readonly targetIdxs: readonly number[];
      /** The line that the text names. null for a settling hint. */
      readonly lineIdx: number | null;
      readonly text: string;
    }
  | {
      readonly kind: 'wrongMark';
      /** The wrong cell. */
      readonly targetIdxs: readonly number[];
      readonly text: string;
    }
  | { readonly kind: 'unavailable'; readonly text: string };

/** Shown when logic cannot solve the puzzle. */
export const NO_HINT_TEXT = 'No hint available.';

/** "row 3" or "column 3". Lines count from 1. */
function getLineName(lineIdx: number, size: Size): string {
  return lineIdx < size
    ? `row ${String(lineIdx + 1)}`
    : `column ${String(lineIdx - size + 1)}`;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function createStepText(step: Step, puzzle: Puzzle): string {
  const lineName = getLineName(step.lineIdx, puzzle.size);
  const lineTitle = capitalize(lineName);
  const clue = String(puzzle.clues[step.lineIdx] ?? 0);
  const isWater = step.cellMark === 'water';
  const conclusion = `So these cells are ${isWater ? 'water' : 'X'}.`;
  switch (step.technique) {
    case 'finishLine':
      return isWater
        ? `${lineTitle} needs all its open cells to reach ${clue}. ${conclusion}`
        : `${lineTitle} already has its ${clue} water cells. ${conclusion}`;
    case 'lineLimit':
      return isWater
        ? `Without water here, ${lineName} cannot reach ${clue}. ${conclusion}`
        : `Water here gives ${lineName} more than ${clue} water cells. ${conclusion}`;
    case 'combinations':
      return `${lineTitle} can reach exactly ${clue} only ${isWater ? 'with' : 'without'} water here. ${conclusion}`;
    case 'whatIf':
      return `${isWater ? 'X' : 'Water'} here makes ${lineName} impossible after a few steps. ${conclusion}`;
  }
}

/** Cells of the aquarium rows from `startRow` up to, not including, `endRow`. 0 is the bottom row. */
function getCellIdxsInRows(
  aquarium: Aquarium,
  size: Size,
  startRow: number,
  endRow: number,
): readonly number[] {
  return aquarium.cellIdxs.filter((cellIdx) => {
    const row = getRowFromBottom(aquarium, getRowIdx(cellIdx, size));
    return row >= startRow && row < endRow;
  });
}

function findWrongMarkHint(
  puzzle: Puzzle,
  cellMarks: CellMarks,
  solution: readonly number[],
): Hint | null {
  const solutionMarks = createLevelMarks(puzzle, solution);
  const wrongIdx = cellMarks.findIndex(
    (cellMark, cellIdx) =>
      cellMark !== null && cellMark !== solutionMarks[cellIdx],
  );
  if (wrongIdx < 0) return null;
  return {
    kind: 'wrongMark',
    targetIdxs: [wrongIdx],
    text: `This ${cellMarks[wrongIdx] === 'water' ? 'water' : 'X'} is wrong.`,
  };
}

/** Finds empty cells below or beside water, then above or beside a cross, in one aquarium. */
function findSettlingHint(
  aquariums: readonly Aquarium[],
  ranges: readonly LevelRange[],
  cellMarks: CellMarks,
  size: Size,
): Hint | null {
  for (const [aquariumIdx, aquarium] of aquariums.entries()) {
    const range = ranges[aquariumIdx];
    if (range === undefined) continue;
    for (const [cellMark, startRow, endRow] of [
      ['water', 0, range.minLevel],
      ['dry', range.maxLevel, aquarium.height],
    ] as const) {
      const targetIdxs = getCellIdxsInRows(
        aquarium,
        size,
        startRow,
        endRow,
      ).filter((cellIdx) => cellMarks[cellIdx] === null);
      if (targetIdxs.length > 0) {
        return {
          kind: 'deduction',
          cellMark,
          targetIdxs,
          lineIdx: null,
          text: `Water settles in an aquarium. So these cells are ${cellMark === 'water' ? 'water' : 'X'}.`,
        };
      }
    }
  }
  return null;
}

/**
 * The hint for the current marks. `solution` holds the water levels, and is null when logic cannot solve the puzzle.
 * Returns null only when the board is solved.
 */
export function getHint(
  puzzle: Puzzle,
  cellMarks: CellMarks,
  solution: readonly number[] | null,
): Hint | null {
  if (isBoardSolved(puzzle, cellMarks)) {
    return null;
  }
  if (solution === null) {
    return { kind: 'unavailable', text: NO_HINT_TEXT };
  }
  const wrongMarkHint = findWrongMarkHint(puzzle, cellMarks, solution);
  if (wrongMarkHint !== null) {
    return wrongMarkHint;
  }

  const geometry = createPuzzleGeometry(puzzle);
  const { aquariums } = geometry;
  const ranges = getLevelRanges(geometry, cellMarks);
  const settlingHint = findSettlingHint(
    aquariums,
    ranges,
    cellMarks,
    puzzle.size,
  );
  if (settlingHint !== null) {
    return settlingHint;
  }

  for (const technique of TECHNIQUE_ORDER) {
    const step = findStep(geometry, ranges, technique);
    if (step === null) continue;
    const aquarium = aquariums[step.aquariumIdx];
    const range = ranges[step.aquariumIdx];
    if (aquarium === undefined || range === undefined) continue;
    const [startRow, endRow] =
      step.cellMark === 'water'
        ? [range.minLevel, step.level]
        : [step.level, range.maxLevel];
    return {
      kind: 'deduction',
      cellMark: step.cellMark,
      targetIdxs: getCellIdxsInRows(aquarium, puzzle.size, startRow, endRow),
      lineIdx: step.lineIdx,
      text: createStepText(step, puzzle),
    };
  }
  return { kind: 'unavailable', text: NO_HINT_TEXT };
}
