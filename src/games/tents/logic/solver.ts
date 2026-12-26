import {
  createEmptyGrid,
  getAdjacentIdxs,
  getCellCount,
  getColIdx,
  getLineIdxs,
  getRowIdx,
  getTouchingIdxs,
  isTree,
  type Cell,
  type Puzzle,
} from './board';
import { isBoardSolved } from './checks';

/**
 * Backtracking solver. Only the tests use it, to check that a puzzle has one solution.
 * It visits the cells next to a tree in row-major order and tries a tent and no tent in each.
 */

/** Working data. Changed in place, local to one call. */
interface SearchState {
  readonly values: Cell[];
  /** Tents that each line still needs, in `getLineIdxs` order. */
  readonly missingCounts: number[];
  /** Candidate cells of each line that the search did not visit yet. */
  readonly candidateCounts: number[];
}

/** Changes an item of `counts` by `delta`. */
function addToCount(counts: number[], lineIdx: number, delta: number): void {
  counts[lineIdx] = (counts[lineIdx] ?? 0) + delta;
}

/** Counts the solutions of `puzzle`, stopping at `limit`. A solution is a set of tents. */
export function countSolutions(puzzle: Puzzle, limit: number): number {
  const { size } = puzzle;
  const candidateIdxs = Array.from(
    { length: getCellCount(size) },
    (_, cellIdx) => cellIdx,
  ).filter(
    (cellIdx) =>
      !isTree(puzzle, cellIdx) &&
      getAdjacentIdxs(cellIdx, size).some((adjacentIdx) =>
        isTree(puzzle, adjacentIdx),
      ),
  );
  const search: SearchState = {
    values: [...createEmptyGrid(size)],
    missingCounts: [...puzzle.lineCounts],
    candidateCounts: getLineIdxs(size).map(
      (line) =>
        line.filter((cellIdx) => candidateIdxs.includes(cellIdx)).length,
    ),
  };

  function canCompleteLine(lineIdx: number): boolean {
    const missingCount = search.missingCounts[lineIdx] ?? 0;
    return (
      missingCount >= 0 &&
      missingCount <= (search.candidateCounts[lineIdx] ?? 0)
    );
  }

  function countFrom(position: number, remainingLimit: number): number {
    const cellIdx = candidateIdxs[position];
    if (cellIdx === undefined) {
      return isBoardSolved(puzzle, search.values) ? 1 : 0;
    }
    const lineIdxs = [
      getRowIdx(cellIdx, size),
      size + getColIdx(cellIdx, size),
    ];
    for (const lineIdx of lineIdxs) {
      addToCount(search.candidateCounts, lineIdx, -1);
    }

    let count = 0;
    const touchesTent = getTouchingIdxs(cellIdx, size).some(
      (touchingIdx) => search.values[touchingIdx] === 'tent',
    );
    if (!touchesTent) {
      search.values[cellIdx] = 'tent';
      for (const lineIdx of lineIdxs) {
        addToCount(search.missingCounts, lineIdx, -1);
      }
      if (lineIdxs.every(canCompleteLine)) {
        count += countFrom(position + 1, remainingLimit);
      }
      search.values[cellIdx] = null;
      for (const lineIdx of lineIdxs) {
        addToCount(search.missingCounts, lineIdx, 1);
      }
    }
    if (count < remainingLimit && lineIdxs.every(canCompleteLine)) {
      count += countFrom(position + 1, remainingLimit - count);
    }

    for (const lineIdx of lineIdxs) {
      addToCount(search.candidateCounts, lineIdx, 1);
    }
    return count;
  }

  return puzzle.lineCounts.every((_, lineIdx) => canCompleteLine(lineIdx))
    ? countFrom(0, limit)
    : 0;
}
