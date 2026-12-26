import { describe, expect, it } from 'vitest';
import type { Puzzle, Size } from './board';
import { countSolutions } from './solver';

/** Aquariums of 2 x `height` cells. */
function createBlockAquariumIdxs(size: Size, height: number): number[] {
  const blockColCount = size / 2;
  return Array.from({ length: size * size }, (_, cellIdx) => {
    const rowIdx = Math.floor(cellIdx / size);
    const colIdx = cellIdx % size;
    return Math.floor(rowIdx / height) * blockColCount + Math.floor(colIdx / 2);
  });
}

/** Three aquariums, each two full columns wide. */
const COLUMN_IDXS = createBlockAquariumIdxs(6, 6);

describe('countSolutions', () => {
  it('gives 1 for a puzzle with one solution', () => {
    const puzzle: Puzzle = {
      size: 6,
      aquariumIdxs: COLUMN_IDXS,
      clues: [0, 0, 0, 2, 4, 6, 1, 1, 2, 2, 3, 3],
    };

    expect(countSolutions(puzzle, 5)).toBe(1);
  });

  it('gives 0 when the clues contradict each other', () => {
    const puzzle: Puzzle = {
      size: 6,
      aquariumIdxs: COLUMN_IDXS,
      clues: [0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0],
    };

    expect(countSolutions(puzzle, 5)).toBe(0);
  });

  /** Two rows of three aquariums. One is full in each block row. */
  const SWAP_PUZZLE: Puzzle = {
    size: 6,
    aquariumIdxs: createBlockAquariumIdxs(6, 3),
    clues: [2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 0, 0],
  };

  it('counts all solutions', () => {
    // The two full aquariums are top left + bottom middle, or top middle + bottom left.
    expect(countSolutions(SWAP_PUZZLE, 5)).toBe(2);
  });

  it('stops at the limit', () => {
    expect(countSolutions(SWAP_PUZZLE, 1)).toBe(1);
  });

  it('solves a 12x12 puzzle', () => {
    // Blocks of 2 x 3. Block (blockRow, blockCol) is full when blockCol <= blockRow.
    const puzzle: Puzzle = {
      size: 12,
      aquariumIdxs: createBlockAquariumIdxs(12, 3),
      clues: [
        ...[2, 2, 2, 4, 4, 4, 6, 6, 6, 8, 8, 8],
        ...[12, 12, 9, 9, 6, 6, 3, 3, 0, 0, 0, 0],
      ],
    };

    expect(countSolutions(puzzle, 2)).toBe(1);
  });
});
