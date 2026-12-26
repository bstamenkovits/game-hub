import { describe, expect, it } from 'vitest';
import {
  SIZES,
  getColIdx,
  getRowIdx,
  type Cell,
  type Grid,
  type Size,
} from './board';
import { LEVELS, generatePuzzle } from './generate';
import { NO_HINT_TEXT, findDeduction, findWrongTileIdx, getHint } from './hint';
import { TECHNIQUE_ORDER, solveByLogic } from './logicSolver';

/** `b` = blue, `g` = green, `.` = empty. Whitespace is ignored. */
function parseGrid(text: string): Grid {
  return text
    .replace(/\s/g, '')
    .split('')
    .map((char): Cell => {
      if (char === 'b') return 'blue';
      if (char === 'g') return 'green';
      return null;
    });
}

/** Freezes the value deeply, so any mutation throws. */
function freezeDeep<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach((child: unknown) => {
      freezeDeep(child);
    });
    Object.freeze(value);
  }
  return value;
}

const EMPTY_ROWS = '.'.repeat(30);

const SOLUTION_6 = parseGrid(`
  bbgbgg
  bbggbg
  ggbbgb
  bgbbgg
  gbggbb
  ggbgbb
`);

describe('findDeduction', () => {
  it('pair in a row', () => {
    expect(findDeduction(parseGrid('.bb...' + EMPTY_ROWS), 6, 'pair')).toEqual({
      cellIdx: 0,
      tile: 'green',
      reasonIdxs: [1, 2],
      text: 'Two rings are next to each other. A third ring makes three in a row, so this cell is a dot.',
    });
  });

  it('pair in a column', () => {
    const board = parseGrid(`
      g.....
      g.....
      ......
      ......
      ......
      ......
    `);

    expect(findDeduction(board, 6, 'pair')).toEqual({
      cellIdx: 12,
      tile: 'blue',
      reasonIdxs: [0, 6],
      text: 'Two dots are next to each other. A third dot makes three in a row, so this cell is a ring.',
    });
  });

  it('sandwich in a row', () => {
    expect(
      findDeduction(parseGrid('g.g...' + EMPTY_ROWS), 6, 'sandwich'),
    ).toEqual({
      cellIdx: 1,
      tile: 'blue',
      reasonIdxs: [0, 2],
      text: 'This cell is between two dots. A dot makes three in a row, so this cell is a ring.',
    });
  });

  it('sandwich in a column', () => {
    const board = parseGrid(`
      ......
      b.....
      ......
      b.....
      ......
      ......
    `);

    expect(findDeduction(board, 6, 'sandwich')).toEqual({
      cellIdx: 12,
      tile: 'green',
      reasonIdxs: [6, 18],
      text: 'This cell is between two rings. A ring makes three in a row, so this cell is a dot.',
    });
  });

  it('count in a row', () => {
    expect(findDeduction(parseGrid('g.g..g' + EMPTY_ROWS), 6, 'count')).toEqual(
      {
        cellIdx: 1,
        tile: 'blue',
        reasonIdxs: [0, 2, 5],
        text: 'Row 1 already has 3 dots. So this cell is a ring.',
      },
    );
  });

  it('count in a column', () => {
    const board = parseGrid(`
      b.....
      ......
      b.....
      ......
      ......
      b.....
    `);

    expect(findDeduction(board, 6, 'count')).toEqual({
      cellIdx: 6,
      tile: 'green',
      reasonIdxs: [0, 12, 30],
      text: 'Column 1 already has 3 rings. So this cell is a dot.',
    });
  });

  it('advancedCount in a row', () => {
    expect(
      findDeduction(parseGrid('b....b' + EMPTY_ROWS), 6, 'advancedCount'),
    ).toEqual({
      cellIdx: 1,
      tile: 'green',
      reasonIdxs: [2, 3, 4],
      text: 'Row 1 needs one more ring. A ring here makes all other empty cells dots, which gives three dots in a row. So this cell is a dot.',
    });
  });

  it('advancedCount in a column', () => {
    const board = parseGrid(`
      g.....
      ......
      ......
      ......
      ......
      g.....
    `);

    expect(findDeduction(board, 6, 'advancedCount')).toEqual({
      cellIdx: 6,
      tile: 'blue',
      reasonIdxs: [12, 18, 24],
      text: 'Column 1 needs one more dot. A dot here makes all other empty cells rings, which gives three rings in a row. So this cell is a ring.',
    });
  });

  it('uniqueLines in a row', () => {
    const board = parseGrid(`
      bgbbgg
      ......
      ......
      bg.b.g
      ......
      ......
    `);

    expect(findDeduction(board, 6, 'uniqueLines')).toEqual({
      cellIdx: 20,
      tile: 'green',
      reasonIdxs: [0, 1, 2, 3, 4, 5],
      text: 'Row 4 needs one ring and one dot. A ring here makes row 4 equal to row 1. So this cell is a dot.',
    });
  });

  it('uniqueLines in a column', () => {
    const board = parseGrid(`
      b..b..
      g..g..
      b.....
      b..b..
      g.....
      g..g..
    `);

    expect(findDeduction(board, 6, 'uniqueLines')).toEqual({
      cellIdx: 15,
      tile: 'green',
      reasonIdxs: [0, 6, 12, 18, 24, 30],
      text: 'Column 4 needs one ring and one dot. A ring here makes column 4 equal to column 1. So this cell is a dot.',
    });
  });

  it('takes the first line, then the first cell in it', () => {
    // Row 1 has gg at cells 8 and 9: cells 7 and 10 are both rings. Row 2 has gg too.
    const board = parseGrid(`
      ......
      ..gg..
      gg....
      ......
      ......
      ......
    `);

    expect(findDeduction(board, 6, 'pair')).toMatchObject({
      cellIdx: 7,
      reasonIdxs: [8, 9],
    });
  });

  it('returns null when the technique finds nothing', () => {
    expect(findDeduction(parseGrid('.'.repeat(36)), 6, 'pair')).toBeNull();
  });
});

describe('findWrongTileIdx', () => {
  it('finds the first tile that differs from the solution', () => {
    const board = SOLUTION_6.map((cell, cellIdx): Cell => {
      if (cellIdx === 20 || cellIdx === 35) return 'green';
      return cellIdx < 10 ? cell : null;
    });

    expect(findWrongTileIdx(board, SOLUTION_6)).toBe(20);
  });

  it('returns -1 when every tile matches', () => {
    expect(findWrongTileIdx(SOLUTION_6, SOLUTION_6)).toBe(-1);
  });
});

describe('getHint', () => {
  it('returns null on a solved board', () => {
    expect(getHint(SOLUTION_6, SOLUTION_6, 6)).toBeNull();
    expect(getHint(SOLUTION_6, null, 6)).toBeNull();
  });

  it('is unavailable without a solution', () => {
    expect(getHint(parseGrid('.'.repeat(36)), null, 6)).toEqual({
      kind: 'unavailable',
      text: NO_HINT_TEXT,
    });
  });

  it('reports a wrong tile before any deduction', () => {
    // Cells 0 and 1 are a ring pair, so a pair hint exists at cell 2.
    const board = SOLUTION_6.map((cell, cellIdx): Cell => {
      if (cellIdx === 20) return 'green';
      return cellIdx < 2 ? cell : null;
    });

    expect(getHint(board, SOLUTION_6, 6)).toEqual({
      kind: 'wrongTile',
      cellIdx: 20,
      text: 'This dot is wrong.',
    });
  });

  it('names a wrong ring', () => {
    const board = SOLUTION_6.map((_, cellIdx): Cell =>
      cellIdx === 2 ? 'blue' : null,
    );

    expect(getHint(board, SOLUTION_6, 6)).toMatchObject({
      kind: 'wrongTile',
      text: 'This ring is wrong.',
    });
  });

  it('uses the simplest technique, not the first line', () => {
    // Row 1 has a sandwich (cells 2 and 4). Row 6 has a pair (cells 30 and 31).
    const board = SOLUTION_6.map((cell, cellIdx) =>
      [2, 4, 30, 31].includes(cellIdx) ? cell : null,
    );

    expect(getHint(board, SOLUTION_6, 6)).toEqual({
      kind: 'deduction',
      technique: 'pair',
      cellIdx: 32,
      tile: 'blue',
      reasonIdxs: [30, 31],
      text: 'Two dots are next to each other. A third dot makes three in a row, so this cell is a ring.',
    });
  });

  it('falls back to the solution when no technique finds a cell', () => {
    expect(getHint(parseGrid('.'.repeat(36)), SOLUTION_6, 6)).toEqual({
      kind: 'fallback',
      cellIdx: 0,
      tile: 'blue',
      text: 'No simple step found. This cell must be a ring.',
    });
  });

  it('does not change its inputs', () => {
    const board = freezeDeep(
      SOLUTION_6.map((cell, cellIdx) => (cellIdx % 3 === 0 ? null : cell)),
    );
    const solution = freezeDeep([...SOLUTION_6]);

    expect(() => getHint(board, solution, 6)).not.toThrow();
  });

  function isInSameLine(firstIdx: number, secondIdx: number, size: Size) {
    return (
      getRowIdx(firstIdx, size) === getRowIdx(secondIdx, size) ||
      getColIdx(firstIdx, size) === getColIdx(secondIdx, size)
    );
  }

  describe.each(SIZES)('hint by hint on size %i', (size) => {
    it.each(LEVELS)('every hint is correct (%s)', (level) => {
      for (const seed of [1, 2024]) {
        const { givens, solution } = generatePuzzle(size, level, seed);
        expect(solveByLogic(givens, size, TECHNIQUE_ORDER)).toEqual(solution);

        let board: Cell[] = [...givens];
        let hint = getHint(board, solution, size);
        while (hint !== null) {
          if (hint.kind !== 'deduction' && hint.kind !== 'fallback') {
            throw new Error(`Unexpected hint kind ${hint.kind}`);
          }
          const { cellIdx, tile } = hint;
          expect(board[cellIdx]).toBeNull();
          expect(tile).toBe(solution[cellIdx]);
          if (hint.kind === 'deduction') {
            for (const reasonIdx of hint.reasonIdxs) {
              if (hint.technique === 'uniqueLines') {
                expect(board[reasonIdx]).not.toBeNull();
              } else {
                expect(isInSameLine(reasonIdx, cellIdx, size)).toBe(true);
              }
            }
          }
          board = board.map((cell, boardIdx) =>
            boardIdx === cellIdx ? tile : cell,
          );
          hint = getHint(board, solution, size);
        }
        expect(board).toEqual(solution);
      }
    });
  });
});
