import { describe, expect, it } from 'vitest';
import { getCellIdxFromPoint, getCellIdxsBetween } from './drag';

/** Cells of 50 x 50 for 6x6. */
const RECT = { left: 10, top: 20, width: 300, height: 300 };

describe('getCellIdxFromPoint', () => {
  it('finds the corner cells', () => {
    expect(getCellIdxFromPoint({ x: 10, y: 20 }, RECT, 6)).toBe(0);
    expect(getCellIdxFromPoint({ x: 309, y: 20 }, RECT, 6)).toBe(5);
    expect(getCellIdxFromPoint({ x: 10, y: 319 }, RECT, 6)).toBe(30);
    expect(getCellIdxFromPoint({ x: 309, y: 319 }, RECT, 6)).toBe(35);
  });

  it('changes the cell at a cell edge', () => {
    expect(getCellIdxFromPoint({ x: 59, y: 70 }, RECT, 6)).toBe(6);
    expect(getCellIdxFromPoint({ x: 60, y: 70 }, RECT, 6)).toBe(7);
  });

  it.each([
    { x: 9, y: 100 },
    { x: 310, y: 100 },
    { x: 100, y: 19 },
    { x: 100, y: 320 },
  ])('returns null outside the board: $x, $y', (point) => {
    expect(getCellIdxFromPoint(point, RECT, 6)).toBeNull();
  });

  it('returns null for a board without a layout', () => {
    const emptyRect = { left: 0, top: 0, width: 0, height: 0 };

    expect(getCellIdxFromPoint({ x: 0, y: 0 }, emptyRect, 6)).toBeNull();
  });
});

describe('getCellIdxsBetween', () => {
  it('returns nothing for the same cell', () => {
    expect(getCellIdxsBetween(7, 7, 6)).toEqual([]);
  });

  it('returns the last cell for a neighbor', () => {
    expect(getCellIdxsBetween(7, 8, 6)).toEqual([8]);
  });

  it('fills a row and a column in both directions', () => {
    expect(getCellIdxsBetween(6, 10, 6)).toEqual([7, 8, 9, 10]);
    expect(getCellIdxsBetween(31, 7, 6)).toEqual([25, 19, 13, 7]);
  });

  it('fills a diagonal', () => {
    expect(getCellIdxsBetween(0, 21, 6)).toEqual([7, 14, 21]);
  });

  it('fills a flat slope with one cell per column', () => {
    expect(getCellIdxsBetween(0, 10, 6)).toEqual([1, 8, 9, 10]);
  });
});
