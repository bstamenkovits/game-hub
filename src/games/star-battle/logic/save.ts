import {
  getCellCount,
  isRegionMapValid,
  isSize,
  isStarCount,
  isStarCountAllowed,
  type Board,
  type Cell,
  type RegionMap,
  type Size,
} from './board';
import { isBoardSolved } from './checks';
import { createGame, type GameState } from './game';
import {
  LEVELS,
  type GeneratedPuzzle,
  type Level,
  type PuzzleRequest,
} from './levels';

/**
 * Save formats for `localStorage`.
 * Game save: the dialogs and the hint are not saved. A solved game is never saved.
 * Settings: the size, star count and level of the last started game.
 */

export const SAVE_VERSION = 1;
export const SETTINGS_VERSION = 1;

export interface StarBattleSave extends GeneratedPuzzle {
  readonly version: typeof SAVE_VERSION;
  readonly cells: Board;
}

export interface StarBattleSettingsSave extends PuzzleRequest {
  readonly version: typeof SETTINGS_VERSION;
}

/** Creates the save data for a game. */
export function createSave(game: GameState): StarBattleSave {
  return {
    version: SAVE_VERSION,
    size: game.size,
    starCount: game.starCount,
    level: game.level,
    regions: game.regions,
    cells: game.cells,
  };
}

/** Creates the save data for the settings. */
export function createSettings(request: PuzzleRequest): StarBattleSettingsSave {
  const { size, starCount, level } = request;
  return { version: SETTINGS_VERSION, size, starCount, level };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isLevel(value: unknown): value is Level {
  return LEVELS.includes(value as Level);
}

function isCell(value: unknown): value is Cell {
  return value === null || value === 'mark' || value === 'star';
}

function isBoard(value: unknown, size: Size): value is Board {
  return (
    Array.isArray(value) &&
    value.length === getCellCount(size) &&
    value.every(isCell)
  );
}

function isRegionMap(value: unknown, size: Size): value is RegionMap {
  return Array.isArray(value) && isRegionMapValid(value as RegionMap, size);
}

function parseRequest(data: Record<string, unknown>): PuzzleRequest | null {
  const { size, starCount, level } = data;
  return isSize(size) &&
    isStarCount(starCount) &&
    isStarCountAllowed(size, starCount) &&
    isLevel(level)
    ? { size, starCount, level }
    : null;
}

/**
 * Parses game save data. Returns null for any other version, a wrong shape, a star count that
 * the size does not allow, or regions that are not connected.
 */
export function parseSave(data: unknown): GameState | null {
  if (!isRecord(data) || data['version'] !== SAVE_VERSION) {
    return null;
  }
  const request = parseRequest(data);
  const { regions, cells } = data;
  if (
    request === null ||
    !isRegionMap(regions, request.size) ||
    !isBoard(cells, request.size)
  ) {
    return null;
  }
  const game = createGame({ ...request, regions });
  return { ...game, cells, solved: isBoardSolved(game, cells) };
}

/** Parses settings data. Returns null for any other version or a wrong shape. */
export function parseSettings(data: unknown): PuzzleRequest | null {
  return isRecord(data) && data['version'] === SETTINGS_VERSION
    ? parseRequest(data)
    : null;
}
