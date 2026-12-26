import { describe, expect, it } from 'vitest';
import type { Puzzle } from './board';
import { countSolutions } from './solver';

function createPuzzle(
  treeIdxs: readonly number[],
  rowCounts: readonly number[],
  colCounts: readonly number[],
): Puzzle {
  return { size: 6, treeIdxs, lineCounts: [...rowCounts, ...colCounts] };
}

describe('countSolutions', () => {
  it('finds the one solution of a puzzle', () => {
    // Tree in the corner, tent to its right.
    const puzzle = createPuzzle([0], [1, 0, 0, 0, 0, 0], [0, 1, 0, 0, 0, 0]);

    expect(countSolutions(puzzle, 2)).toBe(1);
  });

  it('gives 0 when a line cannot get its tents', () => {
    const puzzle = createPuzzle([0], [0, 0, 0, 0, 0, 1], [0, 1, 0, 0, 0, 0]);

    expect(countSolutions(puzzle, 2)).toBe(0);
  });

  it('gives 0 when the counts fit but the pairing does not', () => {
    // Both tents must be next to the first tree. The last tree gets no tent.
    const puzzle = createPuzzle(
      [2, 34],
      [2, 0, 0, 0, 0, 0],
      [0, 1, 0, 1, 0, 0],
    );

    expect(countSolutions(puzzle, 2)).toBe(0);
  });

  /** Two trees in the second row. The first and the third row need one tent each. */
  const TWO_SOLUTIONS = createPuzzle(
    [7, 10],
    [1, 0, 1, 0, 0, 0],
    [0, 1, 0, 0, 1, 0],
  );

  it('finds two solutions', () => {
    // One tent above and one tent below, in two orders.
    expect(countSolutions(TWO_SOLUTIONS, 10)).toBe(2);
  });

  it('stops at the limit', () => {
    expect(countSolutions(TWO_SOLUTIONS, 1)).toBe(1);
  });
});
