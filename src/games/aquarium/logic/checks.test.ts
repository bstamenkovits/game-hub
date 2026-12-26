import { describe, expect, it } from 'vitest';
import type { CellMark } from './aquariums';
import type { Puzzle } from './board';
import { countLineWater, getClueStatus, isBoardSolved } from './checks';

/** `w` = water, `x` = X, `.` = empty. */
function parseCellMarks(text: string): readonly (CellMark | null)[] {
  return text.split('').map((char) => {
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

describe('isBoardSolved', () => {
  /** Aquarium 0 is the left half, aquarium 1 the right half. */
  const PUZZLE: Puzzle = {
    size: 6,
    aquariumIdxs: Array.from({ length: 36 }, (_, cellIdx) =>
      cellIdx % 6 < 3 ? 0 : 1,
    ),
    clues: [0, 0, 0, 3, 3, 6, 3, 3, 3, 1, 1, 1],
  };

  it('is true when all clues match, without any X', () => {
    expect(
      isBoardSolved(PUZZLE, [
        { waterRowCount: 3, dryRowCount: 0 },
        { waterRowCount: 1, dryRowCount: 0 },
      ]),
    ).toBe(true);
  });

  it('is false when only the row clues match', () => {
    expect(
      isBoardSolved(PUZZLE, [
        { waterRowCount: 1, dryRowCount: 5 },
        { waterRowCount: 3, dryRowCount: 3 },
      ]),
    ).toBe(false);
  });

  it('is false for an empty board', () => {
    expect(
      isBoardSolved(PUZZLE, [
        { waterRowCount: 0, dryRowCount: 0 },
        { waterRowCount: 0, dryRowCount: 0 },
      ]),
    ).toBe(false);
  });
});
