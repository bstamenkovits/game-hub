import { getCellCount, isSize, type Cell, type Grid, type Size } from './board';
import { findRuleBreakIdxs, isBoardSolved, mergeBoard } from './checks';
import type { GameState } from './game';
import { LEVELS, type Level } from './generate';

/**
 * Save formats for `localStorage`.
 * Game save: the confirm dialog and the solved dialog are not saved. A solved game is never saved.
 * Version 2 removed `checkMarks` and `rng`. Version 1 saves are discarded.
 * Settings: the size and level of the last started game.
 */

export const SAVE_VERSION = 2;
export const SETTINGS_VERSION = 1;

export interface TakuzuSave {
  readonly version: typeof SAVE_VERSION;
  readonly size: Size;
  readonly level: Level;
  readonly givens: readonly Cell[];
  readonly values: readonly Cell[];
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
  const { size, level, givens, values } = data;
  if (
    !isSize(size) ||
    !isLevel(level) ||
    !isGrid(givens, size) ||
    !isGrid(values, size)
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
    solved: isBoardSolved(mergeBoard(givens, values), size),
    confirmOpen: false,
    solvedDialogOpen: false,
    hint: null,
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
