import { describe, expect, it } from 'vitest';
import type { Grid } from './board';
import {
  generatePuzzle,
  LEVEL_GIVENS,
  LEVEL_TECHNIQUES,
  type Level,
} from './generate';
import { isSolvableByLogic } from './logicSolver';
import { countSolutions } from './solver';

const LEVELS: readonly Level[] = ['easy', 'medium', 'hard'];
const SEEDS: readonly number[] = [1, 2024];

function isValidFullGrid(grid: Grid): boolean {
  return (
    grid.length === 81 && !grid.includes(0) && countSolutions(grid, 2) === 1
  );
}

function countGivens(grid: Grid): number {
  return grid.filter((cell) => cell !== 0).length;
}

describe('generatePuzzle', () => {
  describe.each(LEVELS)('level %s', (level) => {
    it.each(SEEDS)('creates a valid puzzle for seed %i', (seed) => {
      const { givens, solution } = generatePuzzle(level, seed);

      expect(isValidFullGrid(solution)).toBe(true);
      expect(givens).toHaveLength(81);
      givens.forEach((cell, cellIdx) => {
        if (cell !== 0) {
          expect(cell).toBe(solution[cellIdx]);
        }
      });
      expect(countGivens(givens)).toBeGreaterThanOrEqual(LEVEL_GIVENS[level]);
      expect(countSolutions(givens, 2)).toBe(1);
    });

    it.each(SEEDS)('creates a puzzle solvable by logic for seed %i', (seed) => {
      const { givens } = generatePuzzle(level, seed);

      expect(isSolvableByLogic(givens, LEVEL_TECHNIQUES[level])).toBe(true);
    });
  });

  it.each(['easy', 'medium'] as const)(
    'reaches the exact target count for %s',
    (level) => {
      for (const seed of SEEDS) {
        expect(countGivens(generatePuzzle(level, seed).givens)).toBe(
          LEVEL_GIVENS[level],
        );
      }
    },
  );

  it('gives the same puzzle for the same seed', () => {
    expect(generatePuzzle('medium', 77)).toEqual(generatePuzzle('medium', 77));
  });

  it('gives a different puzzle for a different seed', () => {
    expect(generatePuzzle('medium', 77).givens).not.toEqual(
      generatePuzzle('medium', 78).givens,
    );
  });

  it('returns a new RNG state', () => {
    expect(generatePuzzle('easy', 5).rngState).not.toBe(5);
  });

  it('generates Hard for a fixed seed in under 500 ms', () => {
    const start = performance.now();
    generatePuzzle('hard', 2024);

    expect(performance.now() - start).toBeLessThan(500);
  });
});
