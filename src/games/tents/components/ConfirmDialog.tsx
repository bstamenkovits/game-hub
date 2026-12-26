import type { Dispatch } from 'react';
import type { TentsAction } from '../logic/game';

const TITLE_ID = 'tents-confirm-title';

export interface ConfirmDialogProps {
  readonly dispatch: Dispatch<TentsAction>;
}

/** Asks to discard the current game. Rendered only while open. */
export function ConfirmDialog({ dispatch }: ConfirmDialogProps) {
  return (
    <div className="tents-dialog-backdrop">
      <div
        className="tents-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={TITLE_ID}
      >
        <h2 id={TITLE_ID} className="tents-dialog-title">
          Discard this game?
        </h2>
        <div className="tents-dialog-buttons">
          <button
            type="button"
            className="tents-control"
            onClick={() => {
              dispatch({ type: 'cancelNewGame' });
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            className="tents-control tents-control--danger"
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
