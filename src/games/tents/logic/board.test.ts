import { describe, expect, it } from 'vitest';
import {
  SIZES,
  createEmptyGrid,
  getAdjacentIdxs,
  getCellCount,
  getColIdx,
  getLineIdxs,
  getRowIdx,
  getTouchingIdxs,
  isFreeCell,
  isSize,
  isTree,
  type Puzzle,
  type Size,
} from './board';

describe('isSize', () => {
  it('accepts the supported sizes', () => {
    for (const size of SIZES) {
      expect(isSize(size)).toBe(true);
    }
  });

  it.each([0, 4, 7, 14, 15, '6', null, undefined])('rejects %s', (value) => {
    expect(isSize(value)).toBe(false);
  });
});

describe('getRowIdx and getColIdx', () => {
  it('map cell indices row-major', () => {
    expect([getRowIdx(5, 6), getColIdx(5, 6)]).toEqual([0, 5]);
    expect([getRowIdx(6, 6), getColIdx(6, 6)]).toEqual([1, 0]);
    expect([getRowIdx(143, 12), getColIdx(143, 12)]).toEqual([11, 11]);
  });
});

describe('createEmptyGrid', () => {
  it.each(SIZES)('creates %i x %i cells without a mark', (size) => {
    const grid = createEmptyGrid(size);

    expect(grid).toHaveLength(getCellCount(size));
    expect(grid.every((cell) => cell === null)).toBe(true);
  });
});

describe('getLineIdxs', () => {
  it('lists rows first, then columns, cells in order', () => {
    const lineIdxs = getLineIdxs(6);

    expect(lineIdxs).toHaveLength(12);
    expect(lineIdxs[0]).toEqual([0, 1, 2, 3, 4, 5]);
    expect(lineIdxs[5]).toEqual([30, 31, 32, 33, 34, 35]);
    expect(lineIdxs[6]).toEqual([0, 6, 12, 18, 24, 30]);
    expect(lineIdxs[11]).toEqual([5, 11, 17, 23, 29, 35]);
  });

  it('throws for an unsupported size', () => {
    expect(() => getLineIdxs(7 as Size)).toThrow(RangeError);
  });
});

describe('getAdjacentIdxs', () => {
  it.each([
    ['the top left corner', 0, [1, 6]],
    ['the bottom right corner', 35, [29, 34]],
    ['the right edge', 11, [5, 10, 17]],
    ['the left edge', 12, [6, 13, 18]],
    ['the middle', 14, [8, 13, 15, 20]],
  ])('gives the cells next to %s', (_, cellIdx, expected) => {
    expect(getAdjacentIdxs(cellIdx, 6)).toEqual(expected);
  });
});

describe('getTouchingIdxs', () => {
  it.each([
    ['the top left corner', 0, [1, 6, 7]],
    ['the right edge', 11, [4, 5, 10, 16, 17]],
    ['the middle', 14, [7, 8, 9, 13, 15, 19, 20, 21]],
  ])('gives the cells around %s', (_, cellIdx, expected) => {
    expect(getTouchingIdxs(cellIdx, 6)).toEqual(expected);
  });
});

describe('isTree and isFreeCell', () => {
  const puzzle: Puzzle = { size: 6, treeIdxs: [3], lineCounts: [] };
  const values = createEmptyGrid(6).map((value, cellIdx) =>
    cellIdx === 1 ? 'grass' : cellIdx === 2 ? 'tent' : value,
  );

  it('finds trees', () => {
    expect(isTree(puzzle, 3)).toBe(true);
    expect(isTree(puzzle, 0)).toBe(false);
  });

  it('is free only without a mark and without a tree', () => {
    expect(isFreeCell(puzzle, values, 0)).toBe(true);
    expect(isFreeCell(puzzle, values, 1)).toBe(false);
    expect(isFreeCell(puzzle, values, 2)).toBe(false);
    expect(isFreeCell(puzzle, values, 3)).toBe(false);
  });

  it('is not free outside the board', () => {
    expect(isFreeCell(puzzle, values, -1)).toBe(false);
    expect(isFreeCell(puzzle, values, 36)).toBe(false);
  });
});
