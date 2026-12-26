import {
  TENT_COUNTS,
  getCellCount,
  isSize,
  type Cell,
  type Grid,
  type Puzzle,
  type Size,
} from './board';
import { isBoardSolved } from './checks';
import type { GameState } from './game';
import { LEVELS, type Level } from './generate';

/**
 * Save formats for `localStorage`.
 * Game save: the dialogs, the hint and the drag are not saved. A solved game is never saved.
 * Settings: the size and level of the last started game.
 */

export const SAVE_VERSION = 1;
export const SETTINGS_VERSION = 1;

export interface TentsSave {
  readonly version: typeof SAVE_VERSION;
  readonly size: Size;
  readonly level: Level;
  readonly treeIdxs: readonly number[];
  /** The rows, then the columns. */
  readonly lineCounts: readonly number[];
  readonly values: readonly Cell[];
}

export interface TentsSettings {
  readonly size: Size;
  readonly level: Level;
}

export interface TentsSettingsSave extends TentsSettings {
  readonly version: typeof SETTINGS_VERSION;
}

/** Creates the save data for a game. */
export function createSave(game: GameState): TentsSave {
  return {
    version: SAVE_VERSION,
    size: game.puzzle.size,
    level: game.level,
    treeIdxs: game.puzzle.treeIdxs,
    lineCounts: game.puzzle.lineCounts,
    values: game.values,
  };
}

/** Creates the save data for the settings. */
export function createSettings(size: Size, level: Level): TentsSettingsSave {
  return { version: SETTINGS_VERSION, size, level };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isLevel(value: unknown): value is Level {
  return LEVELS.includes(value as Level);
}

function isCell(value: unknown): value is Cell {
  return value === null || value === 'grass' || value === 'tent';
}

function isGrid(value: unknown, size: Size): value is Grid {
  return (
    Array.isArray(value) &&
    value.length === getCellCount(size) &&
    value.every(isCell)
  );
}

/** True for an array of `length` integers from 0 to `max`. */
function isIntegerList(
  value: unknown,
  length: number,
  max: number,
): value is readonly number[] {
  return (
    Array.isArray(value) &&
    value.length === length &&
    value.every(
      (item) =>
        typeof item === 'number' &&
        Number.isInteger(item) &&
        item >= 0 &&
        item <= max,
    )
  );
}

function isAscending(items: readonly number[]): boolean {
  return items.every((item, i) => i === 0 || item > (items[i - 1] ?? item));
}

function sumCounts(counts: readonly number[]): number {
  return counts.reduce((sum, count) => sum + count, 0);
}

/** Builds the puzzle, or gives null when the trees or the clues cannot be correct. */
function parsePuzzle(
  size: Size,
  treeIdxs: unknown,
  lineCounts: unknown,
): Puzzle | null {
  const tentCount = TENT_COUNTS[size];
  if (
    !isIntegerList(treeIdxs, tentCount, getCellCount(size) - 1) ||
    !isAscending(treeIdxs) ||
    !isIntegerList(lineCounts, 2 * size, size) ||
    sumCounts(lineCounts.slice(0, size)) !== tentCount ||
    sumCounts(lineCounts.slice(size)) !== tentCount
  ) {
    return null;
  }
  return { size, treeIdxs, lineCounts };
}

/**
 * Parses game save data. Returns null for any other version, a wrong shape, trees or clues
 * that cannot be correct, or a mark on a tree.
 */
export function parseSave(data: unknown): GameState | null {
  if (!isRecord(data) || data['version'] !== SAVE_VERSION) {
    return null;
  }
  const { size, level, treeIdxs, lineCounts, values } = data;
  if (!isSize(size) || !isLevel(level) || !isGrid(values, size)) {
    return null;
  }
  const puzzle = parsePuzzle(size, treeIdxs, lineCounts);
  if (
    puzzle === null ||
    puzzle.treeIdxs.some((treeIdx) => values[treeIdx] !== null)
  ) {
    return null;
  }
  return {
    level,
    puzzle,
    values,
    solved: isBoardSolved(puzzle, values),
    confirmOpen: false,
    solvedDialogOpen: false,
    hint: null,
    drag: null,
  };
}

/** Parses settings data. Returns null for any other version or a wrong shape. */
export function parseSettings(data: unknown): TentsSettings | null {
  if (!isRecord(data) || data['version'] !== SETTINGS_VERSION) {
    return null;
  }
  const { size, level } = data;
  return isSize(size) && isLevel(level) ? { size, level } : null;
}
