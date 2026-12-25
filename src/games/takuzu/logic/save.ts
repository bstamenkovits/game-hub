import { getCellCount, isSize, type Cell, type Grid, type Size } from './board';
import { findRuleBreakIdxs } from './checks';
import type { GameState } from './game';
import { LEVELS, type Level } from './generate';

/**
 * Save formats for `localStorage`.
 * Game save: not saved are the confirm dialog and the message. A solved game is never saved.
 * Settings: the size and level of the last started game.
 */

export const SAVE_VERSION = 1;
export const SETTINGS_VERSION = 1;

export interface TakuzuSave {
  readonly version: typeof SAVE_VERSION;
  readonly size: Size;
  readonly level: Level;
  readonly givens: readonly Cell[];
  readonly values: readonly Cell[];
  readonly checkMarks: readonly number[];
  readonly rng: number;
}

export interface TakuzuSettings {
  readonly size: Size;
  readonly level: Level;
}

export interface TakuzuSettingsSave extends TakuzuSettings {
  readonly version: typeof SETTINGS_VERSION;
}

/** Creates the save data for a game. */
export function createSave(game: GameState): TakuzuSave {
  return {
    version: SAVE_VERSION,
    size: game.size,
    level: game.level,
    givens: game.givens,
    values: game.values,
    checkMarks: game.checkMarks,
    rng: game.rng,
  };
}

/** Creates the save data for the settings. */
export function createSettings(size: Size, level: Level): TakuzuSettingsSave {
  return { version: SETTINGS_VERSION, size, level };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isLevel(value: unknown): value is Level {
  return LEVELS.includes(value as Level);
}

function isCell(value: unknown): value is Cell {
  return value === null || value === 'blue' || value === 'green';
}

function isGrid(value: unknown, size: Size): value is Grid {
  return (
    Array.isArray(value) &&
    value.length === getCellCount(size) &&
    value.every(isCell)
  );
}

/** True when `value` is a list of integers in [0, max], strictly ascending. */
function isAscendingIdxs(value: unknown, max: number): value is number[] {
  return (
    Array.isArray(value) &&
    value.every(
      (element, elementIdx) =>
        typeof element === 'number' &&
        Number.isInteger(element) &&
        element >= 0 &&
        element <= max &&
        (elementIdx === 0 || element > (value[elementIdx - 1] as number)),
    )
  );
}

function hasNoValueOnGiven(givens: Grid, values: Grid): boolean {
  return givens.every(
    (given, cellIdx) => given === null || values[cellIdx] === null,
  );
}

/**
 * Parses game save data. Returns null for any other version, a wrong shape, givens that
 * break a rule, or a player value on a given cell.
 */
export function parseSave(data: unknown): GameState | null {
  if (!isRecord(data) || data['version'] !== SAVE_VERSION) {
    return null;
  }
  const { size, level, givens, values, checkMarks, rng } = data;
  if (
    !isSize(size) ||
    !isLevel(level) ||
    !isGrid(givens, size) ||
    !isGrid(values, size) ||
    !isAscendingIdxs(checkMarks, getCellCount(size) - 1) ||
    typeof rng !== 'number' ||
    !Number.isSafeInteger(rng)
  ) {
    return null;
  }
  if (
    findRuleBreakIdxs(givens, size).length > 0 ||
    !hasNoValueOnGiven(givens, values)
  ) {
    return null;
  }
  return {
    size,
    level,
    givens,
    values,
    checkMarks,
    solved: false,
    message: null,
    confirmOpen: false,
    rng,
  };
}

/** Parses settings data. Returns null for any other version or a wrong shape. */
export function parseSettings(data: unknown): TakuzuSettings | null {
  if (!isRecord(data) || data['version'] !== SETTINGS_VERSION) {
    return null;
  }
  const { size, level } = data;
  return isSize(size) && isLevel(level) ? { size, level } : null;
}
