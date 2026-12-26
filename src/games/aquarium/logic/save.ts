import {
  getAquariums,
  isConnected,
  type Aquarium,
  type AquariumMark,
} from './aquariums';
import { getCellCount, isSize, type Size } from './board';
import { isBoardSolved } from './checks';
import { DEFAULT_TAP_MODE, type GameState } from './game';
import { LEVELS, type Level } from './generate';

/**
 * Save formats for `localStorage`.
 * Game save: the tap mode, the hint and the dialogs are not saved. A solved game is never saved.
 * Settings: the size and level of the last started game.
 */

export const SAVE_VERSION = 1;
export const SETTINGS_VERSION = 1;

const MIN_AQUARIUM_CELLS = 2;

export interface AquariumSave {
  readonly version: typeof SAVE_VERSION;
  readonly size: Size;
  readonly level: Level;
  readonly aquariumIdxs: readonly number[];
  readonly clues: readonly number[];
  readonly marks: readonly AquariumMark[];
}

export interface AquariumSettings {
  readonly size: Size;
  readonly level: Level;
}

export interface AquariumSettingsSave extends AquariumSettings {
  readonly version: typeof SETTINGS_VERSION;
}

/** Creates the save data for a game. */
export function createSave({ level, puzzle, marks }: GameState): AquariumSave {
  return {
    version: SAVE_VERSION,
    size: puzzle.size,
    level,
    aquariumIdxs: puzzle.aquariumIdxs,
    clues: puzzle.clues,
    marks,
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

function isMark(value: unknown, height: number): value is AquariumMark {
  if (!isRecord(value)) return false;
  const { waterRowCount, dryRowCount } = value;
  return (
    isCount(waterRowCount, height) &&
    isCount(dryRowCount, height - waterRowCount)
  );
}

function isMarkList(
  value: unknown,
  aquariums: readonly Aquarium[],
): value is readonly AquariumMark[] {
  return (
    Array.isArray(value) &&
    value.length === aquariums.length &&
    aquariums.every(({ height }, aquariumIdx) =>
      isMark(value[aquariumIdx], height),
    )
  );
}

/**
 * Parses game save data. Returns null for any other version, a wrong shape, aquariums that
 * the game does not allow, or marks that do not fit the aquariums.
 */
export function parseSave(data: unknown): GameState | null {
  if (!isRecord(data) || data['version'] !== SAVE_VERSION) {
    return null;
  }
  const { size, level, aquariumIdxs, clues, marks } = data;
  if (!isSize(size) || !isLevel(level)) {
    return null;
  }
  const cellCount = getCellCount(size);
  if (
    !isCountList(aquariumIdxs, cellCount, cellCount - 1) ||
    !isCountList(clues, 2 * size, size) ||
    !hasValidAquariums(aquariumIdxs, size)
  ) {
    return null;
  }
  const puzzle = { size, aquariumIdxs, clues };
  if (!isMarkList(marks, getAquariums(puzzle))) {
    return null;
  }
  return {
    level,
    puzzle,
    marks,
    tapMode: DEFAULT_TAP_MODE,
    solved: isBoardSolved(puzzle, marks),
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
