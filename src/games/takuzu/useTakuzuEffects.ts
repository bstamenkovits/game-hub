import { useEffect } from 'react';
import type { Size } from './logic/board';
import type { TakuzuState } from './logic/game';
import type { Level } from './logic/generate';
import { clearSave, writeSave, writeSettings } from './storage';

/** All side effects of the Takuzu screen: the save and the settings. */
export function useTakuzuEffects(state: TakuzuState): void {
  // Save on every change. Delete the save on the picker and when solved.
  useEffect(() => {
    if (state.screen === 'game' && !state.game.solved) {
      writeSave(state.game);
    } else {
      clearSave();
    }
  }, [state]);

  const gameSize: Size | null =
    state.screen === 'game' ? state.game.size : null;
  const gameLevel: Level | null =
    state.screen === 'game' ? state.game.level : null;

  // Remember the size and level of the started game for the picker default.
  useEffect(() => {
    if (gameSize !== null && gameLevel !== null) {
      writeSettings({ size: gameSize, level: gameLevel });
    }
  }, [gameSize, gameLevel]);
}
