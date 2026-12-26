import { describe, expect, it } from 'vitest';
import { SIZES, TENT_COUNTS } from './board';
import { isBoardSolved } from './checks';
import {
  LEVELS,
  LEVEL_TECHNIQUES,
  MAX_ATTEMPTS,
  generatePuzzle,
  type Level,
} from './generate';
import { isSolvableByLogic, solveByLogic } from './logicSolver';
import { countSolutions } from './solver';

const SEEDS: readonly number[] = [1, 2024];

/** Measured: the 6x6 Hard seed from 1 to 150 that takes the longest. */
const SLOW_SEED = 77;

const LOWER_LEVEL: Readonly<Record<Level, Level | null>> = {
  easy: null,
  medium: 'easy',
  hard: 'medium',
};

describe('generatePuzzle', () => {
  describe.each(SIZES)('size %i', (size) => {
    describe.each(LEVELS)('level %s', (level) => {
      it.each(SEEDS)('creates a valid puzzle for seed %i', (seed) => {
        const { puzzle, tents } = generatePuzzle(size, level, seed);

        expect(puzzle.size).toBe(size);
        expect(puzzle.treeIdxs).toHaveLength(TENT_COUNTS[size]);
        expect(
          [...puzzle.treeIdxs].sort((left, right) => left - right),
        ).toEqual(puzzle.treeIdxs);
        expect(
          puzzle.treeIdxs.every((treeIdx) => tents[treeIdx] === null),
        ).toBe(true);
        expect(isBoardSolved(puzzle, tents)).toBe(true);
        expect(countSolutions(puzzle, 2)).toBe(1);
      });

      it.each(SEEDS)('has the level for seed %i', (seed) => {
        const lowerLevel = LOWER_LEVEL[level];
        const { puzzle, tents } = generatePuzzle(size, level, seed);
        const solution = solveByLogic(puzzle, LEVEL_TECHNIQUES[level]);

        expect(solution?.map((value) => value === 'tent')).toEqual(
          tents.map((value) => value === 'tent'),
        );
        if (lowerLevel !== null) {
          expect(isSolvableByLogic(puzzle, LEVEL_TECHNIQUES[lowerLevel])).toBe(
            false,
          );
        }
      });
    });
  });

  it('allows 5000 attempts', () => {
    expect(MAX_ATTEMPTS).toBe(5000);
  });

  it('gives the same puzzle for the same seed', () => {
    expect(generatePuzzle(8, 'medium', 77)).toEqual(
      generatePuzzle(8, 'medium', 77),
    );
  });

  it('gives a different puzzle for a different seed', () => {
    expect(generatePuzzle(8, 'medium', 77).puzzle).not.toEqual(
      generatePuzzle(8, 'medium', 78).puzzle,
    );
  });

  it('returns a new RNG state', () => {
    expect(generatePuzzle(6, 'easy', 5).rngState).not.toBe(5);
  });

  it.each([
    [12, 1],
    [12, 2024],
    [6, 1],
    [6, 2024],
    [6, SLOW_SEED],
  ] as const)(
    'generates size %i Hard in under 500 ms (seed %i)',
    (size, seed) => {
      const start = performance.now();
      generatePuzzle(size, 'hard', seed);

      expect(performance.now() - start).toBeLessThan(500);
    },
  );
});
