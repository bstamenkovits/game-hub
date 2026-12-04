import type { Dispatch } from 'react';
import type { SudokuAction } from '../logic/game';

const TITLE_ID = 'sudoku-confirm-title';

export interface ConfirmDialogProps {
  readonly dispatch: Dispatch<SudokuAction>;
}

/** Asks to discard the current game. Rendered only while open. */
export function ConfirmDialog({ dispatch }: ConfirmDialogProps) {
  return (
    <div className="sudoku-dialog-backdrop">
      <div
        className="sudoku-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={TITLE_ID}
      >
        <h2 id={TITLE_ID} className="sudoku-dialog-title">
          Discard this game?
        </h2>
        <div className="sudoku-dialog-buttons">
          <button
            type="button"
            className="sudoku-control"
            onClick={() => {
              dispatch({ type: 'cancelNewGame' });
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            className="sudoku-control sudoku-control--danger"
            onClick={() => {
              dispatch({ type: 'confirmNewGame' });
            }}
          >
            Discard
          </button>
        </div>
      </div>
    </div>
  );
}
