import { type RegionMap, type Size, type StarCount } from './board';
import {
  copyWorkBoard,
  countCommonCells,
  createSolverTables,
  createWorkBoard,
  excludeCells,
  getCommonCells,
  placeStar,
  toCellIdxs,
  type SolverTables,
  type WorkBoard,
} from './workBoard';

/** Exact solver. Finds solutions by search, without the limits of the logic techniques. */

export interface SearchLimits {
  /** Stop after this number of solutions. */
  readonly maxSolutions: number;
  /** Stop after this number of search steps. */
  readonly maxSteps: number;
}

export interface SearchResult {
  /** The star cells of each solution, ascending. */
  readonly solutions: readonly (readonly number[])[];
  /** True when the search looked at every case, so `solutions` holds all solutions. */
  readonly isComplete: boolean;
}

function placeStarAndExclude(
  tables: SolverTables,
  work: WorkBoard,
  cellIdx: number,
): void {
  placeStar(tables, work, cellIdx);
  const touching = tables.touchingMasks[cellIdx];
  if (touching !== undefined) excludeCells(work, touching);
}

/** Closes full units and fills units with no choice, in place. Returns false for a contradiction. */
function propagate(tables: SolverTables, work: WorkBoard): boolean {
  let hasProgress = true;
  while (hasProgress) {
    hasProgress = false;
    for (const [unitIdx, unitMask] of tables.unitMasks.entries()) {
      const missingCount = work.missing[unitIdx] ?? 0;
      const openCount = countCommonCells(unitMask, work.open);
      if (missingCount < 0 || openCount < missingCount) return false;
      if (openCount === 0) continue;
      if (missingCount === 0) {
        excludeCells(work, unitMask);
        hasProgress = true;
      } else if (openCount === missingCount) {
        const cellIdx = toCellIdxs(getCommonCells(unitMask, work.open))[0];
        if (cellIdx !== undefined) placeStarAndExclude(tables, work, cellIdx);
        hasProgress = true;
      }
    }
  }
  return true;
}

/** The open cells of the unfinished unit with the fewest spare cells. Empty when all units are done. */
function findBranchIdxs(
  tables: SolverTables,
  work: WorkBoard,
): readonly number[] {
  let bestUnitMask = null;
  let bestSpareCount = Infinity;
  for (const [unitIdx, unitMask] of tables.unitMasks.entries()) {
    const missingCount = work.missing[unitIdx] ?? 0;
    const spareCount = countCommonCells(unitMask, work.open) - missingCount;
    if (missingCount > 0 && spareCount < bestSpareCount) {
      bestSpareCount = spareCount;
      bestUnitMask = unitMask;
    }
  }
  return bestUnitMask === null
    ? []
    : toCellIdxs(getCommonCells(bestUnitMask, work.open));
}

/**
 * Searches for solutions. `regions: null` searches for star placements that satisfy only the
 * row, column and touch rules.
 */
export function findSolutions(
  size: Size,
  starCount: StarCount,
  regions: RegionMap | null,
  limits: SearchLimits,
): SearchResult {
  const tables = createSolverTables(size, regions);
  const solutions: (readonly number[])[] = [];
  let stepCount = 0;

  /** Returns false when a limit stops the search. */
  const search = (work: WorkBoard): boolean => {
    stepCount++;
    if (stepCount > limits.maxSteps) return false;
    if (!propagate(tables, work)) return true;
    const branchIdxs = findBranchIdxs(tables, work);
    if (branchIdxs.length === 0) {
      solutions.push(toCellIdxs(work.stars));
      return solutions.length < limits.maxSolutions;
    }
    // Each branch excludes the cells of the earlier branches, so no solution repeats.
    for (const cellIdx of branchIdxs) {
      const branch = copyWorkBoard(work);
      placeStarAndExclude(tables, branch, cellIdx);
      if (!search(branch)) return false;
      const wordIdx = cellIdx >> 5;
      work.open[wordIdx] = (work.open[wordIdx] ?? 0) & ~(1 << (cellIdx & 31));
    }
    return true;
  };

  const isComplete = search(createWorkBoard(size, starCount));
  return { solutions, isComplete };
}
