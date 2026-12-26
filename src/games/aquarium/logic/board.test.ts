import { describe, expect, it } from 'vitest';
import {
  SIZES,
  getCellCount,
  getColIdx,
  getLineIdxs,
  getNeighborIdxs,
  getPathIdxs,
  getRowIdx,
  isSize,
  type Size,
} from './board';

describe('isSize', () => {
  it('accepts the supported sizes', () => {
    for (const size of SIZES) {
      expect(isSize(size)).toBe(true);
    }
  });

  it.each([0, 4, 7, 9, 14, '6', null, undefined])('rejects %s', (value) => {
    expect(isSize(value)).toBe(false);
  });
});

describe('getRowIdx and getColIdx', () => {
  it('map cell indices row-major on 6x6', () => {
    expect([getRowIdx(0, 6), getColIdx(0, 6)]).toEqual([0, 0]);
    expect([getRowIdx(5, 6), getColIdx(5, 6)]).toEqual([0, 5]);
    expect([getRowIdx(6, 6), getColIdx(6, 6)]).toEqual([1, 0]);
    expect([getRowIdx(35, 6), getColIdx(35, 6)]).toEqual([5, 5]);
  });

  it('map cell indices row-major on 12x12', () => {
    expect([getRowIdx(11, 12), getColIdx(11, 12)]).toEqual([0, 11]);
    expect([getRowIdx(12, 12), getColIdx(12, 12)]).toEqual([1, 0]);
    expect([getRowIdx(143, 12), getColIdx(143, 12)]).toEqual([11, 11]);
  });
});

describe('getNeighborIdxs', () => {
  it.each([
    [0, [6, 1]],
    [5, [11, 4]],
    [14, [8, 20, 13, 15]],
    [35, [29, 34]],
  ])('gives the cells next to cell %i on 6x6', (cellIdx, neighborIdxs) => {
    expect(getNeighborIdxs(cellIdx, 6)).toEqual(neighborIdxs);
  });
});

describe('getPathIdxs', () => {
  it.each([
    ['one cell', 7, 7, [7]],
    ['a row', 6, 9, [6, 7, 8, 9]],
    ['a row, backward', 9, 6, [9, 8, 7, 6]],
    ['a column', 1, 19, [1, 7, 13, 19]],
    ['a diagonal', 0, 14, [0, 7, 14]],
  ])('gives the cells of %s', (_, startIdx, endIdx, pathIdxs) => {
    expect(getPathIdxs(startIdx, endIdx, 6)).toEqual(pathIdxs);
  });
});

describe('getLineIdxs', () => {
  it.each(SIZES)('gives 2 * %i lines of the right length', (size) => {
    const lineIdxs = getLineIdxs(size);

    expect(lineIdxs).toHaveLength(2 * size);
    for (const line of lineIdxs) {
      expect(line).toHaveLength(size);
    }
  });

  it.each(SIZES)('puts every cell in one row and one column (%i)', (size) => {
    const counts = new Array<number>(getCellCount(size)).fill(0);
    for (const line of getLineIdxs(size)) {
      for (const cellIdx of line) {
        counts[cellIdx] = (counts[cellIdx] ?? 0) + 1;
      }
    }

    expect(counts.every((count) => count === 2)).toBe(true);
  });

  it('lists rows first, then columns, cells in order', () => {
    const lineIdxs = getLineIdxs(6);

    expect(lineIdxs[0]).toEqual([0, 1, 2, 3, 4, 5]);
    expect(lineIdxs[5]).toEqual([30, 31, 32, 33, 34, 35]);
    expect(lineIdxs[6]).toEqual([0, 6, 12, 18, 24, 30]);
    expect(lineIdxs[11]).toEqual([5, 11, 17, 23, 29, 35]);
  });

  it('keeps row and column indices consistent', () => {
    const size: Size = 10;
    getLineIdxs(size).forEach((line, lineIdx) => {
      for (const cellIdx of line) {
        if (lineIdx < size) {
          expect(getRowIdx(cellIdx, size)).toBe(lineIdx);
        } else {
          expect(getColIdx(cellIdx, size)).toBe(lineIdx - size);
        }
      }
    });
  });

  it('throws for an unsupported size', () => {
    expect(() => getLineIdxs(7 as Size)).toThrow(RangeError);
  });
});
