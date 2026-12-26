import { getAquariums, getCellMarks, type AquariumMark } from './aquariums';
import {
  getCellCount,
  getColIdx,
  getLineIdxs,
  getRowIdx,
  type Puzzle,
  type Size,
} from './board';
import { countLineWater } from './checks';
import {
  createPuzzleGeometry,
  isSolvableByLogic,
  type Technique,
} from './logicSolver';
import { getRandomInt, shuffle } from './rng';

export type Level = 'easy' | 'medium' | 'hard';

export const LEVELS: readonly Level[] = ['easy', 'medium', 'hard'];

/** Techniques a player needs at most per level. Each puzzle is solvable with these alone. */
export const LEVEL_TECHNIQUES: Readonly<Record<Level, readonly Technique[]>> = {
  easy: ['finishLine'],
  medium: ['finishLine', 'lineLimit'],
  hard: ['finishLine', 'lineLimit', 'combinations', 'whatIf'],
};

/** The next-lower level. A Medium or Hard puzzle must not be solvable with its techniques. */
const LOWER_LEVEL: Readonly<Record<Level, Level | null>> = {
  easy: null,
  medium: 'easy',
  hard: 'medium',
};

/**
 * Average cells per aquarium, before single cells join a neighbor. Smaller aquariums give
 * harder puzzles. The values keep the number of attempts low for each size and level.
 */
const AVERAGE_AQUARIUM_CELLS: Readonly<
  Record<Size, Readonly<Record<Level, number>>>
> = {
  6: { easy: 5, medium: 5, hard: 3 },
  8: { easy: 6, medium: 5, hard: 4 },
  10: { easy: 7, medium: 6, hard: 5 },
  12: { easy: 8, medium: 6, hard: 5 },
};

/** Maximum number of attempts to get a puzzle that needs its level's own technique. */
export const MAX_ATTEMPTS = 5000;

const NO_AQUARIUM = -1;

export interface GeneratedPuzzle {
  readonly puzzle: Puzzle;
  readonly solution: readonly AquariumMark[];
  readonly rngState: number;
  /** Attempts used, 1 to `MAX_ATTEMPTS`. */
  readonly attemptCount: number;
}

/** The cells that share an edge with a cell. */
function getNeighborIdxs(cellIdx: number, size: Size): number[] {
  const rowIdx = getRowIdx(cellIdx, size);
  const colIdx = getColIdx(cellIdx, size);
  const neighborIdxs: number[] = [];
  if (rowIdx > 0) neighborIdxs.push(cellIdx - size);
  if (rowIdx < size - 1) neighborIdxs.push(cellIdx + size);
  if (colIdx > 0) neighborIdxs.push(cellIdx - 1);
  if (colIdx < size - 1) neighborIdxs.push(cellIdx + 1);
  return neighborIdxs;
}

/** Working data of the generator. Changed in place, local to one call. */
interface RandomSource {
  rngState: number;
}

function pickItem<T>(source: RandomSource, items: readonly T[]): T {
  const pick = getRandomInt(source.rngState, items.length);
  source.rngState = pick.state;
  return items[pick.value] as T;
}

/** Joins every aquarium of one cell to a random neighbor. Changes `aquariumIdxs`. */
function mergeSingleCells(
  aquariumIdxs: number[],
  size: Size,
  source: RandomSource,
): void {
  const cellCounts = new Map<number, number>();
  for (const aquariumIdx of aquariumIdxs) {
    cellCounts.set(aquariumIdx, (cellCounts.get(aquariumIdx) ?? 0) + 1);
  }
  aquariumIdxs.forEach((aquariumIdx, cellIdx) => {
    if (cellCounts.get(aquariumIdx) !== 1) return;
    const neighborIdx = pickItem(source, getNeighborIdxs(cellIdx, size));
    const targetIdx = aquariumIdxs[neighborIdx] ?? aquariumIdx;
    aquariumIdxs[cellIdx] = targetIdx;
    cellCounts.set(aquariumIdx, 0);
    cellCounts.set(targetIdx, (cellCounts.get(targetIdx) ?? 0) + 1);
  });
}

/** Numbers the aquariums from 0 without gaps, in order of their first cell. */
function renumberAquariums(aquariumIdxs: readonly number[]): number[] {
  const newIdxs = new Map<number, number>();
  return aquariumIdxs.map((aquariumIdx) => {
    const newIdx = newIdxs.get(aquariumIdx) ?? newIdxs.size;
    newIdxs.set(aquariumIdx, newIdx);
    return newIdx;
  });
}

/** Divides the grid into connected aquariums of at least 2 cells. */
function createAquariumIdxs(
  size: Size,
  averageCells: number,
  source: RandomSource,
): readonly number[] {
  const cellCount = getCellCount(size);
  const aquariumIdxs = new Array<number>(cellCount).fill(NO_AQUARIUM);
  const order = shuffle(
    source.rngState,
    Array.from({ length: cellCount }, (_, cellIdx) => cellIdx),
  );
  source.rngState = order.state;
  const startCount = Math.round(cellCount / averageCells);
  order.value.slice(0, startCount).forEach((cellIdx, aquariumIdx) => {
    aquariumIdxs[cellIdx] = aquariumIdx;
  });

  // Each free cell with a neighbor in an aquarium joins one such neighbor, in random order.
  let freeIdxs: readonly number[] = order.value.slice(startCount);
  while (freeIdxs.length > 0) {
    const nextFreeIdxs: number[] = [];
    for (const cellIdx of freeIdxs) {
      const joinableIdxs = getNeighborIdxs(cellIdx, size).filter(
        (neighborIdx) => aquariumIdxs[neighborIdx] !== NO_AQUARIUM,
      );
      if (joinableIdxs.length === 0) {
        nextFreeIdxs.push(cellIdx);
      } else {
        aquariumIdxs[cellIdx] =
          aquariumIdxs[pickItem(source, joinableIdxs)] ?? NO_AQUARIUM;
      }
    }
    freeIdxs = nextFreeIdxs;
  }
  mergeSingleCells(aquariumIdxs, size, source);
  return renumberAquariums(aquariumIdxs);
}

/** Creates a random puzzle with a random water level per aquarium. */
function createRandomPuzzle(
  size: Size,
  level: Level,
  source: RandomSource,
): { puzzle: Puzzle; solution: readonly AquariumMark[] } {
  const aquariumIdxs = createAquariumIdxs(
    size,
    AVERAGE_AQUARIUM_CELLS[size][level],
    source,
  );
  const grid = { size, aquariumIdxs };
  const solution = getAquariums(grid).map(({ height }) => {
    const pick = getRandomInt(source.rngState, height + 1);
    source.rngState = pick.state;
    return { waterRowCount: pick.value, dryRowCount: height - pick.value };
  });
  const cellMarks = getCellMarks(grid, solution);
  const clues = getLineIdxs(size).map((line) =>
    countLineWater(cellMarks, line),
  );
  return { puzzle: { ...grid, clues }, solution };
}

/**
 * Generates a puzzle with exactly one solution that is solvable with the level's techniques.
 * Medium and Hard puzzles must need their level's own technique. After `MAX_ATTEMPTS`
 * attempts without one, the last puzzle that the level's techniques solve is returned.
 */
export function generatePuzzle(
  size: Size,
  level: Level,
  rngState: number,
): GeneratedPuzzle {
  const source: RandomSource = { rngState };
  const lowerLevel = LOWER_LEVEL[level];
  let fallback: GeneratedPuzzle | null = null;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const candidate = createRandomPuzzle(size, level, source);
    // A puzzle without water is solved from the start.
    if (candidate.solution.every(({ waterRowCount }) => waterRowCount === 0)) {
      continue;
    }
    const generated = {
      ...candidate,
      rngState: source.rngState,
      attemptCount: attempt,
    };
    const geometry = createPuzzleGeometry(candidate.puzzle);
    if (
      lowerLevel !== null &&
      isSolvableByLogic(geometry, LEVEL_TECHNIQUES[lowerLevel])
    ) {
      fallback = generated;
    } else if (isSolvableByLogic(geometry, LEVEL_TECHNIQUES[level])) {
      return generated;
    }
  }
  if (fallback === null) {
    throw new Error(`No puzzle found for size ${String(size)}, level ${level}`);
  }
  return fallback;
}
