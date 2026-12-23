import { describe, expect, it } from 'vitest';
import type { Cell, Grid } from './board';
import {
  findConflicts,
  findWrongCells,
  isBoardCorrect,
  isBoardFull,
  isCellCorrect,
  mergeBoard,
} from './checks';

function parseGrid(text: string): Grid {
  return text
    .replace(/\s/g, '')
    .split('')
    .map((char) => (char === '.' ? 0 : Number(char)) as Cell);
}

function setCell(grid: Grid, cellIdx: number, value: Cell): Grid {
  return grid.map((cell, idx) => (idx === cellIdx ? value : cell));
}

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

const EMPTY_GRID: Grid = new Array<Cell>(81).fill(0);

describe('mergeBoard', () => {
  it('takes givens and fills the other cells with user values', () => {
    const givens = setCell(EMPTY_GRID, 0, 5);
    const values = setCell(EMPTY_GRID, 1, 3);

    const board = mergeBoard(givens, values);

    expect(board[0]).toBe(5);
    expect(board[1]).toBe(3);
    expect(board.filter((cell) => cell !== 0)).toHaveLength(2);
  });

  it('throws when a user value is on a given cell', () => {
    const givens = setCell(EMPTY_GRID, 0, 5);
    const values = setCell(EMPTY_GRID, 0, 7);

    expect(() => mergeBoard(givens, values)).toThrow(
      'User value on given cell 0',
    );
  });
});

describe('isCellCorrect', () => {
  it('is true when the value equals the solution', () => {
    expect(isCellCorrect(SOLUTION, 0, 5)).toBe(true);
  });

  it('is false when the value differs from the solution', () => {
    expect(isCellCorrect(SOLUTION, 0, 6)).toBe(false);
  });

  it('is false for an empty value', () => {
    expect(isCellCorrect(SOLUTION, 0, 0)).toBe(false);
  });
});

describe('isBoardFull', () => {
  it('is true for a full board', () => {
    expect(isBoardFull(SOLUTION)).toBe(true);
  });

  it('is false when one cell is empty', () => {
    expect(isBoardFull(setCell(SOLUTION, 40, 0))).toBe(false);
  });
});

describe('isBoardCorrect', () => {
  it('is true when the board equals the solution', () => {
    expect(isBoardCorrect(SOLUTION, SOLUTION)).toBe(true);
  });

  it('is false when one cell is wrong', () => {
    expect(isBoardCorrect(setCell(SOLUTION, 0, 6), SOLUTION)).toBe(false);
  });

  it('is false when one cell is empty', () => {
    expect(isBoardCorrect(setCell(SOLUTION, 0, 0), SOLUTION)).toBe(false);
  });
});

describe('findConflicts', () => {
  it('finds no conflicts on a valid full grid', () => {
    expect(findConflicts(SOLUTION).size).toBe(0);
  });

  it('finds no conflicts on an empty grid', () => {
    expect(findConflicts(EMPTY_GRID).size).toBe(0);
  });

  it('reports both cells of a row conflict', () => {
    const board = setCell(setCell(EMPTY_GRID, 0, 4), 8, 4);

    expect(
      [...findConflicts(board)].sort((left, right) => left - right),
    ).toEqual([0, 8]);
  });

  it('reports both cells of a column conflict', () => {
    const board = setCell(setCell(EMPTY_GRID, 0, 4), 72, 4);

    expect(
      [...findConflicts(board)].sort((left, right) => left - right),
    ).toEqual([0, 72]);
  });

  it('reports both cells of a box conflict', () => {
    const board = setCell(setCell(EMPTY_GRID, 0, 4), 20, 4);

    expect(
      [...findConflicts(board)].sort((left, right) => left - right),
    ).toEqual([0, 20]);
  });

  it('reports all cells when a value repeats three times', () => {
    const board = setCell(setCell(setCell(EMPTY_GRID, 0, 4), 8, 4), 72, 4);

    expect(
      [...findConflicts(board)].sort((left, right) => left - right),
    ).toEqual([0, 8, 72]);
  });

  it('does not report different values in the same row', () => {
    const board = setCell(setCell(EMPTY_GRID, 0, 4), 8, 5);

    expect(findConflicts(board).size).toBe(0);
  });
});

describe('findWrongCells', () => {
  it('finds no wrong cells on the solution', () => {
    expect(findWrongCells(SOLUTION, SOLUTION).size).toBe(0);
  });

  it('never reports empty cells', () => {
    expect(findWrongCells(EMPTY_GRID, SOLUTION).size).toBe(0);
  });

  it('reports each cell that differs from the solution', () => {
    const board = setCell(setCell(setCell(EMPTY_GRID, 0, 6), 1, 3), 2, 9);

    expect(
      [...findWrongCells(board, SOLUTION)].sort((left, right) => left - right),
    ).toEqual([0, 2]);
  });
});
