import { describe, expect, it } from 'vitest';
import {
  copyWorkBoard,
  countCommonCells,
  createMask,
  createSolverTables,
  createWorkBoard,
  excludeCells,
  getCommonCells,
  hasCell,
  hasCommonCell,
  isMaskEmpty,
  placeStar,
  toCellIdxs,
} from './workBoard';

/** Includes the first and last bit of a word and the last cell of 12x12. */
const CELL_IDXS = [0, 31, 32, 63, 100, 143];

describe('masks', () => {
  it('hold the cells they are created with', () => {
    const mask = createMask(CELL_IDXS);

    expect(toCellIdxs(mask)).toEqual(CELL_IDXS);
    expect(hasCell(mask, 31)).toBe(true);
    expect(hasCell(mask, 30)).toBe(false);
    expect(isMaskEmpty(mask)).toBe(false);
    expect(isMaskEmpty(createMask([]))).toBe(true);
  });

  it('give the common cells', () => {
    const first = createMask(CELL_IDXS);
    const second = createMask([31, 33, 143]);

    expect(countCommonCells(first, second)).toBe(2);
    expect(toCellIdxs(getCommonCells(first, second))).toEqual([31, 143]);
    expect(hasCommonCell(first, second)).toBe(true);
    expect(hasCommonCell(first, createMask([1, 33]))).toBe(false);
  });
});

describe('work board', () => {
  const regions = Array.from({ length: 36 }, (_, i) => Math.floor(i / 6));

  it('starts with every cell open and every star missing', () => {
    const work = createWorkBoard(6, 1);

    expect(toCellIdxs(work.open)).toHaveLength(36);
    expect([...work.missing]).toEqual(new Array(18).fill(1));
  });

  it('places a star and counts it in its row, column and region', () => {
    const work = createWorkBoard(6, 1);
    placeStar(createSolverTables(6, regions), work, 13);

    expect(toCellIdxs(work.stars)).toEqual([13]);
    expect(hasCell(work.open, 13)).toBe(false);
    expect(
      [...work.missing].flatMap((count, unitIdx) =>
        count === 0 ? [unitIdx] : [],
      ),
    ).toEqual([2, 7, 14]);
  });

  it('copies without a link to the original', () => {
    const work = createWorkBoard(6, 1);
    const copy = copyWorkBoard(work);
    excludeCells(copy, createMask([0, 35]));

    expect(toCellIdxs(copy.open)).toHaveLength(34);
    expect(toCellIdxs(work.open)).toHaveLength(36);
  });
});
