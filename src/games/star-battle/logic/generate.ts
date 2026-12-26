import {
  getCellCount,
  getSideNeighborIdxs,
  isStarCountAllowed,
  type Puzzle,
  type RegionMap,
  type Size,
  type StarCount,
} from './board';
import {
  LEVELS,
  LEVEL_TECHNIQUES,
  type GeneratedPuzzle,
  type Level,
  type PuzzleRequest,
} from './levels';
import { runLogic, solveByLogic, type Technique } from './logicSolver';
import { getRandomInt, shuffle } from './rng';
import { createSolverTables, createWorkBoard, toCellIdxs } from './workBoard';

/**
 * Puzzle generator. Places the stars first, grows the regions around them, then moves cells
 * between regions until the logic solver of the level solves the puzzle.
 */

/** Restart with new stars after this number of moves in a row without a better score. */
const MAX_STALE_MOVES = 150;

/** Holds the RNG state during one generation. Only the generator changes it. */
interface RandomSource {
  state: number;
}

function drawInt(random: RandomSource, max: number): number {
  const step = getRandomInt(random.state, max);
  random.state = step.state;
  return step.value;
}

function drawItem<T>(random: RandomSource, items: readonly T[]): T | undefined {
  return items.length === 0 ? undefined : items[drawInt(random, items.length)];
}

function drawOrder<T>(random: RandomSource, items: readonly T[]): readonly T[] {
  const step = shuffle(random.state, items);
  random.state = step.state;
  return step.value;
}

/** Fills the rows from top to bottom. Returns null when a row has no place for its stars. */
function tryPlaceStars(
  random: RandomSource,
  size: Size,
  starCount: StarCount,
): readonly number[] | null {
  const colIdxs = Array.from({ length: size }, (_, i) => i);
  const colStarCounts = colIdxs.map(() => 0);
  const starIdxs: number[] = [];
  let previousColIdxs: readonly number[] = [];
  for (let rowIdx = 0; rowIdx < size; rowIdx++) {
    const rowColIdxs: number[] = [];
    for (const colIdx of drawOrder(random, colIdxs)) {
      const isBlocked = [...previousColIdxs, ...rowColIdxs].some(
        (otherColIdx) => Math.abs(otherColIdx - colIdx) <= 1,
      );
      if (
        !isBlocked &&
        rowColIdxs.length < starCount &&
        (colStarCounts[colIdx] ?? 0) < starCount
      ) {
        rowColIdxs.push(colIdx);
        colStarCounts[colIdx] = (colStarCounts[colIdx] ?? 0) + 1;
        starIdxs.push(rowIdx * size + colIdx);
      }
    }
    if (rowColIdxs.length < starCount) return null;
    previousColIdxs = rowColIdxs;
  }
  return starIdxs;
}

/** Marks a cell that has no region yet. */
const NO_REGION = -1;

/**
 * Finds a random shortest path from a star to the nearest star without a region. The path uses
 * only cells without a region. Returns null when there is no such star.
 */
function findPathToNextStar(
  random: RandomSource,
  size: Size,
  regions: readonly number[],
  starIdxs: ReadonlySet<number>,
  startIdx: number,
): readonly number[] | null {
  const previousIdxs = new Map<number, number | null>([[startIdx, null]]);
  const queue = [startIdx];
  for (const cellIdx of queue) {
    if (cellIdx !== startIdx && starIdxs.has(cellIdx)) {
      const path: number[] = [];
      for (
        let pathIdx: number | null = cellIdx;
        pathIdx !== null;
        pathIdx = previousIdxs.get(pathIdx) ?? null
      ) {
        path.push(pathIdx);
      }
      return path;
    }
    for (const neighborIdx of drawOrder(
      random,
      getSideNeighborIdxs(cellIdx, size),
    )) {
      if (
        regions[neighborIdx] === NO_REGION &&
        !previousIdxs.has(neighborIdx)
      ) {
        previousIdxs.set(neighborIdx, cellIdx);
        queue.push(neighborIdx);
      }
    }
  }
  return null;
}

/** Gives each region its stars and, for 2 stars, a path between them. Returns null when a star has no partner. */
function trySeedRegions(
  random: RandomSource,
  size: Size,
  starCount: StarCount,
  starIdxs: readonly number[],
): number[] | null {
  const regions = new Array<number>(getCellCount(size)).fill(NO_REGION);
  const starIdxSet = new Set(starIdxs);
  let regionIdx = 0;
  for (const starIdx of drawOrder(random, starIdxs)) {
    if (regions[starIdx] !== NO_REGION) continue;
    const seedIdxs =
      starCount === 1
        ? [starIdx]
        : findPathToNextStar(random, size, regions, starIdxSet, starIdx);
    if (seedIdxs === null) return null;
    for (const seedIdx of seedIdxs) {
      regions[seedIdx] = regionIdx;
    }
    regionIdx++;
  }
  return regions;
}

/** Adds random border cells to the regions, in place, until each cell has a region. */
function growRegions(
  random: RandomSource,
  size: Size,
  regions: number[],
): void {
  for (;;) {
    const growthOptions = regions.flatMap((regionIdx, cellIdx) =>
      regionIdx === NO_REGION
        ? getSideNeighborIdxs(cellIdx, size).flatMap((neighborIdx) => {
            const neighborRegionIdx = regions[neighborIdx] ?? NO_REGION;
            return neighborRegionIdx === NO_REGION
              ? []
              : [{ cellIdx, regionIdx: neighborRegionIdx }];
          })
        : [],
    );
    const growth = drawItem(random, growthOptions);
    if (growth === undefined) return;
    regions[growth.cellIdx] = growth.regionIdx;
  }
}

/** True when the region of a cell stays connected and not empty without the cell. */
function canLeaveRegion(
  size: Size,
  regions: readonly number[],
  cellIdx: number,
): boolean {
  const regionIdx = regions[cellIdx];
  const isInRegion = (otherIdx: number): boolean =>
    otherIdx !== cellIdx && regions[otherIdx] === regionIdx;
  const [startIdx, ...otherIdxs] = getSideNeighborIdxs(cellIdx, size).filter(
    isInRegion,
  );
  if (startIdx === undefined) return false;
  const reachedIdxs = new Set([startIdx]);
  for (const reachedIdx of reachedIdxs) {
    for (const neighborIdx of getSideNeighborIdxs(reachedIdx, size)) {
      if (isInRegion(neighborIdx)) reachedIdxs.add(neighborIdx);
    }
  }
  return otherIdxs.every((otherIdx) => reachedIdxs.has(otherIdx));
}

/** The cells that the techniques leave open. An empty list means that the puzzle is solved. */
function findUnsolvedIdxs(
  puzzle: Puzzle,
  techniques: readonly Technique[],
): readonly number[] {
  const tables = createSolverTables(puzzle.size, puzzle.regions);
  const work = createWorkBoard(puzzle.size, puzzle.starCount);
  runLogic(tables, work, techniques);
  return toCellIdxs(work.open);
}

/**
 * Moves cells between neighbor regions, in place, until the techniques solve the puzzle. Never
 * moves a star, so the star placement stays a solution. Returns false when the search is stuck.
 */
function improveRegions(
  random: RandomSource,
  { size, starCount, level }: PuzzleRequest,
  regions: number[],
  starIdxs: ReadonlySet<number>,
): boolean {
  const techniques = LEVEL_TECHNIQUES[level];
  let unsolvedIdxs = findUnsolvedIdxs({ size, starCount, regions }, techniques);
  let staleMoveCount = 0;
  while (unsolvedIdxs.length > 0) {
    staleMoveCount++;
    if (staleMoveCount > MAX_STALE_MOVES) return false;
    // A move of an unsolved cell is the most likely to help.
    const cellIdx = drawItem(random, unsolvedIdxs);
    if (cellIdx === undefined || starIdxs.has(cellIdx)) continue;
    const oldRegionIdx = regions[cellIdx] ?? NO_REGION;
    const newRegionIdx = drawItem(
      random,
      getSideNeighborIdxs(cellIdx, size)
        .map((neighborIdx) => regions[neighborIdx] ?? NO_REGION)
        .filter((regionIdx) => regionIdx !== oldRegionIdx),
    );
    if (newRegionIdx === undefined || !canLeaveRegion(size, regions, cellIdx)) {
      continue;
    }
    regions[cellIdx] = newRegionIdx;
    const nextUnsolvedIdxs = findUnsolvedIdxs(
      { size, starCount, regions },
      techniques,
    );
    if (nextUnsolvedIdxs.length > unsolvedIdxs.length) {
      regions[cellIdx] = oldRegionIdx;
      continue;
    }
    if (nextUnsolvedIdxs.length < unsolvedIdxs.length) {
      staleMoveCount = 0;
    }
    unsolvedIdxs = nextUnsolvedIdxs;
  }
  return true;
}

/** True when the level below cannot solve the puzzle. Always true for Easy. */
function needsLevelTechnique(puzzle: Puzzle, level: Level): boolean {
  const lowerLevel = LEVELS[LEVELS.indexOf(level) - 1];
  return (
    lowerLevel === undefined ||
    solveByLogic(puzzle, LEVEL_TECHNIQUES[lowerLevel]) === null
  );
}

function tryGenerate(
  random: RandomSource,
  request: PuzzleRequest,
): RegionMap | null {
  const { size, starCount, level } = request;
  const starIdxs = tryPlaceStars(random, size, starCount);
  if (starIdxs === null) return null;
  const regions = trySeedRegions(random, size, starCount, starIdxs);
  if (regions === null) return null;
  growRegions(random, size, regions);
  if (!improveRegions(random, request, regions, new Set(starIdxs))) return null;
  const puzzle = { size, starCount, regions };
  return solveByLogic(puzzle, LEVEL_TECHNIQUES[level]) !== null &&
    needsLevelTechnique(puzzle, level)
    ? regions
    : null;
}

/**
 * Generates a puzzle with one solution that needs the techniques of its level. The same seed
 * gives the same puzzle. Tries until a puzzle is found, so run it in a worker.
 */
export function generatePuzzle(
  request: PuzzleRequest,
  seed: number,
): GeneratedPuzzle {
  const { size, starCount, level } = request;
  if (!isStarCountAllowed(size, starCount)) {
    throw new RangeError(
      `Unsupported star count ${String(starCount)} for size ${String(size)}`,
    );
  }
  const random: RandomSource = { state: seed };
  for (;;) {
    const regions = tryGenerate(random, request);
    if (regions !== null) return { size, starCount, level, regions };
  }
}
