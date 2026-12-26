import { describe, expect, it } from 'vitest';
import { PUZZLE_FIXTURES } from './puzzleFixtures';
import { findSolutions } from './solver';

const LIMITS = { maxSolutions: 10, maxSteps: 1_000_000 };

describe('findSolutions', () => {
  it.each(PUZZLE_FIXTURES)(
    'finds the only solution of $puzzle.size x $puzzle.size, $puzzle.starCount star, $puzzle.level',
    ({ puzzle, solution }) => {
      const result = findSolutions(
        puzzle.size,
        puzzle.starCount,
        puzzle.regions,
        LIMITS,
      );

      expect(result.isComplete).toBe(true);
      expect(result.solutions).toEqual([
        solution.flatMap((cell, cellIdx) => (cell === 'star' ? [cellIdx] : [])),
      ]);
    },
  );

  it('proves that 6x6 has no 2-star placement', () => {
    expect(findSolutions(6, 2, null, LIMITS)).toEqual({
      solutions: [],
      isComplete: true,
    });
  });

  it('finds the only two 2-star placements for 8x8', () => {
    const result = findSolutions(8, 2, null, LIMITS);

    expect(result.isComplete).toBe(true);
    expect(result.solutions).toHaveLength(2);
  });

  it('is not complete when it stops at the solution limit', () => {
    const result = findSolutions(6, 1, null, { ...LIMITS, maxSolutions: 2 });

    expect(result.isComplete).toBe(false);
    expect(result.solutions).toHaveLength(2);
  });

  it('is not complete when it stops at the step limit', () => {
    const result = findSolutions(12, 2, null, { ...LIMITS, maxSteps: 3 });

    expect(result.isComplete).toBe(false);
  });
});
