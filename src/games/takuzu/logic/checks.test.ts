import { describe, expect, it } from 'vitest';
import type { Cell, Grid } from './board';
import {
  findRuleBreakIdxs,
  isBoardFull,
  isBoardSolved,
  mergeBoard,
} from './checks';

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

const SOLUTION_6 = parseGrid(`
  bbgbgg
  bbggbg
  ggbbgb
  bgbbgg
  gbggbb
  ggbgbb
`);

describe('mergeBoard', () => {
  it('takes givens and fills the rest with player values', () => {
    const givens = parseGrid('b.....' + '.'.repeat(30));
    const values = parseGrid('.g....' + '.'.repeat(30));

    expect(mergeBoard(givens, values).slice(0, 3)).toEqual([
      'blue',
      'green',
      null,
    ]);
  });

  it('throws for a player value on a given cell', () => {
    const givens = parseGrid('b' + '.'.repeat(35));
    const values = parseGrid('g' + '.'.repeat(35));

    expect(() => mergeBoard(givens, values)).toThrow();
  });
});

describe('isBoardFull', () => {
  it('is true for a full board', () => {
    expect(isBoardFull(SOLUTION_6)).toBe(true);
  });

  it('is false when one cell is empty', () => {
    expect(isBoardFull([null, ...SOLUTION_6.slice(1)])).toBe(false);
  });
});

describe('findRuleBreakIdxs', () => {
  it('finds nothing on a valid solution', () => {
    expect(findRuleBreakIdxs(SOLUTION_6, 6)).toEqual([]);
  });

  it('finds nothing on an empty board', () => {
    expect(findRuleBreakIdxs(parseGrid('.'.repeat(36)), 6)).toEqual([]);
  });

  it('marks three in a row in a row (rule 1)', () => {
    const board = parseGrid('.bbb..' + '.'.repeat(30));

    expect(findRuleBreakIdxs(board, 6)).toEqual([1, 2, 3]);
  });

  it('marks three in a row in a column (rule 1)', () => {
    const board = parseGrid(`
      g.....
      g.....
      g.....
      ......
      ......
      ......
    `);

    expect(findRuleBreakIdxs(board, 6)).toEqual([0, 6, 12]);
  });

  it('marks the whole run when it is longer than three (rule 1)', () => {
    const board = parseGrid('bbbb..' + '.'.repeat(30));

    expect(findRuleBreakIdxs(board, 6)).toEqual([0, 1, 2, 3]);
  });

  it('marks bb.bb. for the count rule only, not as a run', () => {
    const board = parseGrid('bb.bb.' + '.'.repeat(30));

    expect(findRuleBreakIdxs(board, 6)).toEqual([0, 1, 3, 4]);
  });

  it('marks the over-represented tile in a partial line (rule 2)', () => {
    const board = parseGrid('g.gg.g' + '.'.repeat(30));

    expect(findRuleBreakIdxs(board, 6)).toEqual([0, 2, 3, 5]);
  });

  it('does not mark a line with exactly half of one tile', () => {
    const board = parseGrid('g.g..g' + '.'.repeat(30));

    expect(findRuleBreakIdxs(board, 6)).toEqual([]);
  });

  it('marks both of two equal full rows (rule 3)', () => {
    const board = parseGrid(`
      bbgbgg
      bbgbgg
      ......
      ......
      ......
      ......
    `);

    expect(findRuleBreakIdxs(board, 6)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11,
    ]);
  });

  it('marks both of two equal full columns (rule 3)', () => {
    const board = parseGrid(`
      bb....
      bb....
      gg....
      bb....
      gg....
      gg....
    `);

    expect(findRuleBreakIdxs(board, 6)).toEqual([
      0, 1, 6, 7, 12, 13, 18, 19, 24, 25, 30, 31,
    ]);
  });

  it('does not compare partial lines (rule 3)', () => {
    const board = parseGrid(`
      bbgbg.
      bbgbg.
      ......
      ......
      ......
      ......
    `);

    expect(findRuleBreakIdxs(board, 6)).toEqual([]);
  });

  it('marks overlapping breaks once', () => {
    // Row 0 has a run of four green, which also breaks the count rule.
    const board = parseGrid('ggggb.' + '.'.repeat(30));

    expect(findRuleBreakIdxs(board, 6)).toEqual([0, 1, 2, 3]);
  });

  it('works on 14x14', () => {
    const cells: Cell[] = new Array<Cell>(196).fill(null);
    cells[195] = 'blue';
    cells[194] = 'blue';
    cells[193] = 'blue';

    expect(findRuleBreakIdxs(cells, 14)).toEqual([193, 194, 195]);
  });
});

describe('isBoardSolved', () => {
  it('is true for a full board with no rule breaks', () => {
    expect(isBoardSolved(SOLUTION_6, 6)).toBe(true);
  });

  it('is false for a partial board', () => {
    expect(isBoardSolved([null, ...SOLUTION_6.slice(1)], 6)).toBe(false);
  });

  it('is false for a full board with a rule break', () => {
    const board = parseGrid(`
      bbgbgg
      bbgbgg
      ggbbgb
      bgbbgg
      gbggbb
      ggbgbb
    `);

    expect(isBoardSolved(board, 6)).toBe(false);
  });
});
