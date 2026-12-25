import { useEffect, type Dispatch } from 'react';
import type { Size } from './logic/board';
import type { TakuzuAction, TakuzuState } from './logic/game';
import type { Level } from './logic/generate';
import { SOLVED_MESSAGE } from './logic/messages';
import { clearSave, writeSave, writeSettings } from './storage';

/** Time a message shows before it hides. "Solved" stays. */
export const MESSAGE_HIDE_MS = 5000;

/** All side effects of the Takuzu screen: the save, the settings and the message timer. */
export function useTakuzuEffects(
  state: TakuzuState,
  dispatch: Dispatch<TakuzuAction>,
): void {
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

  const message = state.screen === 'game' ? state.game.message : null;
  const messageId = message?.id;
  const isSolvedMessage = message?.text === SOLVED_MESSAGE;

  // Hide a message after MESSAGE_HIDE_MS. A new message id restarts the timer.
  useEffect(() => {
    if (messageId === undefined || isSolvedMessage) {
      return;
    }
    const timerId = window.setTimeout(() => {
      dispatch({ type: 'hideMessage' });
    }, MESSAGE_HIDE_MS);
    return () => {
      window.clearTimeout(timerId);
    };
  }, [messageId, isSolvedMessage, dispatch]);
}
