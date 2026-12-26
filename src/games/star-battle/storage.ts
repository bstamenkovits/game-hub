import type { GameState } from './logic/game';
import type { PuzzleRequest } from './logic/levels';
import {
  createSave,
  createSettings,
  parseSave,
  parseSettings,
} from './logic/save';

/** `localStorage` I/O for the Star Battle save and settings. Storage can be blocked or full, so no function throws. */

export const SAVE_KEY = 'game-hub:star-battle:save';
export const SETTINGS_KEY = 'game-hub:star-battle:settings';

/** Reads the save. Returns null when there is no save, the save is invalid, or storage is blocked. */
export function loadSave(): GameState | null {
  try {
    const text = window.localStorage.getItem(SAVE_KEY);
    return text === null ? null : parseSave(JSON.parse(text));
  } catch {
    return null;
  }
}

/** Writes the save. Ignores storage errors (quota, blocked storage). */
export function writeSave(game: GameState): void {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(createSave(game)));
  } catch {
    // Storage is full or blocked. The game continues without a save.
  }
}

/** Deletes the save. Ignores storage errors. */
export function clearSave(): void {
  try {
    window.localStorage.removeItem(SAVE_KEY);
  } catch {
    // Storage is blocked. Nothing to delete.
  }
}

/** Reads the settings. Returns null when there are none, they are invalid, or storage is blocked. */
export function loadSettings(): PuzzleRequest | null {
  try {
    const text = window.localStorage.getItem(SETTINGS_KEY);
    return text === null ? null : parseSettings(JSON.parse(text));
  } catch {
    return null;
  }
}

/** Writes the settings. Ignores storage errors. */
export function writeSettings(settings: PuzzleRequest): void {
  try {
    window.localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify(createSettings(settings)),
    );
  } catch {
    // Storage is full or blocked. The picker falls back to the default.
  }
}
