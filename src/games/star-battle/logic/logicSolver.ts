import type { Board, Puzzle, Size } from './board';
import { isBoardSolved } from './checks';
import {
  WORD_COUNT,
  addToMask,
  countCommonCells,
  createMask,
  createSolverTables,
  createWorkBoard,
  excludeCells,
  getCommonCells,
  hasCell,
  hasCommonCell,
  isMaskEmpty,
  placeStar,
  toCellIdxs,
  type Mask,
  type SolverTables,
  type WorkBoard,
} from './workBoard';

/**
 * Logic solver. Solves a puzzle with human techniques only, without guessing.
 * All techniques are sound. If the solver places all stars, the puzzle has exactly one solution.
 * A "unit" is a row, a column or a region.
 *
 * Techniques, simplest first:
 * - starNeighbors: a cell that touches a star holds no star.
 * - unitFull: a unit has all its stars → its other cells hold no star.
 * - lastCells: a unit has as many open cells as missing stars → these cells are stars.
 * - unitPlacements: look at every way to place the missing stars of a unit. A cell that each
 *   way blocks holds no star. A cell that each way uses is a star.
 * - confinement: the open cells of a region are all in one line, and both miss the same number
 *   of stars → the other cells of the line hold no star. Also with region and line exchanged.
 * - multiConfinement: the same with 2 to 4 adjacent lines and a group of regions.
 */

export type Technique =
  | 'starNeighbors'
  | 'unitFull'
  | 'lastCells'
  | 'unitPlacements'
  | 'confinement'
  | 'multiConfinement';

/** Simplest technique first. The solver always tries the simplest allowed technique. */
export const TECHNIQUE_ORDER: readonly Technique[] = [
  'starNeighbors',
  'unitFull',
  'lastCells',
  'unitPlacements',
  'confinement',
  'multiConfinement',
];

const MAX_CONFINEMENT_LINES = 4;

/** Step on a work board. Unit indices: rows, then columns, then regions. */
interface WorkStep {
  readonly technique: Technique;
  readonly value: 'star' | 'mark';
  readonly cells: Mask;
  /** The units that prove the step. */
  readonly reasonUnitIdxs: readonly number[];
  /** The units that hold the changed cells. Empty when the technique does not name them. */
  readonly targetUnitIdxs: readonly number[];
}

export interface LogicStep {
  readonly technique: Technique;
  readonly value: 'star' | 'mark';
  /** The cells the step fills, ascending. */
  readonly cellIdxs: readonly number[];
  /** The cells that prove the step, ascending. Never a cell of `cellIdxs`. */
  readonly reasonIdxs: readonly number[];
  /** The units that prove the step: rows from 0, columns from `size`, regions from `2 * size`. */
  readonly reasonUnitIdxs: readonly number[];
  /** The units that hold the changed cells. Empty when the technique does not name them. */
  readonly targetUnitIdxs: readonly number[];
}

type StepFinder = (tables: SolverTables, work: WorkBoard) => WorkStep | null;

function findStarNeighbors(
  tables: SolverTables,
  work: WorkBoard,
): WorkStep | null {
  for (const starIdx of toCellIdxs(work.stars)) {
    const touching = tables.touchingMasks[starIdx];
    if (touching !== undefined && hasCommonCell(touching, work.open)) {
      return {
        technique: 'starNeighbors',
        value: 'mark',
        cells: getCommonCells(touching, work.open),
        reasonUnitIdxs: [],
        targetUnitIdxs: [],
      };
    }
  }
  return null;
}

function findUnitFull(tables: SolverTables, work: WorkBoard): WorkStep | null {
  for (const [unitIdx, unitMask] of tables.unitMasks.entries()) {
    if (work.missing[unitIdx] === 0 && hasCommonCell(unitMask, work.open)) {
      return {
        technique: 'unitFull',
        value: 'mark',
        cells: getCommonCells(unitMask, work.open),
        reasonUnitIdxs: [unitIdx],
        targetUnitIdxs: [unitIdx],
      };
    }
  }
  return null;
}

function findLastCells(tables: SolverTables, work: WorkBoard): WorkStep | null {
  for (const [unitIdx, unitMask] of tables.unitMasks.entries()) {
    const missingCount = work.missing[unitIdx] ?? 0;
    if (
      missingCount > 0 &&
      countCommonCells(unitMask, work.open) === missingCount
    ) {
      return {
        technique: 'lastCells',
        value: 'star',
        cells: getCommonCells(unitMask, work.open),
        reasonUnitIdxs: [unitIdx],
        targetUnitIdxs: [unitIdx],
      };
    }
  }
  return null;
}

/** The open cells outside `unitMask` that touch every open cell of the unit. */
function findBlockedByOneStar(
  tables: SolverTables,
  work: WorkBoard,
  unitCellIdxs: readonly number[],
): Mask | null {
  const blocked = work.open.slice();
  for (const cellIdx of unitCellIdxs) {
    const touching = tables.touchingMasks[cellIdx] ?? blocked;
    let remaining = 0;
    for (let i = 0; i < WORD_COUNT; i++) {
      const word = (blocked[i] ?? 0) & (touching[i] ?? 0);
      blocked[i] = word;
      remaining |= word;
    }
    if (remaining === 0) return null;
  }
  return blocked;
}

interface PairOutcome {
  /** Open cells that touch a star of every pair. */
  readonly blocked: Mask;
  /** Cells that every pair uses. */
  readonly used: Mask;
}

/** Looks at every pair of open cells that do not touch. null when no pair exists or no cell is common to all. */
function findPairOutcome(
  tables: SolverTables,
  work: WorkBoard,
  unitCellIdxs: readonly number[],
): PairOutcome | null {
  const blocked = work.open.slice();
  const used = createMask(unitCellIdxs);
  let pairCount = 0;
  for (let i = 0; i < unitCellIdxs.length; i++) {
    const firstIdx = unitCellIdxs[i] ?? 0;
    const firstTouching = tables.touchingMasks[firstIdx] ?? blocked;
    for (let j = i + 1; j < unitCellIdxs.length; j++) {
      const secondIdx = unitCellIdxs[j] ?? 0;
      if (hasCell(firstTouching, secondIdx)) continue;
      pairCount++;
      const secondTouching = tables.touchingMasks[secondIdx] ?? blocked;
      let remaining = 0;
      for (let wordIdx = 0; wordIdx < WORD_COUNT; wordIdx++) {
        const blockedWord =
          (blocked[wordIdx] ?? 0) &
          ((firstTouching[wordIdx] ?? 0) | (secondTouching[wordIdx] ?? 0));
        const pairWord =
          (firstIdx >> 5 === wordIdx ? 1 << (firstIdx & 31) : 0) |
          (secondIdx >> 5 === wordIdx ? 1 << (secondIdx & 31) : 0);
        const usedWord = (used[wordIdx] ?? 0) & pairWord;
        blocked[wordIdx] = blockedWord;
        used[wordIdx] = usedWord;
        remaining |= blockedWord | usedWord;
      }
      if (remaining === 0) return null;
    }
  }
  return pairCount === 0 ? null : { blocked, used };
}

function findUnitPlacements(
  tables: SolverTables,
  work: WorkBoard,
): WorkStep | null {
  for (const [unitIdx, unitMask] of tables.unitMasks.entries()) {
    const missingCount = work.missing[unitIdx] ?? 0;
    if (missingCount < 1) continue;
    const unitCellIdxs = toCellIdxs(getCommonCells(unitMask, work.open));
    let blocked: Mask | null;
    let used: Mask | null = null;
    if (missingCount === 1) {
      blocked = findBlockedByOneStar(tables, work, unitCellIdxs);
    } else {
      const outcome = findPairOutcome(tables, work, unitCellIdxs);
      blocked = outcome?.blocked ?? null;
      used = outcome?.used ?? null;
    }
    const base = {
      technique: 'unitPlacements',
      reasonUnitIdxs: [unitIdx],
      targetUnitIdxs: [],
    } as const;
    if (used !== null && !isMaskEmpty(used)) {
      return { ...base, value: 'star', cells: used };
    }
    if (blocked !== null && !isMaskEmpty(blocked)) {
      return { ...base, value: 'mark', cells: blocked };
    }
  }
  return null;
}

function addCells(mask: Mask, added: Mask): void {
  for (let i = 0; i < WORD_COUNT; i++) {
    mask[i] = (mask[i] ?? 0) | (added[i] ?? 0);
  }
}

/** The cells of `mask` that are not in `removed`, as a new mask. */
function getCellsOutside(mask: Mask, removed: Mask): Mask {
  const outside = new Int32Array(WORD_COUNT);
  for (let i = 0; i < WORD_COUNT; i++) {
    outside[i] = (mask[i] ?? 0) & ~(removed[i] ?? 0);
  }
  return outside;
}

/** Compares a group of adjacent lines with the regions inside it and the regions that reach it. */
function findConfinementInLines(
  tables: SolverTables,
  work: WorkBoard,
  lineUnitIdxs: readonly number[],
): WorkStep | null {
  const { size, unitMasks } = tables;
  const lines = new Int32Array(WORD_COUNT);
  let lineMissing = 0;
  for (const lineUnitIdx of lineUnitIdxs) {
    addCells(lines, unitMasks[lineUnitIdx] ?? lines);
    lineMissing += work.missing[lineUnitIdx] ?? 0;
  }
  if (lineMissing === 0) return null;

  const insideUnitIdxs: number[] = [];
  const reachingUnitIdxs: number[] = [];
  let insideMissing = 0;
  let reachingMissing = 0;
  for (
    let regionUnitIdx = 2 * size;
    regionUnitIdx < 3 * size;
    regionUnitIdx++
  ) {
    const regionMissing = work.missing[regionUnitIdx] ?? 0;
    const region = unitMasks[regionUnitIdx];
    if (regionMissing === 0 || region === undefined) continue;
    let insideBits = 0;
    let outsideBits = 0;
    for (let i = 0; i < WORD_COUNT; i++) {
      const openWord = (region[i] ?? 0) & (work.open[i] ?? 0);
      insideBits |= openWord & (lines[i] ?? 0);
      outsideBits |= openWord & ~(lines[i] ?? 0);
    }
    if (insideBits === 0) continue;
    reachingUnitIdxs.push(regionUnitIdx);
    reachingMissing += regionMissing;
    if (outsideBits === 0) {
      insideUnitIdxs.push(regionUnitIdx);
      insideMissing += regionMissing;
    }
  }

  const technique =
    lineUnitIdxs.length === 1 ? 'confinement' : 'multiConfinement';
  const isAllowedGroup = (regionUnitIdxs: readonly number[]): boolean =>
    lineUnitIdxs.length > 1 || regionUnitIdxs.length === 1;
  const getRegionCells = (regionUnitIdxs: readonly number[]): Mask => {
    const cells = new Int32Array(WORD_COUNT);
    for (const regionUnitIdx of regionUnitIdxs) {
      addCells(cells, unitMasks[regionUnitIdx] ?? cells);
    }
    return cells;
  };

  if (insideMissing === lineMissing && isAllowedGroup(insideUnitIdxs)) {
    const cells = getCommonCells(
      getCellsOutside(lines, getRegionCells(insideUnitIdxs)),
      work.open,
    );
    if (!isMaskEmpty(cells)) {
      return {
        technique,
        value: 'mark',
        cells,
        reasonUnitIdxs: insideUnitIdxs,
        targetUnitIdxs: lineUnitIdxs,
      };
    }
  }
  if (reachingMissing === lineMissing && isAllowedGroup(reachingUnitIdxs)) {
    const cells = getCommonCells(
      getCellsOutside(getRegionCells(reachingUnitIdxs), lines),
      work.open,
    );
    if (!isMaskEmpty(cells)) {
      return {
        technique,
        value: 'mark',
        cells,
        reasonUnitIdxs: lineUnitIdxs,
        targetUnitIdxs: reachingUnitIdxs,
      };
    }
  }
  return null;
}

/** All groups of `lineCount` adjacent rows, then all groups of adjacent columns, as unit indices. */
function getLineGroups(
  size: Size,
  lineCount: number,
): readonly (readonly number[])[] {
  return [0, size].flatMap((firstUnitIdx) =>
    Array.from({ length: size - lineCount + 1 }, (_, startIdx) =>
      Array.from(
        { length: lineCount },
        (_, lineIdx) => firstUnitIdx + startIdx + lineIdx,
      ),
    ),
  );
}

function findConfinementInGroups(
  tables: SolverTables,
  work: WorkBoard,
  minLineCount: number,
  maxLineCount: number,
): WorkStep | null {
  for (let lineCount = minLineCount; lineCount <= maxLineCount; lineCount++) {
    for (const lineUnitIdxs of getLineGroups(tables.size, lineCount)) {
      const step = findConfinementInLines(tables, work, lineUnitIdxs);
      if (step !== null) return step;
    }
  }
  return null;
}

const STEP_FINDERS: Readonly<Record<Technique, StepFinder>> = {
  starNeighbors: findStarNeighbors,
  unitFull: findUnitFull,
  lastCells: findLastCells,
  unitPlacements: findUnitPlacements,
  confinement: (tables, work) => findConfinementInGroups(tables, work, 1, 1),
  multiConfinement: (tables, work) =>
    findConfinementInGroups(tables, work, 2, MAX_CONFINEMENT_LINES),
};

function findWorkStep(
  tables: SolverTables,
  work: WorkBoard,
  techniques: readonly Technique[],
): WorkStep | null {
  for (const technique of TECHNIQUE_ORDER) {
    if (techniques.includes(technique)) {
      const step = STEP_FINDERS[technique](tables, work);
      if (step !== null) return step;
    }
  }
  return null;
}

/** True when a unit has fewer open cells than missing stars, or too many stars. */
function hasContradiction(tables: SolverTables, work: WorkBoard): boolean {
  return tables.unitMasks.some((unitMask, unitIdx) => {
    const missingCount = work.missing[unitIdx] ?? 0;
    return (
      missingCount < 0 || countCommonCells(unitMask, work.open) < missingCount
    );
  });
}

function applyWorkStep(
  tables: SolverTables,
  work: WorkBoard,
  step: WorkStep,
): void {
  if (step.value === 'star') {
    for (const cellIdx of toCellIdxs(step.cells)) {
      placeStar(tables, work, cellIdx);
    }
  } else {
    excludeCells(work, step.cells);
  }
}

/**
 * Applies steps in place until no allowed technique finds one, or the board has a contradiction.
 */
export function runLogic(
  tables: SolverTables,
  work: WorkBoard,
  techniques: readonly Technique[],
): void {
  while (!isMaskEmpty(work.open) && !hasContradiction(tables, work)) {
    const step = findWorkStep(tables, work, techniques);
    if (step === null) return;
    applyWorkStep(tables, work, step);
  }
}

function toWorkBoard(
  tables: SolverTables,
  puzzle: Puzzle,
  board: Board,
): WorkBoard {
  const work = createWorkBoard(puzzle.size, puzzle.starCount);
  const marks = new Int32Array(WORD_COUNT);
  board.forEach((cell, cellIdx) => {
    if (cell === 'star') placeStar(tables, work, cellIdx);
    if (cell === 'mark') addToMask(marks, cellIdx);
  });
  excludeCells(work, marks);
  return work;
}

function toBoard(puzzle: Puzzle, work: WorkBoard): Board {
  return puzzle.regions.map((_, cellIdx) => {
    if (hasCell(work.stars, cellIdx)) return 'star';
    return hasCell(work.open, cellIdx) ? null : 'mark';
  });
}

/** The cells that prove a step: stars for `starNeighbors`, else the cells of the reason units that matter. */
function findReasonIdxs(
  tables: SolverTables,
  work: WorkBoard,
  step: WorkStep,
): readonly number[] {
  if (step.technique === 'starNeighbors') {
    return toCellIdxs(work.stars).filter((starIdx) => {
      const touching = tables.touchingMasks[starIdx];
      return touching !== undefined && hasCommonCell(touching, step.cells);
    });
  }
  const reason = new Int32Array(WORD_COUNT);
  for (const unitIdx of step.reasonUnitIdxs) {
    addCells(reason, tables.unitMasks[unitIdx] ?? reason);
  }
  switch (step.technique) {
    case 'unitFull':
      return toCellIdxs(getCommonCells(reason, work.stars));
    case 'lastCells':
      return toCellIdxs(getCellsOutside(reason, step.cells));
    case 'unitPlacements':
    case 'confinement':
    case 'multiConfinement':
      return toCellIdxs(
        getCommonCells(getCellsOutside(reason, step.cells), work.open),
      );
  }
}

/**
 * Finds the simplest next step on a board, or null when no allowed technique finds one.
 * Marks count as cells without a star, so wrong marks lead to wrong steps.
 */
export function findNextStep(
  puzzle: Puzzle,
  board: Board,
  techniques: readonly Technique[],
): LogicStep | null {
  const tables = createSolverTables(puzzle.size, puzzle.regions);
  const work = toWorkBoard(tables, puzzle, board);
  if (hasContradiction(tables, work)) {
    return null;
  }
  const step = findWorkStep(tables, work, techniques);
  return step === null
    ? null
    : {
        technique: step.technique,
        value: step.value,
        cellIdxs: toCellIdxs(step.cells),
        reasonIdxs: findReasonIdxs(tables, work, step),
        reasonUnitIdxs: step.reasonUnitIdxs,
        targetUnitIdxs: step.targetUnitIdxs,
      };
}

/** Applies the allowed techniques until none finds a step. Returns the new board. Does not change `board`. */
export function applyTechniques(
  puzzle: Puzzle,
  board: Board,
  techniques: readonly Technique[],
): Board {
  const tables = createSolverTables(puzzle.size, puzzle.regions);
  const work = toWorkBoard(tables, puzzle, board);
  runLogic(tables, work, techniques);
  return toBoard(puzzle, work);
}

/**
 * Solves a puzzle from the empty board with the allowed techniques. Returns the full board, with
 * a mark on every cell without a star. Returns null when the techniques do not solve the puzzle.
 */
export function solveByLogic(
  puzzle: Puzzle,
  techniques: readonly Technique[],
): Board | null {
  const tables = createSolverTables(puzzle.size, puzzle.regions);
  const work = createWorkBoard(puzzle.size, puzzle.starCount);
  runLogic(tables, work, techniques);
  const board = toBoard(puzzle, work);
  return isBoardSolved(puzzle, board) ? board : null;
}
