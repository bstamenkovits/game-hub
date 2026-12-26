import { describe, expect, it } from 'vitest';
import { createEmptyGrid, type Cell, type Grid } from './board';
import {
  countSolutions,
  propagateForcedCells,
  toGrid,
  toWorkCells,
} from './solver';

/** The empty 14x14 search is slow with coverage on CI runners. */
const EMPTY_GRID_TIMEOUT_MS = 20_000;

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

describe('toWorkCells and toGrid', () => {
  it('round-trip a grid', () => {
    const grid = parseGrid('bg.' + '.'.repeat(33));

    expect(toGrid(toWorkCells(grid))).toEqual(grid);
  });
});

describe('propagateForcedCells', () => {
  it('fills pair, sandwich and count cells', () => {
    const cells = toWorkCells(parseGrid('bb.g.g' + '.'.repeat(30)));

    expect(propagateForcedCells(cells, 6)).toBe(true);
    expect(toGrid(cells).slice(0, 6)).toEqual(parseGrid('bbggbg'));
  });

  it('returns false for three in a row', () => {
    expect(
      propagateForcedCells(toWorkCells(parseGrid('bbb' + '.'.repeat(33))), 6),
    ).toBe(false);
  });

  it('returns false for too many of one tile', () => {
    expect(
      propagateForcedCells(
        toWorkCells(parseGrid('b.b.bb' + '.'.repeat(30))),
        6,
      ),
    ).toBe(false);
  });
});

describe('countSolutions', () => {
  it('finds one solution for a full valid grid', () => {
    expect(countSolutions(SOLUTION_6, 6, 2)).toBe(1);
  });

  it('finds one solution when one cell is missing', () => {
    expect(countSolutions([null, ...SOLUTION_6.slice(1)], 6, 2)).toBe(1);
  });

  it(
    'stops at the limit for an empty grid',
    () => {
      expect(countSolutions(createEmptyGrid(6), 6, 2)).toBe(2);
      expect(countSolutions(createEmptyGrid(14), 14, 2)).toBe(2);
    },
    EMPTY_GRID_TIMEOUT_MS,
  );

  it('returns 0 for a grid that breaks a rule', () => {
    expect(countSolutions(parseGrid('bbb' + '.'.repeat(33)), 6, 2)).toBe(0);
  });

  it('returns 0 for two equal full rows', () => {
    const grid = parseGrid(`
      bbgbgg
      bbgbgg
      ......
      ......
      ......
      ......
    `);

    expect(countSolutions(grid, 6, 2)).toBe(0);
  });

  it('uses rule 3 (unique lines) to make the solution unique', () => {
    // Without rule 3 this grid has 2 solutions; with rule 3 it has 1.
    const grid = parseGrid(`
      .bgbg.
      bbggbg
      ggbbgb
      bgbbgg
      .bggb.
      ggbgbb
    `);

    expect(countSolutions(grid, 6, 3)).toBe(1);
  });
});
