import { getAquariums } from './aquariums';
import { getLineIdxs, getRowIdx, type Puzzle } from './board';

/**
 * Counts solutions by backtracking on the water level of each aquarium.
 * Does not use `logicSolver.ts`, so the tests can check the logic solver against it.
 */

/** One row of an aquarium: how many cells it has in each line. */
interface AquariumRow {
  readonly lineCounts: readonly { lineIdx: number; cellCount: number }[];
}

/** Working data per line. Changed in place, local to one call. */
interface LineTotals {
  readonly waterCounts: number[];
  readonly undecidedCounts: number[];
}

/** The rows of each aquarium, bottom row first. */
function createAquariumRows(
  puzzle: Puzzle,
): readonly (readonly AquariumRow[])[] {
  const lineIdxs = getLineIdxs(puzzle.size);
  return getAquariums(puzzle).map(({ topRowIdx, height, cellIdxs }) =>
    Array.from({ length: height }, (_, rowFromBottom) => {
      const rowIdx = topRowIdx + height - 1 - rowFromBottom;
      const rowCells = cellIdxs.filter(
        (cellIdx) => getRowIdx(cellIdx, puzzle.size) === rowIdx,
      );
      const lineCounts = lineIdxs.flatMap((line, lineIdx) => {
        const cellCount = rowCells.filter((cellIdx) =>
          line.includes(cellIdx),
        ).length;
        return cellCount > 0 ? [{ lineIdx, cellCount }] : [];
      });
      return { lineCounts };
    }),
  );
}

function addToCounts(counts: number[], row: AquariumRow, sign: 1 | -1): void {
  for (const { lineIdx, cellCount } of row.lineCounts) {
    counts[lineIdx] = (counts[lineIdx] ?? 0) + sign * cellCount;
  }
}

/** False when a line has too much water, or cannot reach its clue. */
function canReachClues(totals: LineTotals, clues: readonly number[]): boolean {
  return clues.every((clue, lineIdx) => {
    const waterCount = totals.waterCounts[lineIdx] ?? 0;
    const undecidedCount = totals.undecidedCounts[lineIdx] ?? 0;
    return waterCount <= clue && waterCount + undecidedCount >= clue;
  });
}

function countFrom(
  aquariumIdx: number,
  aquariumRows: readonly (readonly AquariumRow[])[],
  totals: LineTotals,
  clues: readonly number[],
  limit: number,
): number {
  if (!canReachClues(totals, clues)) {
    return 0;
  }
  const rows = aquariumRows[aquariumIdx];
  if (rows === undefined) {
    return 1;
  }
  for (const row of rows) {
    addToCounts(totals.undecidedCounts, row, -1);
  }
  let solutionCount = countFrom(
    aquariumIdx + 1,
    aquariumRows,
    totals,
    clues,
    limit,
  );
  // Raise the water level one row at a time.
  let filledRowCount = 0;
  for (const row of rows) {
    if (solutionCount >= limit) break;
    addToCounts(totals.waterCounts, row, 1);
    filledRowCount++;
    solutionCount += countFrom(
      aquariumIdx + 1,
      aquariumRows,
      totals,
      clues,
      limit - solutionCount,
    );
  }
  for (const row of rows.slice(0, filledRowCount)) {
    addToCounts(totals.waterCounts, row, -1);
  }
  for (const row of rows) {
    addToCounts(totals.undecidedCounts, row, 1);
  }
  return solutionCount;
}

/** Number of solutions of `puzzle`. Stops at `limit`. */
export function countSolutions(puzzle: Puzzle, limit: number): number {
  const lineCount = puzzle.clues.length;
  return countFrom(
    0,
    createAquariumRows(puzzle),
    {
      waterCounts: new Array<number>(lineCount).fill(0),
      undecidedCounts: new Array<number>(lineCount).fill(puzzle.size),
    },
    puzzle.clues,
    limit,
  );
}
