import { describe, expect, it } from 'vitest';
import type { CellMarks } from './aquariums';
import type { Puzzle } from './board';
import {
  countLineWater,
  findConflictIdxs,
  getClueStatus,
  isBoardSolved,
} from './checks';

/** `w` = water, `x` = cross, `.` = empty. Whitespace is ignored. */
function parseCellMarks(text: string): CellMarks {
  return text
    .replace(/\s/g, '')
    .split('')
    .map((char) => {
      if (char === 'w') return 'water';
      return char === 'x' ? 'dry' : null;
    });
}

const LINE = [0, 1, 2, 3, 4, 5];

describe('countLineWater', () => {
  it('counts only water in the line', () => {
    expect(countLineWater(parseCellMarks('wx.w..w'), LINE)).toBe(2);
  });
});

describe('getClueStatus', () => {
  it.each([
    ['......', 3, 'open'],
    ['ww....', 3, 'open'],
    ['xxx...', 3, 'open'],
    ['www...', 3, 'complete'],
    ['wwwxxx', 3, 'complete'],
    ['......', 0, 'complete'],
    ['xxxxxx', 0, 'complete'],
    ['wwwwww', 6, 'complete'],
    ['wwww..', 3, 'error'],
    ['w.....', 0, 'error'],
    ['xxxx..', 3, 'error'],
    ['wwxxxx', 3, 'error'],
    ['x.....', 6, 'error'],
  ] as const)('%s with clue %i is %s', (text, clue, status) => {
    expect(getClueStatus(parseCellMarks(text), LINE, clue)).toBe(status);
  });
});

/** Aquarium 0 is a U: columns 1 and 6, joined in row 6. Aquarium 1 is the rest. */
const U_PUZZLE: Puzzle = {
  size: 6,
  aquariumIdxs: Array.from({ length: 36 }, (_, cellIdx) =>
    cellIdx >= 30 || cellIdx % 6 === 0 || cellIdx % 6 === 5 ? 0 : 1,
  ),
  clues: [0, 0, 0, 0, 2, 6, 2, 1, 1, 1, 1, 2],
};

describe('findConflictIdxs', () => {
  it('finds crosses in the water row and below it, also in the other arm', () => {
    const cellMarks = parseCellMarks(`
      x.....
      ......
      w....x
      x.....
      ......
      ..x...
    `);

    expect(findConflictIdxs(U_PUZZLE, cellMarks)).toEqual([17, 18, 32]);
  });

  it('ignores empty cells and crosses above the water', () => {
    const cellMarks = parseCellMarks(`
      x....x
      ......
      w.....
      ......
      ......
      ......
    `);

    expect(findConflictIdxs(U_PUZZLE, cellMarks)).toEqual([]);
  });

  it('ignores crosses of another aquarium', () => {
    const cellMarks = parseCellMarks(`
      w.....
      .xxxx.
      ......
      ......
      ......
      ......
    `);

    expect(findConflictIdxs(U_PUZZLE, cellMarks)).toEqual([]);
  });
});

describe('isBoardSolved', () => {
  const SOLVED_TEXT = `
    ......
    ......
    ......
    ......
    w....w
    wwwwww
  `;

  it('is true when all clues match, without any cross', () => {
    expect(isBoardSolved(U_PUZZLE, parseCellMarks(SOLVED_TEXT))).toBe(true);
  });

  it('is false when a clue does not match', () => {
    expect(
      isBoardSolved(U_PUZZLE, parseCellMarks('.'.repeat(30) + 'wwwwww')),
    ).toBe(false);
  });

  it('is false when the clues match but the water is not settled', () => {
    // Row 5 has water in column 2 (aquarium 1), and column 1 has water only in row 6.
    const puzzle = { ...U_PUZZLE, clues: [0, 0, 0, 0, 1, 6, 1, 2, 1, 1, 1, 1] };
    const cellMarks = parseCellMarks(`
      ......
      ......
      ......
      ......
      .w....
      wwwwww
    `);

    expect(isBoardSolved(puzzle, cellMarks)).toBe(false);
  });

  it('is false for an empty board', () => {
    expect(isBoardSolved(U_PUZZLE, parseCellMarks('.'.repeat(36)))).toBe(false);
  });
});
