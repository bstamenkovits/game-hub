import type { Cell, Digit, Grid } from './board';
import { findConflicts, isBoardFull } from './checks';
import type { GameState, Mode } from './game';
import { LEVEL_GIVENS, type Level } from './generate';

/**
 * Save format for `localStorage`. Not saved: selection, confirm dialog, message.
 * A solved game is never saved.
 */

export const SAVE_VERSION = 1;

const CELL_COUNT = 81;

export interface SudokuSave {
  readonly version: typeof SAVE_VERSION;
  readonly level: Level;
  readonly givens: readonly Cell[];
  readonly solution: readonly Cell[];
  readonly values: readonly Cell[];
  readonly drafts: readonly (readonly Digit[])[];
  readonly mode: Mode;
  readonly checkMarks: readonly number[];
  readonly rng: number;
}

/** Creates the save data for a game. */
export function createSave(game: GameState): SudokuSave {
  return {
    version: SAVE_VERSION,
    level: game.level,
    givens: game.givens,
    solution: game.solution,
    values: game.values,
    drafts: game.drafts,
    mode: game.mode,
    checkMarks: game.checkMarks,
    rng: game.rng,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isLevel(value: unknown): value is Level {
  return typeof value === 'string' && Object.hasOwn(LEVEL_GIVENS, value);
}

function isMode(value: unknown): value is Mode {
  return value === 'edit' || value === 'draft';
}

function isIntegerInRange(value: unknown, min: number, max: number): boolean {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= min &&
    value <= max
  );
}

function isGrid(value: unknown): value is Grid {
  return (
    Array.isArray(value) &&
    value.length === CELL_COUNT &&
    value.every((cell) => isIntegerInRange(cell, 0, 9))
  );
}

/** True when `values` is a list of integers in [min, max], strictly ascending. */
function isAscendingIntegers(
  value: unknown,
  min: number,
  max: number,
): value is readonly number[] {
  return (
    Array.isArray(value) &&
    value.every(
      (element, elementIdx) =>
        isIntegerInRange(element, min, max) &&
        (elementIdx === 0 ||
          (element as number) > (value[elementIdx - 1] as number)),
    )
  );
}

function isDrafts(value: unknown): value is readonly (readonly Digit[])[] {
  return (
    Array.isArray(value) &&
    value.length === CELL_COUNT &&
    value.every((cellDrafts) => isAscendingIntegers(cellDrafts, 1, 9))
  );
}

function isValidFullGrid(grid: Grid): boolean {
  return isBoardFull(grid) && findConflicts(grid).size === 0;
}

function hasGivensFromSolution(givens: Grid, solution: Grid): boolean {
  return givens.every(
    (given, cellIdx) => given === 0 || given === solution[cellIdx],
  );
}

function hasNoValueOnGiven(givens: Grid, values: Grid): boolean {
  return givens.every((given, cellIdx) => given === 0 || values[cellIdx] === 0);
}

/**
 * Parses save data. Returns null for any other version, a wrong shape, a solution that
 * is not a valid full grid, a given that differs from the solution, or a user value on a
 * given cell.
 */
export function parseSave(data: unknown): GameState | null {
  if (!isRecord(data) || data['version'] !== SAVE_VERSION) {
    return null;
  }
  const { level, givens, solution, values, drafts, mode, checkMarks, rng } =
    data;
  if (
    !isLevel(level) ||
    !isGrid(givens) ||
    !isGrid(solution) ||
    !isGrid(values) ||
    !isDrafts(drafts) ||
    !isMode(mode) ||
    !isAscendingIntegers(checkMarks, 0, CELL_COUNT - 1) ||
    typeof rng !== 'number' ||
    !Number.isSafeInteger(rng)
  ) {
    return null;
  }
  if (
    !isValidFullGrid(solution) ||
    !hasGivensFromSolution(givens, solution) ||
    !hasNoValueOnGiven(givens, values)
  ) {
    return null;
  }
  return {
    level,
    givens,
    solution,
    values,
    drafts,
    mode,
    selected: null,
    checkMarks,
    solved: false,
    message: null,
    confirmOpen: false,
    rng,
  };
}
