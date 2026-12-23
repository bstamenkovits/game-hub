import { useEffect, type Dispatch } from 'react';
import type { SudokuAction, SudokuState } from './logic/game';
import { SOLVED_MESSAGE } from './logic/messages';
import { clearSave, writeSave } from './storage';

/** Time a message shows before it hides. "Solved" stays. */
export const MESSAGE_HIDE_MS = 5000;

/** All side effects of the Sudoku screen: the save and the message timer. */
export function useSudokuEffects(
  state: SudokuState,
  dispatch: Dispatch<SudokuAction>,
): void {
  // Save on every change. Delete the save on the picker and when solved.
  useEffect(() => {
    if (state.screen === 'game' && !state.game.solved) {
      writeSave(state.game);
    } else {
      clearSave();
    }
  }, [state]);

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
