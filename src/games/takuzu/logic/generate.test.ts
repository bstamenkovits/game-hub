import { describe, expect, it } from 'vitest';
import { SIZES, getCellCount, type Grid, type Size } from './board';
import { isBoardSolved } from './checks';
import {
  LEVELS,
  LEVEL_TECHNIQUES,
  MAX_ATTEMPTS,
  generatePuzzle,
  type Level,
} from './generate';
import { isSolvableByLogic } from './logicSolver';
import { countSolutions } from './solver';

const SEEDS: readonly number[] = [1, 2024];

const LOWER_LEVEL: Readonly<Record<Level, Level | null>> = {
  easy: null,
  medium: 'easy',
  hard: 'medium',
};

function isValidSolution(grid: Grid, size: Size): boolean {
  return grid.length === getCellCount(size) && isBoardSolved(grid, size);
}

describe('generatePuzzle', () => {
  describe.each(SIZES)('size %i', (size) => {
    describe.each(LEVELS)('level %s', (level) => {
      it.each(SEEDS)('creates a valid puzzle for seed %i', (seed) => {
        const { givens, solution } = generatePuzzle(size, level, seed);

        expect(isValidSolution(solution, size)).toBe(true);
        expect(givens).toHaveLength(getCellCount(size));
        givens.forEach((cell, cellIdx) => {
          if (cell !== null) {
            expect(cell).toBe(solution[cellIdx]);
          }
        });
        expect(countSolutions(givens, size, 2)).toBe(1);
        expect(isSolvableByLogic(givens, size, LEVEL_TECHNIQUES[level])).toBe(
          true,
        );
      });

      // Measured: no result for these seeds is a fallback after MAX_ATTEMPTS.
      it.each(SEEDS)("needs the level's own technique for seed %i", (seed) => {
        const lowerLevel = LOWER_LEVEL[level];
        const { givens } = generatePuzzle(size, level, seed);

        if (lowerLevel !== null) {
          expect(
            isSolvableByLogic(givens, size, LEVEL_TECHNIQUES[lowerLevel]),
          ).toBe(false);
        }
      });
    });
  });

  it('allows 20 attempts', () => {
    expect(MAX_ATTEMPTS).toBe(20);
  });

  it('gives the same puzzle for the same seed', () => {
    expect(generatePuzzle(8, 'medium', 77)).toEqual(
      generatePuzzle(8, 'medium', 77),
    );
  });

  it('gives a different puzzle for a different seed', () => {
    expect(generatePuzzle(8, 'medium', 77).givens).not.toEqual(
      generatePuzzle(8, 'medium', 78).givens,
    );
  });

  it('returns a new RNG state', () => {
    expect(generatePuzzle(6, 'easy', 5).rngState).not.toBe(5);
  });

  it.each(SEEDS)('generates 14x14 Hard in under 500 ms (seed %i)', (seed) => {
    const start = performance.now();
    generatePuzzle(14, 'hard', seed);

    expect(performance.now() - start).toBeLessThan(500);
  });
});
