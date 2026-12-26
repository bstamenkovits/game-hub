import type { Dispatch } from 'react';
import type { AquariumAction } from '../logic/game';

const TITLE_ID = 'aquarium-confirm-title';

export interface ConfirmDialogProps {
  readonly dispatch: Dispatch<AquariumAction>;
}

/** Asks to discard the current game. Rendered only while open. */
export function ConfirmDialog({ dispatch }: ConfirmDialogProps) {
  return (
    <div className="aquarium-dialog-backdrop">
      <div
        className="aquarium-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={TITLE_ID}
      >
        <h2 id={TITLE_ID} className="aquarium-dialog-title">
          Discard this game?
        </h2>
        <div className="aquarium-dialog-buttons">
          <button
            type="button"
            className="aquarium-control"
            onClick={() => {
              dispatch({ type: 'cancelNewGame' });
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            className="aquarium-control aquarium-control--danger"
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
