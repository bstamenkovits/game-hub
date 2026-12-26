import { describe, expect, it } from 'vitest';
import { createLevelMarks, getAquariums } from './aquariums';
import { SIZES, getCellCount, type Size } from './board';
import { isBoardSolved } from './checks';
import {
  LEVELS,
  LEVEL_TECHNIQUES,
  MAX_ATTEMPTS,
  generatePuzzle,
  type Level,
} from './generate';
import { createPuzzleGeometry, isSolvableByLogic } from './logicSolver';
import { countSolutions } from './solver';

const SEEDS: readonly number[] = [1, 2024];

const LOWER_LEVEL: Readonly<Record<Level, Level | null>> = {
  easy: null,
  medium: 'easy',
  hard: 'medium',
};

/** True when every cell can be reached from the first cell through shared edges. */
function isConnected(cellIdxs: readonly number[], size: Size): boolean {
  const openIdxs = new Set(cellIdxs.slice(1));
  const queue = cellIdxs.slice(0, 1);
  for (const cellIdx of queue) {
    const colIdx = cellIdx % size;
    const neighborIdxs = [
      cellIdx - size,
      cellIdx + size,
      ...(colIdx > 0 ? [cellIdx - 1] : []),
      ...(colIdx < size - 1 ? [cellIdx + 1] : []),
    ];
    for (const neighborIdx of neighborIdxs) {
      if (openIdxs.delete(neighborIdx)) queue.push(neighborIdx);
    }
  }
  return openIdxs.size === 0;
}

describe('generatePuzzle', () => {
  describe.each(SIZES)('size %i', (size) => {
    describe.each(LEVELS)('level %s', (level) => {
      it.each(SEEDS)('creates a puzzle with one solution, seed %i', (seed) => {
        const { puzzle, solution } = generatePuzzle(size, level, seed);

        expect(puzzle.size).toBe(size);
        expect(puzzle.clues).toHaveLength(2 * size);
        expect(isBoardSolved(puzzle, createLevelMarks(puzzle, solution))).toBe(
          true,
        );
        expect(countSolutions(puzzle, 2)).toBe(1);
      });

      it.each(SEEDS)('creates connected aquariums, seed %i', (seed) => {
        const { puzzle, solution } = generatePuzzle(size, level, seed);
        const aquariums = getAquariums(puzzle);

        expect(puzzle.aquariumIdxs).toHaveLength(getCellCount(size));
        expect(solution).toHaveLength(aquariums.length);
        // No gaps in the numbers: every aquarium has cells.
        expect(new Set(puzzle.aquariumIdxs).size).toBe(aquariums.length);
        for (const { cellIdxs } of aquariums) {
          expect(cellIdxs.length).toBeGreaterThanOrEqual(2);
          expect(isConnected(cellIdxs, size)).toBe(true);
        }
      });

      // Measured: no result for these seeds is a fallback after MAX_ATTEMPTS.
      it.each(SEEDS)("needs the level's own technique, seed %i", (seed) => {
        const lowerLevel = LOWER_LEVEL[level];
        const geometry = createPuzzleGeometry(
          generatePuzzle(size, level, seed).puzzle,
        );

        expect(isSolvableByLogic(geometry, LEVEL_TECHNIQUES[level])).toBe(true);
        if (lowerLevel !== null) {
          expect(
            isSolvableByLogic(geometry, LEVEL_TECHNIQUES[lowerLevel]),
          ).toBe(false);
        }
      });
    });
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

  // The slowest seeds of 60 measured seeds per size and level.
  it.each([
    [6, 'hard', 229652],
    [12, 'easy', 190057],
  ] as const)(
    'generates size %i %s in under 500 ms, without a fallback (seed %i)',
    (size, level, seed) => {
      const start = performance.now();
      const { attemptCount } = generatePuzzle(size, level, seed);

      expect(performance.now() - start).toBeLessThan(500);
      expect(attemptCount).toBeLessThan(MAX_ATTEMPTS);
    },
  );
});
