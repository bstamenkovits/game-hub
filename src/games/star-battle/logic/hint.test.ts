import { describe, expect, it } from 'vitest';
import { createEmptyBoard, type Board, type Puzzle } from './board';
import { isBoardSolved } from './checks';
import { NO_HINT_TEXT, getHint, type Hint } from './hint';
import { TECHNIQUE_ORDER, solveByLogic } from './logicSolver';
import {
  PUZZLE_FIXTURES,
  getFixture,
  parseBoard,
  parseRegions,
} from './puzzleFixtures';

const { puzzle: EASY_PUZZLE, solution: EASY_SOLUTION } = getFixture(
  6,
  1,
  'easy',
);

const ROW_REGIONS = [
  'aaaaaa',
  'bbbbbb',
  'cccccc',
  'dddddd',
  'eeeeee',
  'ffffff',
];

/** A solution for the technique tests. It has a star in no cell that a test marks. */
function createSolution(starIdxs: readonly number[]): Board {
  return Array.from({ length: 36 }, (_, cellIdx) =>
    starIdxs.includes(cellIdx) ? 'star' : 'mark',
  );
}

function createPuzzle(regionRows: readonly string[]): Puzzle {
  return { size: 6, starCount: 1, regions: parseRegions(regionRows) };
}

const EMPTY_ROW = '......';

describe('getHint', () => {
  it('returns null for a solved board', () => {
    expect(getHint(EASY_PUZZLE, EASY_SOLUTION, EASY_SOLUTION)).toBeNull();
  });

  it('is unavailable without a solution', () => {
    expect(getHint(EASY_PUZZLE, createEmptyBoard(6), null)).toEqual({
      kind: 'unavailable',
      text: NO_HINT_TEXT,
    });
  });

  it('reports a wrong star before a wrong mark', () => {
    const board = parseBoard([
      '....x.',
      '.*....',
      EMPTY_ROW,
      EMPTY_ROW,
      EMPTY_ROW,
      EMPTY_ROW,
    ]);

    expect(getHint(EASY_PUZZLE, board, EASY_SOLUTION)).toEqual({
      kind: 'wrongCell',
      cellIdx: 7,
      text: 'This star is wrong.',
    });
  });

  it('reports a wrong mark', () => {
    const board = parseBoard([
      'x...x.',
      EMPTY_ROW,
      EMPTY_ROW,
      EMPTY_ROW,
      EMPTY_ROW,
      EMPTY_ROW,
    ]);

    expect(getHint(EASY_PUZZLE, board, EASY_SOLUTION)).toEqual({
      kind: 'wrongCell',
      cellIdx: 4,
      text: 'This × is wrong.',
    });
  });

  it('explains the last open cell of a row', () => {
    const board = parseBoard([
      EMPTY_ROW,
      'xx.xxx',
      EMPTY_ROW,
      EMPTY_ROW,
      EMPTY_ROW,
      EMPTY_ROW,
    ]);

    expect(
      getHint(createPuzzle(ROW_REGIONS), board, createSolution([8])),
    ).toEqual({
      kind: 'step',
      technique: 'lastCells',
      value: 'star',
      cellIdxs: [8],
      reasonIdxs: [6, 7, 9, 10, 11],
      text: 'Row 2 needs 1 star and has 1 open cell. So this cell is a star.',
    });
  });

  it('explains cells that every star position blocks', () => {
    const board = parseBoard([
      EMPTY_ROW,
      'xx..xx',
      EMPTY_ROW,
      EMPTY_ROW,
      EMPTY_ROW,
      EMPTY_ROW,
    ]);

    expect(
      getHint(createPuzzle(ROW_REGIONS), board, createSolution([8])),
    ).toMatchObject({
      technique: 'unitPlacements',
      value: 'mark',
      cellIdxs: [2, 3, 14, 15],
      text: 'Every way to place 1 star in row 2 blocks these cells. So these cells cannot hold a star.',
    });
  });

  it('explains a region in one row', () => {
    const puzzle = createPuzzle([
      'aaaaff',
      'bbffff',
      'bbbbff',
      'cccccc',
      'dddddd',
      'eeeeee',
    ]);

    expect(
      getHint(puzzle, createEmptyBoard(6), createSolution([0])),
    ).toMatchObject({
      technique: 'confinement',
      cellIdxs: [4, 5],
      reasonIdxs: [0, 1, 2, 3],
      text: 'All open cells of the highlighted region are in row 1. So these cells cannot hold a star.',
    });
  });

  it('never shows the simple × steps around a star', () => {
    const board = EASY_SOLUTION.map((cell, cellIdx) =>
      cellIdx === 4 ? cell : null,
    );
    const hint = getHint(EASY_PUZZLE, board, EASY_SOLUTION);

    expect(hint?.kind).toBe('step');
    if (hint?.kind === 'step') {
      expect(['starNeighbors', 'unitFull']).not.toContain(hint.technique);
      // Cells 3, 5, 9, 10 and 11 touch the star.
      expect(
        hint.cellIdxs.filter((cellIdx) => [3, 5, 9, 10, 11].includes(cellIdx)),
      ).toEqual([]);
    }
  });

  it('falls back to a star of the solution when no technique finds a step', () => {
    const solution = createSolution([0, 8, 16, 18, 26, 34]);

    expect(
      getHint(createPuzzle(ROW_REGIONS), createEmptyBoard(6), solution),
    ).toEqual({
      kind: 'fallback',
      cellIdx: 0,
      text: 'No simple step found. This cell must be a star.',
    });
  });
});

function fillHint(board: Board, hint: Hint): Board {
  if (hint.kind !== 'step') {
    throw new Error(`Unexpected hint: ${hint.text}`);
  }
  return board.map((cell, cellIdx) => {
    if (!hint.cellIdxs.includes(cellIdx)) return cell;
    if (cell !== null) throw new Error('A hint must fill empty cells');
    return hint.value;
  });
}

describe('multiConfinement hint', () => {
  it('explains a group of lines and regions', () => {
    const { puzzle } = getFixture(6, 1, 'hard');
    const solution = solveByLogic(puzzle, TECHNIQUE_ORDER);
    let board = createEmptyBoard(6);
    let hint = getHint(puzzle, board, solution);
    while (hint?.kind === 'step' && hint.technique !== 'multiConfinement') {
      board = fillHint(board, hint);
      hint = getHint(puzzle, board, solution);
    }

    expect(hint?.kind).toBe('step');
    expect(hint?.text).toMatch(
      /^(The highlighted regions? needs? all missing stars of (rows|columns) \d to \d|(Rows|Columns) \d to \d need all missing stars of (one region|\d regions))\. So (this cell|these cells) cannot hold a star\.$/,
    );
  });
});

describe('play by hints', () => {
  it.each(PUZZLE_FIXTURES)(
    'solves $puzzle.size x $puzzle.size, $puzzle.starCount star, $puzzle.level',
    ({ puzzle }) => {
      const solution = solveByLogic(puzzle, TECHNIQUE_ORDER);
      let board = createEmptyBoard(puzzle.size);
      for (
        let hint = getHint(puzzle, board, solution);
        hint !== null;
        hint = getHint(puzzle, board, solution)
      ) {
        board = fillHint(board, hint);
      }

      expect(isBoardSolved(puzzle, board)).toBe(true);
    },
  );
});
