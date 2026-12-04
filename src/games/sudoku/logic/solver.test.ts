import { describe, expect, it } from 'vitest';
import type { Cell, Grid } from './board';
import { countSolutions } from './solver';

function parseGrid(text: string): Grid {
  return text
    .replace(/\s/g, '')
    .split('')
    .map((char) => (char === '.' ? 0 : Number(char)) as Cell);
}

function clearCells(grid: Grid, cellIdxs: readonly number[]): Grid {
  return grid.map((cell, cellIdx) => (cellIdxs.includes(cellIdx) ? 0 : cell));
}

function setCell(grid: Grid, cellIdx: number, value: Cell): Grid {
  return grid.map((cell, idx) => (idx === cellIdx ? value : cell));
}

// Known puzzle with exactly one solution.
const UNIQUE_PUZZLE = parseGrid(`
  53..7....
  6..195...
  .98....6.
  8...6...3
  4..8.3..1
  7...2...6
  .6....28.
  ...419..5
  ....8..79
`);

const SOLUTION = parseGrid(`
  534678912
  672195348
  198342567
  859761423
  426853791
  713924856
  961537284
  287419635
  345286179
`);

// Cells 3, 4, 30, 31 hold 6 7 / 7 6 in two rows, two columns and two boxes.
// With them empty, both orders are valid, so the grid has exactly 2 solutions.
const TWO_SOLUTION_GRID = clearCells(SOLUTION, [3, 4, 30, 31]);

const EMPTY_GRID: Grid = new Array<Cell>(81).fill(0);

describe('countSolutions', () => {
  it('returns 1 for a known unique puzzle', () => {
    expect(countSolutions(UNIQUE_PUZZLE, 2)).toBe(1);
  });

  it('returns 1 for a valid full grid', () => {
    expect(countSolutions(SOLUTION, 2)).toBe(1);
  });

  it('returns 2 for a grid with exactly 2 solutions', () => {
    expect(countSolutions(TWO_SOLUTION_GRID, 2)).toBe(2);
    expect(countSolutions(TWO_SOLUTION_GRID, 10)).toBe(2);
  });

  it('stops at the limit', () => {
    expect(countSolutions(TWO_SOLUTION_GRID, 1)).toBe(1);
    expect(countSolutions(EMPTY_GRID, 2)).toBe(2);
    expect(countSolutions(EMPTY_GRID, 5)).toBe(5);
  });

  it('returns 0 for a repeated digit in a row', () => {
    expect(countSolutions(setCell(UNIQUE_PUZZLE, 2, 5), 2)).toBe(0);
  });

  it('returns 0 for a repeated digit in a column', () => {
    expect(countSolutions(setCell(UNIQUE_PUZZLE, 18, 5), 2)).toBe(0);
  });

  it('returns 0 for a repeated digit in a box', () => {
    expect(countSolutions(setCell(UNIQUE_PUZZLE, 10, 5), 2)).toBe(0);
  });

  it('returns 0 for an invalid full grid', () => {
    const swapped = setCell(setCell(SOLUTION, 0, 3), 1, 5);

    expect(countSolutions(swapped, 2)).toBe(0);
  });

  it('returns 0 for a grid with no conflicts but no solution', () => {
    // Row 0 holds 1-8 in cells 0-7. Cell 35 (column 8) holds 9.
    // Cell 8 has no candidate left.
    const blocked = parseGrid(`
      12345678.
      .........
      .........
      ........9
      .........
      .........
      .........
      .........
      .........
    `);

    expect(countSolutions(blocked, 2)).toBe(0);
  });

  it('returns 0 for a grid with the wrong length', () => {
    expect(countSolutions(UNIQUE_PUZZLE.slice(0, 80), 2)).toBe(0);
  });

  it('returns 0 for a value outside 0-9', () => {
    expect(countSolutions(setCell(UNIQUE_PUZZLE, 2, 10 as Cell), 2)).toBe(0);
  });

  it('does not mutate the grid', () => {
    const copy = [...UNIQUE_PUZZLE];
    countSolutions(copy, 2);

    expect(copy).toEqual(UNIQUE_PUZZLE);
  });

  it('throws for a limit that is not a positive integer', () => {
    expect(() => countSolutions(UNIQUE_PUZZLE, 0)).toThrow(RangeError);
    expect(() => countSolutions(UNIQUE_PUZZLE, 1.5)).toThrow(RangeError);
  });
});
