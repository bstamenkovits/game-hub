import type { Dispatch } from 'react';
import type { TakuzuAction } from '../logic/game';

const TITLE_ID = 'takuzu-confirm-title';

export interface ConfirmDialogProps {
  readonly dispatch: Dispatch<TakuzuAction>;
}

/** Asks to discard the current game. Rendered only while open. */
export function ConfirmDialog({ dispatch }: ConfirmDialogProps) {
  return (
    <div className="takuzu-dialog-backdrop">
      <div
        className="takuzu-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={TITLE_ID}
      >
        <h2 id={TITLE_ID} className="takuzu-dialog-title">
          Discard this game?
        </h2>
        <div className="takuzu-dialog-buttons">
          <button
            type="button"
            className="takuzu-control"
            onClick={() => {
              dispatch({ type: 'cancelNewGame' });
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            className="takuzu-control takuzu-control--danger"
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
