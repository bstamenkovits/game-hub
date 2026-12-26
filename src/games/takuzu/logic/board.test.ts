import { describe, expect, it } from 'vitest';
import {
  SIZES,
  createEmptyGrid,
  getCellCount,
  getColIdx,
  getLineIdxs,
  getOtherTile,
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

  it.each([0, 4, 7, 9, 16, '6', null, undefined])('rejects %s', (value) => {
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

  it('map cell indices row-major on 14x14', () => {
    expect([getRowIdx(13, 14), getColIdx(13, 14)]).toEqual([0, 13]);
    expect([getRowIdx(14, 14), getColIdx(14, 14)]).toEqual([1, 0]);
    expect([getRowIdx(195, 14), getColIdx(195, 14)]).toEqual([13, 13]);
  });
});

describe('getOtherTile', () => {
  it('swaps blue and green', () => {
    expect(getOtherTile('blue')).toBe('green');
    expect(getOtherTile('green')).toBe('blue');
  });
});

describe('createEmptyGrid', () => {
  it.each(SIZES)('creates %i x %i empty cells', (size) => {
    const grid = createEmptyGrid(size);

    expect(grid).toHaveLength(getCellCount(size));
    expect(grid.every((cell) => cell === null)).toBe(true);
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
