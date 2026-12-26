import { describe, expect, it } from 'vitest';
import type { Board, Cell, Puzzle } from './board';
import { LEVEL_TECHNIQUES } from './levels';
import {
  TECHNIQUE_ORDER,
  applyTechniques,
  findNextStep,
  solveByLogic,
} from './logicSolver';
import { PUZZLE_FIXTURES, parseBoard, parseRegions } from './puzzleFixtures';

const ROW_PUZZLE: Puzzle = {
  size: 6,
  starCount: 1,
  regions: parseRegions([
    'aaaaaa',
    'bbbbbb',
    'cccccc',
    'dddddd',
    'eeeeee',
    'ffffff',
  ]),
};

const TWO_STAR_PUZZLE: Puzzle = {
  size: 10,
  starCount: 2,
  regions: Array.from({ length: 100 }, (_, i) => Math.floor(i / 10)),
};

const EMPTY_ROW = '......';

describe('starNeighbors', () => {
  it('excludes the open cells that touch a star', () => {
    const board = parseBoard([
      '......',
      '.*....',
      'x.....',
      EMPTY_ROW,
      EMPTY_ROW,
      EMPTY_ROW,
    ]);

    expect(findNextStep(ROW_PUZZLE, board, ['starNeighbors'])).toEqual({
      technique: 'starNeighbors',
      value: 'mark',
      cellIdxs: [0, 1, 2, 6, 8, 13, 14],
      reasonIdxs: [7],
      reasonUnitIdxs: [],
      targetUnitIdxs: [],
    });
  });
});

describe('unitFull', () => {
  it('excludes the other cells of a full row, then of a full column', () => {
    const board = parseBoard([
      '*.....',
      EMPTY_ROW,
      EMPTY_ROW,
      EMPTY_ROW,
      EMPTY_ROW,
      EMPTY_ROW,
    ]);

    expect(findNextStep(ROW_PUZZLE, board, ['unitFull'])).toMatchObject({
      value: 'mark',
      cellIdxs: [1, 2, 3, 4, 5],
      reasonIdxs: [0],
      reasonUnitIdxs: [0],
    });
    const nextBoard = board.map((cell, cellIdx): Cell =>
      cellIdx > 0 && cellIdx < 6 ? 'mark' : cell,
    );
    expect(findNextStep(ROW_PUZZLE, nextBoard, ['unitFull'])).toMatchObject({
      cellIdxs: [6, 12, 18, 24, 30],
      reasonUnitIdxs: [6],
    });
  });

  it('excludes the other cells of a full region', () => {
    const puzzle: Puzzle = {
      ...ROW_PUZZLE,
      regions: parseRegions([
        'aabbbb',
        'aabbbb',
        'cccccc',
        'dddddd',
        'eeeeee',
        'ffffff',
      ]),
    };
    const board = parseBoard([
      '*xxxxx',
      'x.....',
      'x.....',
      'x.....',
      'x.....',
      'x.....',
    ]);

    expect(findNextStep(puzzle, board, ['unitFull'])).toMatchObject({
      cellIdxs: [7],
      reasonIdxs: [0],
      reasonUnitIdxs: [12],
    });
  });
});

describe('lastCells', () => {
  it('places the star in the last open cell of a unit', () => {
    const board = parseBoard([
      EMPTY_ROW,
      'xx.xxx',
      EMPTY_ROW,
      EMPTY_ROW,
      EMPTY_ROW,
      EMPTY_ROW,
    ]);

    expect(findNextStep(ROW_PUZZLE, board, ['lastCells'])).toMatchObject({
      technique: 'lastCells',
      value: 'star',
      cellIdxs: [8],
      reasonIdxs: [6, 7, 9, 10, 11],
      reasonUnitIdxs: [1],
    });
  });

  it('places two stars when two are missing', () => {
    const board = TWO_STAR_PUZZLE.regions.map((_, cellIdx): Cell =>
      cellIdx < 10 && ![2, 7].includes(cellIdx) ? 'mark' : null,
    );

    expect(findNextStep(TWO_STAR_PUZZLE, board, ['lastCells'])).toMatchObject({
      cellIdxs: [2, 7],
      reasonUnitIdxs: [0],
    });
  });
});

describe('unitPlacements', () => {
  it('excludes the cells that touch every open cell of a unit', () => {
    const board = parseBoard([
      EMPTY_ROW,
      'xx..xx',
      EMPTY_ROW,
      EMPTY_ROW,
      EMPTY_ROW,
      EMPTY_ROW,
    ]);

    expect(findNextStep(ROW_PUZZLE, board, ['unitPlacements'])).toMatchObject({
      value: 'mark',
      cellIdxs: [2, 3, 14, 15],
      reasonIdxs: [8, 9],
      reasonUnitIdxs: [1],
    });
  });

  it('places the star that every pair uses', () => {
    // Open cells 2, 3 and 7 with 2 missing stars: 2 and 3 touch, so 7 is a star.
    const board = TWO_STAR_PUZZLE.regions.map((_, cellIdx): Cell =>
      cellIdx < 10 && ![2, 3, 7].includes(cellIdx) ? 'mark' : null,
    );

    expect(
      findNextStep(TWO_STAR_PUZZLE, board, ['unitPlacements']),
    ).toMatchObject({
      value: 'star',
      cellIdxs: [7],
      reasonIdxs: [2, 3],
      reasonUnitIdxs: [0],
    });
  });

  it('excludes the cells that every pair blocks', () => {
    // Open cells 2, 3, 6 and 7: each pair has one of 2 and 3 and one of 6 and 7.
    const board = TWO_STAR_PUZZLE.regions.map((_, cellIdx): Cell =>
      cellIdx < 10 && ![2, 3, 6, 7].includes(cellIdx) ? 'mark' : null,
    );

    expect(
      findNextStep(TWO_STAR_PUZZLE, board, ['unitPlacements']),
    ).toMatchObject({
      value: 'mark',
      cellIdxs: [12, 13, 16, 17],
      reasonIdxs: [2, 3, 6, 7],
    });
  });
});

const CONFINEMENT_PUZZLE: Puzzle = {
  size: 6,
  starCount: 1,
  regions: parseRegions([
    'aaabbb',
    'cccbbb',
    'cccbbb',
    'dddeee',
    'dddeee',
    'ffffff',
  ]),
};

const EMPTY_BOARD: Board = CONFINEMENT_PUZZLE.regions.map(() => null);

describe('confinement', () => {
  it('excludes the rest of a row that holds all cells of a region', () => {
    expect(
      findNextStep(CONFINEMENT_PUZZLE, EMPTY_BOARD, ['confinement']),
    ).toEqual({
      technique: 'confinement',
      value: 'mark',
      cellIdxs: [3, 4, 5],
      reasonIdxs: [0, 1, 2],
      reasonUnitIdxs: [12],
      targetUnitIdxs: [0],
    });
  });

  it('excludes the rest of a region that holds all cells of a row', () => {
    const board = parseBoard([
      'xxx...',
      EMPTY_ROW,
      EMPTY_ROW,
      EMPTY_ROW,
      EMPTY_ROW,
      EMPTY_ROW,
    ]);
    const puzzle: Puzzle = {
      ...CONFINEMENT_PUZZLE,
      regions: parseRegions([
        'aaabbb',
        'aaabbb',
        'cccccc',
        'dddddd',
        'eeeeee',
        'ffffff',
      ]),
    };

    expect(findNextStep(puzzle, board, ['confinement'])).toMatchObject({
      cellIdxs: [9, 10, 11],
      reasonIdxs: [3, 4, 5],
      reasonUnitIdxs: [0],
      targetUnitIdxs: [13],
    });
  });

  it('works for a column', () => {
    const puzzle: Puzzle = {
      ...CONFINEMENT_PUZZLE,
      regions: parseRegions([
        'abbbbb',
        'abbccc',
        'accccc',
        'dddddd',
        'eeeeee',
        'ffffff',
      ]),
    };

    expect(findNextStep(puzzle, EMPTY_BOARD, ['confinement'])).toMatchObject({
      cellIdxs: [18, 24, 30],
      reasonIdxs: [0, 6, 12],
      reasonUnitIdxs: [12],
      targetUnitIdxs: [6],
    });
  });
});

describe('multiConfinement', () => {
  it('excludes the rest of 2 rows that hold all cells of 2 regions', () => {
    const puzzle: Puzzle = {
      ...CONFINEMENT_PUZZLE,
      regions: parseRegions([
        'aabbcc',
        'aabbcc',
        'cccccc',
        'dddddd',
        'eeeeee',
        'ffffff',
      ]),
    };

    expect(
      findNextStep(puzzle, EMPTY_BOARD, ['multiConfinement']),
    ).toMatchObject({
      technique: 'multiConfinement',
      value: 'mark',
      cellIdxs: [4, 5, 10, 11],
      reasonIdxs: [0, 1, 2, 3, 6, 7, 8, 9],
      reasonUnitIdxs: [12, 13],
      targetUnitIdxs: [0, 1],
    });
  });
});

describe('findNextStep', () => {
  it('returns null when no technique finds a step', () => {
    expect(
      findNextStep(ROW_PUZZLE, EMPTY_BOARD, ['starNeighbors', 'lastCells']),
    ).toBeNull();
  });

  it('returns null for a contradiction', () => {
    const board = parseBoard([
      'xxxxxx',
      EMPTY_ROW,
      EMPTY_ROW,
      EMPTY_ROW,
      EMPTY_ROW,
      EMPTY_ROW,
    ]);

    expect(findNextStep(ROW_PUZZLE, board, TECHNIQUE_ORDER)).toBeNull();
  });
});

describe('applyTechniques', () => {
  it('applies steps until none is left and does not change the board', () => {
    const board = Object.freeze(
      EMPTY_BOARD.map((_, cellIdx): Cell => (cellIdx === 0 ? 'star' : null)),
    );
    const result = applyTechniques(ROW_PUZZLE, board, [
      'starNeighbors',
      'unitFull',
    ]);

    expect(result).toEqual(
      parseBoard(['*xxxxx', 'xx....', 'x.....', 'x.....', 'x.....', 'x.....']),
    );
  });
});

describe('solveByLogic', () => {
  it.each(PUZZLE_FIXTURES)(
    'solves $puzzle.size x $puzzle.size, $puzzle.starCount star, $puzzle.level',
    ({ puzzle, solution }) => {
      expect(solveByLogic(puzzle, LEVEL_TECHNIQUES[puzzle.level])).toEqual(
        solution.map((cell) => cell ?? 'mark'),
      );
    },
  );

  it('returns null for a puzzle with several solutions', () => {
    expect(solveByLogic(ROW_PUZZLE, TECHNIQUE_ORDER)).toBeNull();
  });
});
