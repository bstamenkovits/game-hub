import {
  createEmptyGrid,
  getAdjacentIdxs,
  getCellCount,
  getLineIdxs,
  getTouchingIdxs,
  isFreeCell,
  isTree,
  type Grid,
  type Mark,
  type Puzzle,
} from './board';
import { countTents, isBoardSolved } from './checks';

/**
 * Logic solver. Solves a puzzle with human techniques only, without guessing.
 * All techniques are sound. If the solver marks every cell, the puzzle has exactly one solution.
 * The solver, the generator and the hints use the same `findStep`.
 *
 * Techniques, simplest first. "Missing" is the clue minus the tents in the line.
 * - noTree: a free cell with no adjacent tree is grass.
 * - aroundTent: a free cell that touches a tent is grass.
 * - lineFull: no tent is missing in a line → its free cells are grass.
 * - lineRest: a line misses as many tents as it has free cells → all are tents.
 * - lastCell: a tree with no adjacent tent has one free cell → that cell is a tent.
 * - pairing: pair trees and tents where only one pair is possible. A free cell with only
 *   paired trees next to it is grass. A tree whose other tents have a tree gets the last free cell.
 * - corner: a free cell that touches all free cells of a tree without a tent is grass.
 * - segments: a line misses the maximum number of tents that its runs of free cells can
 *   hold → each run with an odd length is tent, grass, tent.
 * - lineCombinations: compare every way to place the missing tents of a line. A cell with
 *   the same mark in all of them gets that mark. A free cell in the next line that touches
 *   a tent in all of them is grass.
 */

export type Technique =
  | 'noTree'
  | 'aroundTent'
  | 'lineFull'
  | 'lineRest'
  | 'lastCell'
  | 'pairing'
  | 'corner'
  | 'segments'
  | 'lineCombinations';

/** Simplest technique first. The solver always tries the simplest allowed technique. */
export const TECHNIQUE_ORDER: readonly Technique[] = [
  'noTree',
  'aroundTent',
  'lineFull',
  'lineRest',
  'lastCell',
  'pairing',
  'corner',
  'segments',
  'lineCombinations',
];

export interface CellMark {
  readonly cellIdx: number;
  readonly mark: Mark;
}

/** One use of a technique. It marks at least one free cell. */
export interface Step {
  readonly technique: Technique;
  readonly marks: readonly CellMark[];
  /** Trees, tents and free cells that explain the step. */
  readonly reasonIdxs: readonly number[];
  /** The line whose clue explains the step, in `getLineIdxs` order. null for no line. */
  readonly lineIdx: number | null;
}

type StepParts = Omit<Step, 'technique'>;

type StepFinder = (puzzle: Puzzle, values: Grid) => StepParts | null;

/** Looks for a step in one line. `missingCount` is the clue minus the tents in the line. */
type LineStepFinder = (
  puzzle: Puzzle,
  values: Grid,
  line: readonly number[],
  missingCount: number,
) => Omit<StepParts, 'lineIdx'> | null;

function createMarks(
  cellIdxs: readonly number[],
  mark: Mark,
): readonly CellMark[] {
  return cellIdxs.map((cellIdx) => ({ cellIdx, mark }));
}

function getFreeIdxs(
  puzzle: Puzzle,
  values: Grid,
  cellIdxs: readonly number[],
): readonly number[] {
  return cellIdxs.filter((cellIdx) => isFreeCell(puzzle, values, cellIdx));
}

/** Free cells next to a tree, or null when the tree has an adjacent tent. */
function getOpenTreeFreeIdxs(
  puzzle: Puzzle,
  values: Grid,
  treeIdx: number,
): readonly number[] | null {
  const adjacentIdxs = getAdjacentIdxs(treeIdx, puzzle.size);
  return adjacentIdxs.some((cellIdx) => values[cellIdx] === 'tent')
    ? null
    : getFreeIdxs(puzzle, values, adjacentIdxs);
}

function findNoTreeStep(puzzle: Puzzle, values: Grid): StepParts | null {
  const cellIdxs = values.flatMap((_, cellIdx) =>
    isFreeCell(puzzle, values, cellIdx) &&
    !getAdjacentIdxs(cellIdx, puzzle.size).some((adjacentIdx) =>
      isTree(puzzle, adjacentIdx),
    )
      ? [cellIdx]
      : [],
  );
  return cellIdxs.length === 0
    ? null
    : {
        marks: createMarks(cellIdxs, 'grass'),
        reasonIdxs: [],
        lineIdx: null,
      };
}

function findAroundTentStep(puzzle: Puzzle, values: Grid): StepParts | null {
  for (const [tentIdx, value] of values.entries()) {
    if (value !== 'tent') {
      continue;
    }
    const freeIdxs = getFreeIdxs(
      puzzle,
      values,
      getTouchingIdxs(tentIdx, puzzle.size),
    );
    if (freeIdxs.length > 0) {
      return {
        marks: createMarks(freeIdxs, 'grass'),
        reasonIdxs: [tentIdx],
        lineIdx: null,
      };
    }
  }
  return null;
}

/** Makes a finder that tries `findLineStep` on each line and returns the first step. */
function createLineFinder(findLineStep: LineStepFinder): StepFinder {
  return (puzzle, values) => {
    for (const [lineIdx, line] of getLineIdxs(puzzle.size).entries()) {
      const missingCount =
        (puzzle.lineCounts[lineIdx] ?? 0) - countTents(values, line);
      const step = findLineStep(puzzle, values, line, missingCount);
      if (step !== null && step.marks.length > 0) {
        return { ...step, lineIdx };
      }
    }
    return null;
  };
}

const findLineFullStep = createLineFinder(
  (puzzle, values, line, missingCount) =>
    missingCount === 0
      ? {
          marks: createMarks(getFreeIdxs(puzzle, values, line), 'grass'),
          reasonIdxs: line.filter((cellIdx) => values[cellIdx] === 'tent'),
        }
      : null,
);

const findLineRestStep = createLineFinder(
  (puzzle, values, line, missingCount) => {
    const freeIdxs = getFreeIdxs(puzzle, values, line);
    return freeIdxs.length === missingCount
      ? { marks: createMarks(freeIdxs, 'tent'), reasonIdxs: [] }
      : null;
  },
);

function findLastCellStep(puzzle: Puzzle, values: Grid): StepParts | null {
  for (const treeIdx of puzzle.treeIdxs) {
    const freeIdxs = getOpenTreeFreeIdxs(puzzle, values, treeIdx);
    if (freeIdxs?.length === 1) {
      return {
        marks: createMarks(freeIdxs, 'tent'),
        reasonIdxs: [treeIdx],
        lineIdx: null,
      };
    }
  }
  return null;
}

/** Certain pairs. Changed in place while `findPairingStep` looks for more pairs. */
interface CertainPairs {
  readonly tentByTree: Map<number, number>;
  readonly pairedTentIdxs: Set<number>;
}

function addPair(pairs: CertainPairs, treeIdx: number, tentIdx: number): void {
  pairs.tentByTree.set(treeIdx, tentIdx);
  pairs.pairedTentIdxs.add(tentIdx);
}

function getUnpairedTreeIdxs(
  puzzle: Puzzle,
  cellIdx: number,
  pairs: CertainPairs,
): readonly number[] {
  return getAdjacentIdxs(cellIdx, puzzle.size).filter(
    (adjacentIdx) =>
      isTree(puzzle, adjacentIdx) && !pairs.tentByTree.has(adjacentIdx),
  );
}

/** Pairs each tent that has one unpaired adjacent tree. Returns true when it adds a pair. */
function addPairsFromTents(
  puzzle: Puzzle,
  values: Grid,
  pairs: CertainPairs,
): boolean {
  let hasNewPair = false;
  for (const [tentIdx, value] of values.entries()) {
    if (value !== 'tent' || pairs.pairedTentIdxs.has(tentIdx)) {
      continue;
    }
    const [treeIdx, ...otherTreeIdxs] = getUnpairedTreeIdxs(
      puzzle,
      tentIdx,
      pairs,
    );
    if (treeIdx !== undefined && otherTreeIdxs.length === 0) {
      addPair(pairs, treeIdx, tentIdx);
      hasNewPair = true;
    }
  }
  return hasNewPair;
}

function findPairingStep(puzzle: Puzzle, values: Grid): StepParts | null {
  const pairs: CertainPairs = {
    tentByTree: new Map(),
    pairedTentIdxs: new Set(),
  };
  let hasNewPair = true;
  while (hasNewPair) {
    hasNewPair = addPairsFromTents(puzzle, values, pairs);
    for (const treeIdx of puzzle.treeIdxs) {
      if (pairs.tentByTree.has(treeIdx)) {
        continue;
      }
      const [optionIdx, ...otherOptionIdxs] = getAdjacentIdxs(
        treeIdx,
        puzzle.size,
      ).filter(
        (cellIdx) =>
          isFreeCell(puzzle, values, cellIdx) ||
          (values[cellIdx] === 'tent' && !pairs.pairedTentIdxs.has(cellIdx)),
      );
      if (optionIdx === undefined || otherOptionIdxs.length > 0) {
        continue;
      }
      if (values[optionIdx] !== 'tent') {
        return {
          marks: createMarks([optionIdx], 'tent'),
          reasonIdxs: [treeIdx],
          lineIdx: null,
        };
      }
      addPair(pairs, treeIdx, optionIdx);
      hasNewPair = true;
    }
  }

  for (const treeIdx of puzzle.treeIdxs) {
    const tentIdx = pairs.tentByTree.get(treeIdx);
    if (tentIdx === undefined) {
      continue;
    }
    const grassIdxs = getFreeIdxs(
      puzzle,
      values,
      getAdjacentIdxs(treeIdx, puzzle.size),
    ).filter(
      (cellIdx) => getUnpairedTreeIdxs(puzzle, cellIdx, pairs).length === 0,
    );
    if (grassIdxs.length > 0) {
      return {
        marks: createMarks(grassIdxs, 'grass'),
        reasonIdxs: [treeIdx, tentIdx],
        lineIdx: null,
      };
    }
  }
  return null;
}

function findCornerStep(puzzle: Puzzle, values: Grid): StepParts | null {
  for (const treeIdx of puzzle.treeIdxs) {
    const freeIdxs = getOpenTreeFreeIdxs(puzzle, values, treeIdx) ?? [];
    const [firstIdx, ...otherIdxs] = freeIdxs;
    if (firstIdx === undefined || otherIdxs.length === 0) {
      continue;
    }
    const grassIdxs = getFreeIdxs(
      puzzle,
      values,
      getTouchingIdxs(firstIdx, puzzle.size),
    ).filter((cellIdx) => {
      const touchingIdxs = getTouchingIdxs(cellIdx, puzzle.size);
      return otherIdxs.every((otherIdx) => touchingIdxs.includes(otherIdx));
    });
    if (grassIdxs.length > 0) {
      return {
        marks: createMarks(grassIdxs, 'grass'),
        reasonIdxs: [treeIdx, ...freeIdxs],
        lineIdx: null,
      };
    }
  }
  return null;
}

/** Runs of free cells that are next to each other in the line. */
function getFreeRuns(
  puzzle: Puzzle,
  values: Grid,
  line: readonly number[],
): readonly (readonly number[])[] {
  const runs: number[][] = [];
  let currentRun: number[] = [];
  for (const cellIdx of line) {
    if (isFreeCell(puzzle, values, cellIdx)) {
      if (currentRun.length === 0) {
        runs.push(currentRun);
      }
      currentRun.push(cellIdx);
    } else {
      currentRun = [];
    }
  }
  return runs;
}

const findSegmentsStep = createLineFinder(
  (puzzle, values, line, missingCount) => {
    const runs = getFreeRuns(puzzle, values, line);
    const maxTentCount = runs.reduce(
      (sum, run) => sum + Math.ceil(run.length / 2),
      0,
    );
    if (missingCount <= 0 || maxTentCount !== missingCount) {
      return null;
    }
    const marks = runs
      .filter((run) => run.length % 2 === 1)
      .flatMap((run) =>
        run.map((cellIdx, position): CellMark => ({
          cellIdx,
          mark: position % 2 === 0 ? 'tent' : 'grass',
        })),
      );
    return { marks, reasonIdxs: [] };
  },
);

/** Every way to put `tentCount` tents on `freeIdxs` without tents that touch. */
function createPlacements(
  puzzle: Puzzle,
  freeIdxs: readonly number[],
  tentCount: number,
): readonly (readonly number[])[] {
  const placements: (readonly number[])[] = [];

  function addPlacementsFrom(
    startPosition: number,
    tentIdxs: readonly number[],
  ): void {
    if (tentIdxs.length === tentCount) {
      placements.push(tentIdxs);
      return;
    }
    const lastTentIdx = tentIdxs.at(-1);
    for (const [offset, cellIdx] of freeIdxs.slice(startPosition).entries()) {
      if (
        lastTentIdx === undefined ||
        !getTouchingIdxs(cellIdx, puzzle.size).includes(lastTentIdx)
      ) {
        addPlacementsFrom(startPosition + offset + 1, [...tentIdxs, cellIdx]);
      }
    }
  }

  addPlacementsFrom(0, []);
  return placements;
}

const findLineCombinationsStep = createLineFinder(
  (puzzle, values, line, missingCount) => {
    const freeIdxs = getFreeIdxs(puzzle, values, line);
    if (missingCount <= 0 || freeIdxs.length === 0) {
      return null;
    }
    const placements = createPlacements(puzzle, freeIdxs, missingCount);
    if (placements.length === 0) {
      return null;
    }
    const lineMarks = freeIdxs.flatMap((cellIdx): readonly CellMark[] => {
      const tentCount = placements.filter((tentIdxs) =>
        tentIdxs.includes(cellIdx),
      ).length;
      if (tentCount === placements.length) return [{ cellIdx, mark: 'tent' }];
      if (tentCount === 0) return [{ cellIdx, mark: 'grass' }];
      return [];
    });
    const outsideIdxs = [
      ...new Set(
        freeIdxs.flatMap((cellIdx) => getTouchingIdxs(cellIdx, puzzle.size)),
      ),
    ].filter(
      (cellIdx) =>
        !line.includes(cellIdx) && isFreeCell(puzzle, values, cellIdx),
    );
    const touchedIdxs = outsideIdxs.filter((cellIdx) => {
      const touchingIdxs = getTouchingIdxs(cellIdx, puzzle.size);
      return placements.every((tentIdxs) =>
        tentIdxs.some((tentIdx) => touchingIdxs.includes(tentIdx)),
      );
    });
    return {
      marks: [...lineMarks, ...createMarks(touchedIdxs, 'grass')],
      reasonIdxs: [],
    };
  },
);

const STEP_FINDERS: Readonly<Record<Technique, StepFinder>> = {
  noTree: findNoTreeStep,
  aroundTent: findAroundTentStep,
  lineFull: findLineFullStep,
  lineRest: findLineRestStep,
  lastCell: findLastCellStep,
  pairing: findPairingStep,
  corner: findCornerStep,
  segments: findSegmentsStep,
  lineCombinations: findLineCombinationsStep,
};

/** The first step that `technique` finds on the board, or null. */
export function findStep(
  puzzle: Puzzle,
  values: Grid,
  technique: Technique,
): Step | null {
  const step = STEP_FINDERS[technique](puzzle, values);
  return step === null ? null : { technique, ...step };
}

/** The first step of the simplest technique in `techniques` that finds one, or null. */
export function findSimplestStep(
  puzzle: Puzzle,
  values: Grid,
  techniques: readonly Technique[],
): Step | null {
  for (const technique of TECHNIQUE_ORDER) {
    if (techniques.includes(technique)) {
      const step = findStep(puzzle, values, technique);
      if (step !== null) {
        return step;
      }
    }
  }
  return null;
}

/**
 * Solves `puzzle` with the allowed techniques. Returns the grid with a mark on each cell
 * without a tree, or null when the techniques do not mark every cell or the result breaks
 * a rule.
 */
export function solveByLogic(
  puzzle: Puzzle,
  techniques: readonly Technique[],
): Grid | null {
  const values = [...createEmptyGrid(puzzle.size)];
  let markCount = 0;
  let step = findSimplestStep(puzzle, values, techniques);
  while (step !== null) {
    for (const { cellIdx, mark } of step.marks) {
      values[cellIdx] = mark;
    }
    markCount += step.marks.length;
    step = findSimplestStep(puzzle, values, techniques);
  }
  const isComplete =
    markCount === getCellCount(puzzle.size) - puzzle.treeIdxs.length;
  return isComplete && isBoardSolved(puzzle, values) ? values : null;
}

/** True when the allowed techniques solve the puzzle. */
export function isSolvableByLogic(
  puzzle: Puzzle,
  techniques: readonly Technique[],
): boolean {
  return solveByLogic(puzzle, techniques) !== null;
}
