import { describe, expect, it } from 'vitest';
import {
  createEmptyMarks,
  getAquariums,
  getCellMarks,
  getRowFromBottom,
  getRowMark,
  getWallSegments,
  isConnected,
  tapMark,
  type Aquarium,
  type AquariumGrid,
  type AquariumMark,
  type CellMark,
} from './aquariums';

/** One letter per cell: `a` is aquarium 0, `b` is aquarium 1. Whitespace is ignored. */
function parseAquariums(text: string): AquariumGrid {
  const aquariumIdxs = text
    .replace(/\s/g, '')
    .split('')
    .map((char) => char.charCodeAt(0) - 'a'.charCodeAt(0));
  return { size: 6, aquariumIdxs };
}

/** `w` = water, `x` = X, `.` = empty. */
function formatCellMarks(cellMarks: readonly (CellMark | null)[]): string[] {
  const text = cellMarks
    .map((cellMark) => {
      if (cellMark === 'water') return 'w';
      return cellMark === 'dry' ? 'x' : '.';
    })
    .join('');
  return text.match(/.{6}/g) ?? [];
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

describe('getRowMark', () => {
  it('gives water at the bottom, X at the top and null between', () => {
    const mark = { waterRowCount: 1, dryRowCount: 2 };

    expect(
      [0, 1, 2, 3].map((row) => getRowMark(TALL_AQUARIUM, mark, row)),
    ).toEqual(['water', null, 'dry', 'dry']);
  });
});

describe('getCellMarks', () => {
  it('gives all cells empty for empty marks', () => {
    const cellMarks = getCellMarks(U_GRID, createEmptyMarks(3));

    expect(cellMarks).toHaveLength(36);
    expect(cellMarks.every((cellMark) => cellMark === null)).toBe(true);
  });

  it('gives both arms of a U-shaped aquarium the same water level', () => {
    const marks = [
      { waterRowCount: 2, dryRowCount: 1 },
      { waterRowCount: 0, dryRowCount: 1 },
      { waterRowCount: 1, dryRowCount: 0 },
    ];

    expect(formatCellMarks(getCellMarks(U_GRID, marks))).toEqual([
      'xxxxxx',
      'w....w',
      'wwwwww',
      '......',
      '......',
      'wwwwww',
    ]);
  });
});

describe('tapMark', () => {
  const EMPTY_MARK: AquariumMark = { waterRowCount: 0, dryRowCount: 0 };

  it('water on an empty row fills it and the lower rows, and keeps higher X', () => {
    expect(
      tapMark(TALL_AQUARIUM, { waterRowCount: 0, dryRowCount: 1 }, 1, 'water'),
    ).toEqual({ waterRowCount: 2, dryRowCount: 1 });
  });

  it('water on an X row replaces the X there and in lower rows', () => {
    expect(
      tapMark(TALL_AQUARIUM, { waterRowCount: 0, dryRowCount: 4 }, 1, 'water'),
    ).toEqual({ waterRowCount: 2, dryRowCount: 2 });
  });

  it('water on a water row clears it and the higher water rows', () => {
    expect(
      tapMark(TALL_AQUARIUM, { waterRowCount: 3, dryRowCount: 1 }, 1, 'water'),
    ).toEqual({ waterRowCount: 1, dryRowCount: 1 });
  });

  it('X on an upper row of an empty aquarium creates no water', () => {
    expect(tapMark(TALL_AQUARIUM, EMPTY_MARK, 2, 'dry')).toEqual({
      waterRowCount: 0,
      dryRowCount: 2,
    });
  });

  it('X on a water row replaces the water there and in higher rows', () => {
    expect(
      tapMark(TALL_AQUARIUM, { waterRowCount: 4, dryRowCount: 0 }, 2, 'dry'),
    ).toEqual({ waterRowCount: 2, dryRowCount: 2 });
  });

  it('X on an X row clears it and the lower X rows', () => {
    expect(
      tapMark(TALL_AQUARIUM, { waterRowCount: 0, dryRowCount: 4 }, 2, 'dry'),
    ).toEqual({ waterRowCount: 0, dryRowCount: 1 });
  });

  it('never breaks the row count limit', () => {
    const { height } = TALL_AQUARIUM;
    for (let waterRowCount = 0; waterRowCount <= height; waterRowCount++) {
      for (
        let dryRowCount = 0;
        dryRowCount <= height - waterRowCount;
        dryRowCount++
      ) {
        for (let row = 0; row < height; row++) {
          for (const tapMode of ['water', 'dry'] as const) {
            const before = { waterRowCount, dryRowCount };
            const after = tapMark(TALL_AQUARIUM, before, row, tapMode);
            const wasSet = getRowMark(TALL_AQUARIUM, before, row) === tapMode;

            expect(after.waterRowCount).toBeGreaterThanOrEqual(0);
            expect(after.dryRowCount).toBeGreaterThanOrEqual(0);
            expect(after.waterRowCount + after.dryRowCount).toBeLessThanOrEqual(
              height,
            );
            expect(getRowMark(TALL_AQUARIUM, after, row)).toBe(
              wasSet ? null : tapMode,
            );
          }
        }
      }
    }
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
