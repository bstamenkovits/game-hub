import { describe, expect, it } from 'vitest';
import { getBoxIdx, getColIdx, getPeerIdxs, getRowIdx } from './board';

const ALL_CELL_IDXS = Array.from({ length: 81 }, (_, i) => i);

describe('getRowIdx and getColIdx', () => {
  it('map cell indices row-major', () => {
    expect([getRowIdx(0), getColIdx(0)]).toEqual([0, 0]);
    expect([getRowIdx(8), getColIdx(8)]).toEqual([0, 8]);
    expect([getRowIdx(9), getColIdx(9)]).toEqual([1, 0]);
    expect([getRowIdx(40), getColIdx(40)]).toEqual([4, 4]);
    expect([getRowIdx(80), getColIdx(80)]).toEqual([8, 8]);
  });
});

describe('getBoxIdx', () => {
  it('numbers boxes 0-8 row-major', () => {
    // Top-left cell of each box, in box order.
    const boxCornerIdxs = [0, 3, 6, 27, 30, 33, 54, 57, 60];

    expect(boxCornerIdxs.map(getBoxIdx)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('puts exactly 9 cells in each box', () => {
    const counts = new Array<number>(9).fill(0);
    for (const cellIdx of ALL_CELL_IDXS) {
      const boxIdx = getBoxIdx(cellIdx);
      counts[boxIdx] = (counts[boxIdx] ?? 0) + 1;
    }

    expect(counts).toEqual(new Array<number>(9).fill(9));
  });

  it('maps the last cell of a box to that box', () => {
    expect(getBoxIdx(20)).toBe(0);
    expect(getBoxIdx(50)).toBe(4);
    expect(getBoxIdx(80)).toBe(8);
  });
});

describe('getPeerIdxs', () => {
  it('gives each cell 20 unique peers', () => {
    for (const cellIdx of ALL_CELL_IDXS) {
      const peerIdxs = getPeerIdxs(cellIdx);

      expect(peerIdxs).toHaveLength(20);
      expect(new Set(peerIdxs).size).toBe(20);
    }
  });

  it('excludes the cell itself', () => {
    for (const cellIdx of ALL_CELL_IDXS) {
      expect(getPeerIdxs(cellIdx)).not.toContain(cellIdx);
    }
  });

  it('includes only cells in the same row, column or box', () => {
    for (const cellIdx of ALL_CELL_IDXS) {
      for (const peerIdx of getPeerIdxs(cellIdx)) {
        expect(
          getRowIdx(peerIdx) === getRowIdx(cellIdx) ||
            getColIdx(peerIdx) === getColIdx(cellIdx) ||
            getBoxIdx(peerIdx) === getBoxIdx(cellIdx),
        ).toBe(true);
      }
    }
  });

  it('gives the expected peers for cell 0', () => {
    expect(getPeerIdxs(0)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 18, 19, 20, 27, 36, 45, 54, 63, 72,
    ]);
  });

  it('throws for a cell index out of range', () => {
    expect(() => getPeerIdxs(-1)).toThrow(RangeError);
    expect(() => getPeerIdxs(81)).toThrow(RangeError);
  });
});
