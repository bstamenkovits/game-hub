import { describe, expect, it } from 'vitest';
import {
  createEmptyCellMarks,
  createLevelMarks,
  getAquariums,
  getRowFromBottom,
  getWallSegments,
  isConnected,
  type Aquarium,
  type AquariumGrid,
} from './aquariums';

/** One letter per cell: `a` is aquarium 0, `b` is aquarium 1. Whitespace is ignored. */
function parseAquariums(text: string): AquariumGrid {
  const aquariumIdxs = text
    .replace(/\s/g, '')
    .split('')
    .map((char) => char.charCodeAt(0) - 'a'.charCodeAt(0));
  return { size: 6, aquariumIdxs };
}

/** Aquarium `a` is a U: two separate arms in rows 0 and 1, joined in row 2. */
const U_GRID = parseAquariums(`
  abbbba
  abbbba
  aaaaaa
  cccccc
  cccccc
  cccccc
`);

const TALL_AQUARIUM: Aquarium = {
  topRowIdx: 1,
  height: 4,
  cellIdxs: [6, 12, 18, 24],
};

describe('getAquariums', () => {
  it('gives the top row, height and cells of each aquarium', () => {
    expect(getAquariums(U_GRID)).toEqual([
      {
        topRowIdx: 0,
        height: 3,
        cellIdxs: [0, 5, 6, 11, 12, 13, 14, 15, 16, 17],
      },
      { topRowIdx: 0, height: 2, cellIdxs: [1, 2, 3, 4, 7, 8, 9, 10] },
      {
        topRowIdx: 3,
        height: 3,
        cellIdxs: Array.from({ length: 18 }, (_, offset) => 18 + offset),
      },
    ]);
  });
});

describe('isConnected', () => {
  it('accepts a U shape', () => {
    for (const aquarium of getAquariums(U_GRID)) {
      expect(isConnected(aquarium, 6)).toBe(true);
    }
  });

  it('rejects separate cells, also at the end and the start of two rows', () => {
    expect(isConnected({ topRowIdx: 0, height: 2, cellIdxs: [5, 6] }, 6)).toBe(
      false,
    );
  });
});

describe('getRowFromBottom', () => {
  it('counts from the bottom row of the aquarium', () => {
    expect(getRowFromBottom(TALL_AQUARIUM, 4)).toBe(0);
    expect(getRowFromBottom(TALL_AQUARIUM, 1)).toBe(3);
  });
});

describe('createEmptyCellMarks', () => {
  it('creates one empty mark per cell', () => {
    expect(createEmptyCellMarks(6)).toEqual(new Array(36).fill(null));
  });
});

describe('createLevelMarks', () => {
  it('fills each aquarium from the bottom, with the same level in both arms of a U', () => {
    const text = createLevelMarks(U_GRID, [2, 0, 1])
      .map((cellMark) => (cellMark === 'water' ? 'w' : 'x'))
      .join('');

    expect(text.match(/.{6}/g)).toEqual([
      'xxxxxx',
      'wxxxxw',
      'wwwwww',
      'xxxxxx',
      'xxxxxx',
      'wwwwww',
    ]);
  });
});

describe('getWallSegments', () => {
  it('gives one segment per edge between two aquariums', () => {
    const grid = parseAquariums(`
      abbbbb
      bbbbbb
      bbbbbb
      bbbbbb
      bbbbbb
      bbbbbb
    `);

    expect(getWallSegments(grid)).toEqual([
      { startX: 1, startY: 0, endX: 1, endY: 1 },
      { startX: 0, startY: 1, endX: 1, endY: 1 },
    ]);
  });

  it('gives no wall inside an aquarium or on the board edge', () => {
    expect(getWallSegments(parseAquariums('a'.repeat(36)))).toEqual([]);
  });
});
