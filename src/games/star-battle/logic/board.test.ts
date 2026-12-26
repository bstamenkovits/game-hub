import { describe, expect, it } from 'vitest';
import {
  SIZES,
  createEmptyBoard,
  getCellCount,
  getColIdx,
  getRowIdx,
  getSideNeighborIdxs,
  getTouchingIdxs,
  getUnitIdxs,
  isRegionMapValid,
  isSize,
  isStarCount,
  isStarCountAllowed,
  type RegionMap,
  type Size,
} from './board';

/** Each row is one region. */
function createRowRegions(size: Size): RegionMap {
  return Array.from({ length: getCellCount(size) }, (_, cellIdx) =>
    getRowIdx(cellIdx, size),
  );
}

describe('isSize and isStarCount', () => {
  it('accept only the supported values', () => {
    expect([6, 8, 10, 12].every(isSize)).toBe(true);
    expect([0, 7, 14, '6', null].some(isSize)).toBe(false);
    expect([1, 2].every(isStarCount)).toBe(true);
    expect([0, 3, '1', null].some(isStarCount)).toBe(false);
  });
});

describe('isStarCountAllowed', () => {
  it('allows 1 star for all sizes and 2 stars from 10x10', () => {
    expect(SIZES.map((size) => isStarCountAllowed(size, 1))).toEqual([
      true,
      true,
      true,
      true,
    ]);
    expect(SIZES.map((size) => isStarCountAllowed(size, 2))).toEqual([
      false,
      false,
      true,
      true,
    ]);
  });
});

describe('cell indices', () => {
  it('are row-major', () => {
    expect(getRowIdx(13, 6)).toBe(2);
    expect(getColIdx(13, 6)).toBe(1);
  });
});

describe('createEmptyBoard', () => {
  it.each(SIZES)('has only empty cells for size %i', (size) => {
    const board = createEmptyBoard(size);

    expect(board).toHaveLength(size * size);
    expect(board.every((cell) => cell === null)).toBe(true);
  });
});

describe('getTouchingIdxs', () => {
  it('returns 8 cells in the middle, 5 on an edge and 3 in a corner', () => {
    expect(getTouchingIdxs(7, 6)).toEqual([0, 1, 2, 6, 8, 12, 13, 14]);
    expect(getTouchingIdxs(6, 6)).toEqual([0, 1, 7, 12, 13]);
    expect(getTouchingIdxs(35, 6)).toEqual([28, 29, 34]);
  });
});

describe('getSideNeighborIdxs', () => {
  it('does not wrap around the board edge', () => {
    expect(getSideNeighborIdxs(7, 6)).toEqual([1, 6, 8, 13]);
    expect(getSideNeighborIdxs(5, 6)).toEqual([4, 11]);
    expect(getSideNeighborIdxs(6, 6)).toEqual([0, 7, 12]);
  });
});

describe('getUnitIdxs', () => {
  it('lists the rows, then the columns, then the regions', () => {
    const units = getUnitIdxs(6, createRowRegions(6));

    expect(units).toHaveLength(18);
    expect(units[1]).toEqual([6, 7, 8, 9, 10, 11]);
    expect(units[7]).toEqual([1, 7, 13, 19, 25, 31]);
    expect(units[13]).toEqual([6, 7, 8, 9, 10, 11]);
  });
});

describe('isRegionMapValid', () => {
  const regions = createRowRegions(6);

  it.each(SIZES)('accepts connected regions for size %i', (size) => {
    expect(isRegionMapValid(createRowRegions(size), size)).toBe(true);
  });

  it('rejects a wrong length', () => {
    expect(isRegionMapValid(regions.slice(1), 6)).toBe(false);
  });

  it.each([-1, 6, 0.5])('rejects the region index %d', (regionIdx) => {
    expect(isRegionMapValid([regionIdx, ...regions.slice(1)], 6)).toBe(false);
  });

  it('rejects a missing region', () => {
    const mergedRegions = regions.map((regionIdx) => Math.min(regionIdx, 4));

    expect(isRegionMapValid(mergedRegions, 6)).toBe(false);
  });

  it('rejects a region in two parts', () => {
    expect(isRegionMapValid([5, ...regions.slice(1)], 6)).toBe(false);
  });

  it('rejects a region that is connected only by a corner', () => {
    const cornerRegions = regions.map((regionIdx, cellIdx) =>
      cellIdx === 5 ? 1 : regionIdx,
    );
    const splitRegions = cornerRegions.map((regionIdx, cellIdx) =>
      cellIdx === 11 ? 0 : regionIdx,
    );

    expect(isRegionMapValid(cornerRegions, 6)).toBe(true);
    expect(isRegionMapValid(splitRegions, 6)).toBe(false);
  });
});
