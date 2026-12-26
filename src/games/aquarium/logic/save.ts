import {
  getAquariums,
  isConnected,
  type CellMark,
  type CellMarks,
} from './aquariums';
import { getCellCount, isSize, type Size } from './board';
import { isBoardSolved } from './checks';
import type { GameState } from './game';
import { LEVELS, type Level } from './generate';

/**
 * Save formats for `localStorage`.
 * Game save: the press, the hint and the dialogs are not saved. A solved game is never saved.
 * Version 2 has one mark per cell. Version 1 had two row counts per aquarium and is discarded.
 * Settings: the size and level of the last started game.
 */

export const SAVE_VERSION = 2;
export const SETTINGS_VERSION = 1;

const MIN_AQUARIUM_CELLS = 2;

export interface AquariumSave {
  readonly version: typeof SAVE_VERSION;
  readonly size: Size;
  readonly level: Level;
  readonly aquariumIdxs: readonly number[];
  readonly clues: readonly number[];
  readonly cellMarks: CellMarks;
}

export interface AquariumSettings {
  readonly size: Size;
  readonly level: Level;
}

export interface AquariumSettingsSave extends AquariumSettings {
  readonly version: typeof SETTINGS_VERSION;
}

/** Creates the save data for a game. */
export function createSave({
  level,
  puzzle,
  cellMarks,
}: GameState): AquariumSave {
  return {
    version: SAVE_VERSION,
    size: puzzle.size,
    level,
    aquariumIdxs: puzzle.aquariumIdxs,
    clues: puzzle.clues,
    cellMarks,
  };
}

/** Creates the save data for the settings. */
export function createSettings(size: Size, level: Level): AquariumSettingsSave {
  return { version: SETTINGS_VERSION, size, level };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isLevel(value: unknown): value is Level {
  return LEVELS.includes(value as Level);
}

/** True for a whole number from 0 to `max`. */
function isCount(value: unknown, max: number): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= max
  );
}

function isCountList(
  value: unknown,
  length: number,
  max: number,
): value is readonly number[] {
  return (
    Array.isArray(value) &&
    value.length === length &&
    value.every((item) => isCount(item, max))
  );
}

/** True when the aquariums have no gaps in their numbers, are connected and have enough cells. */
function hasValidAquariums(
  aquariumIdxs: readonly number[],
  size: Size,
): boolean {
  if (new Set(aquariumIdxs).size !== Math.max(...aquariumIdxs) + 1) {
    return false;
  }
  return getAquariums({ size, aquariumIdxs }).every(
    (aquarium) =>
      aquarium.cellIdxs.length >= MIN_AQUARIUM_CELLS &&
      isConnected(aquarium, size),
  );
}

function isCellMark(value: unknown): value is CellMark | null {
  return value === null || value === 'water' || value === 'dry';
}

function isCellMarkList(value: unknown, size: Size): value is CellMarks {
  return (
    Array.isArray(value) &&
    value.length === getCellCount(size) &&
    value.every(isCellMark)
  );
}

/**
 * Parses game save data. Returns null for any other version, a wrong shape, or aquariums
 * that the game does not allow.
 */
export function parseSave(data: unknown): GameState | null {
  if (!isRecord(data) || data['version'] !== SAVE_VERSION) {
    return null;
  }
  const { size, level, aquariumIdxs, clues, cellMarks } = data;
  if (!isSize(size) || !isLevel(level)) {
    return null;
  }
  const cellCount = getCellCount(size);
  if (
    !isCountList(aquariumIdxs, cellCount, cellCount - 1) ||
    !isCountList(clues, 2 * size, size) ||
    !hasValidAquariums(aquariumIdxs, size) ||
    !isCellMarkList(cellMarks, size)
  ) {
    return null;
  }
  const puzzle = { size, aquariumIdxs, clues };
  return {
    level,
    puzzle,
    cellMarks,
    stroke: null,
    solved: isBoardSolved(puzzle, cellMarks),
    confirmOpen: false,
    solvedDialogOpen: false,
    hint: null,
  };
}

/** Parses settings data. Returns null for any other version or a wrong shape. */
export function parseSettings(data: unknown): AquariumSettings | null {
  if (!isRecord(data) || data['version'] !== SETTINGS_VERSION) {
    return null;
  }
  const { size, level } = data;
  return isSize(size) && isLevel(level) ? { size, level } : null;
}
