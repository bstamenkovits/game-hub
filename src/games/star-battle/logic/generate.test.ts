import { describe, expect, it } from 'vitest';
import { SIZES, STAR_COUNTS, isRegionMapValid } from './board';
import { generatePuzzle } from './generate';
import { LEVELS, LEVEL_TECHNIQUES, type PuzzleRequest } from './levels';
import { solveByLogic } from './logicSolver';
import { PUZZLE_FIXTURES } from './puzzleFixtures';
import { findSolutions } from './solver';

const SEEDS = [1, 2024];

/** The combinations that generate fast. The fixtures cover the slow ones. */
const FAST_REQUESTS: readonly PuzzleRequest[] = (
  [
    [6, 1],
    [8, 1],
    [10, 2],
  ] as const
).flatMap(([size, starCount]) =>
  LEVELS.map((level) => ({ size, starCount, level })),
);

function expectValidPuzzle(
  request: PuzzleRequest,
  regions: readonly number[],
): void {
  const { size, starCount, level } = request;
  const puzzle = { size, starCount, regions };
  expect(isRegionMapValid(regions, size)).toBe(true);
  const result = findSolutions(size, starCount, regions, {
    maxSolutions: 2,
    maxSteps: 1_000_000,
  });
  expect(result.isComplete).toBe(true);
  expect(result.solutions).toHaveLength(1);
  expect(solveByLogic(puzzle, LEVEL_TECHNIQUES[level])).not.toBeNull();
  const lowerLevel = LEVELS[LEVELS.indexOf(level) - 1];
  if (lowerLevel !== undefined) {
    expect(solveByLogic(puzzle, LEVEL_TECHNIQUES[lowerLevel])).toBeNull();
  }
}

describe('generatePuzzle', () => {
  describe.each(FAST_REQUESTS)(
    '$size x $size, $starCount star, $level',
    (request) => {
      it.each(SEEDS)(
        'gives one solution and the correct level for seed %i',
        (seed) => {
          const puzzle = generatePuzzle(request, seed);

          expect(puzzle).toMatchObject(request);
          expectValidPuzzle(request, puzzle.regions);
        },
      );
    },
  );

  it('gives the same puzzle for the same seed', () => {
    const request = { size: 8, starCount: 1, level: 'medium' } as const;

    expect(generatePuzzle(request, 7)).toEqual(generatePuzzle(request, 7));
    expect(generatePuzzle(request, 7)).not.toEqual(generatePuzzle(request, 8));
  });

  it('throws for a star count that the size does not allow', () => {
    expect(() =>
      generatePuzzle({ size: 8, starCount: 2, level: 'easy' }, 1),
    ).toThrow(RangeError);
  });
});

describe('puzzle fixtures', () => {
  it('cover every allowed combination', () => {
    // 4 sizes with 1 star and 2 sizes with 2 stars, for 3 levels.
    expect(PUZZLE_FIXTURES).toHaveLength(18);
    expect(SIZES).toHaveLength(4);
    expect(STAR_COUNTS).toHaveLength(2);
  });

  it.each(PUZZLE_FIXTURES)(
    'are valid: $puzzle.size x $puzzle.size, $puzzle.starCount star, $puzzle.level',
    ({ puzzle }) => {
      expectValidPuzzle(puzzle, puzzle.regions);
    },
  );
});
