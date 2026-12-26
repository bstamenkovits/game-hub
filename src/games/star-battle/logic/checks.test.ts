import { describe, expect, it } from 'vitest';
import type { Board, Cell, Puzzle } from './board';
import { findRuleBreakIdxs, isBoardSolved } from './checks';

/** One letter per cell: `a` is region 0. */
const PUZZLE: Puzzle = {
  size: 6,
  starCount: 1,
  regions: Array.from(
    'ccddefcccddfcddddfcbbbdfcbbbffbbafff',
    (char) => char.charCodeAt(0) - 97,
  ),
};

/** `*` = star, `x` = mark, `.` = empty. */
function parseBoard(rows: readonly string[]): Board {
  return Array.from(rows.join(''), (char): Cell => {
    if (char === '*') return 'star';
    return char === 'x' ? 'mark' : null;
  });
}

const SOLUTION = parseBoard([
  '....*.',
  '*.....',
  '...*..',
  '.*....',
  '.....*',
  '..*...',
]);

function createBoard(starIdxs: readonly number[]): Board {
  return SOLUTION.map((_, cellIdx) =>
    starIdxs.includes(cellIdx) ? 'star' : null,
  );
}

describe('findRuleBreakIdxs', () => {
  it('finds nothing on an empty board, the solution, or marks', () => {
    expect(findRuleBreakIdxs(PUZZLE, createBoard([]))).toEqual([]);
    expect(findRuleBreakIdxs(PUZZLE, SOLUTION)).toEqual([]);
    expect(
      findRuleBreakIdxs(
        PUZZLE,
        SOLUTION.map(() => 'mark'),
      ),
    ).toEqual([]);
  });

  it('finds stars that touch diagonally', () => {
    // Cells 20 and 27: rows 3 and 4, columns 2 and 3, both in region b.
    expect(findRuleBreakIdxs(PUZZLE, createBoard([20, 27]))).toEqual([20, 27]);
    // Cells 4 (region e) and 11 (region f): no unit in common.
    expect(findRuleBreakIdxs(PUZZLE, createBoard([4, 11]))).toEqual([4, 11]);
  });

  it('finds all stars of a row with too many stars, and no other star', () => {
    expect(findRuleBreakIdxs(PUZZLE, createBoard([0, 4, 20]))).toEqual([0, 4]);
  });

  it('finds all stars of a column with too many stars', () => {
    expect(findRuleBreakIdxs(PUZZLE, createBoard([4, 28]))).toEqual([4, 28]);
  });

  it('finds all stars of a region with too many stars', () => {
    // Cells 1 and 24: region c, different rows and columns.
    expect(findRuleBreakIdxs(PUZZLE, createBoard([1, 24]))).toEqual([1, 24]);
  });

  it('allows 2 stars in a unit when the star count is 2', () => {
    const rowPuzzle: Puzzle = {
      size: 10,
      starCount: 2,
      regions: Array.from({ length: 100 }, (_, i) => Math.floor(i / 10)),
    };
    const board = rowPuzzle.regions.map((_, cellIdx) =>
      [0, 2].includes(cellIdx) ? 'star' : null,
    );

    expect(findRuleBreakIdxs(rowPuzzle, board)).toEqual([]);
    expect(
      findRuleBreakIdxs(
        rowPuzzle,
        board.map((cell, cellIdx) => (cellIdx === 4 ? 'star' : cell)),
      ),
    ).toEqual([0, 2, 4]);
  });
});

describe('isBoardSolved', () => {
  it('is true for all stars, with or without marks', () => {
    expect(isBoardSolved(PUZZLE, SOLUTION)).toBe(true);
    expect(
      isBoardSolved(
        PUZZLE,
        SOLUTION.map((cell) => cell ?? 'mark'),
      ),
    ).toBe(true);
  });

  it('is false for a missing star', () => {
    expect(
      isBoardSolved(PUZZLE, [
        ...SOLUTION.slice(0, 4),
        null,
        ...SOLUTION.slice(5),
      ]),
    ).toBe(false);
  });

  it('is false when a star breaks a rule', () => {
    // The star of row 0 moves to column 0, next to the star in row 1.
    expect(isBoardSolved(PUZZLE, createBoard([0, 6, 15, 19, 29, 32]))).toBe(
      false,
    );
  });
});
