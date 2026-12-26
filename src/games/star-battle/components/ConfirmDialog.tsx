import type { Dispatch } from 'react';
import type { StarBattleAction } from '../logic/game';

const TITLE_ID = 'star-battle-confirm-title';

export interface ConfirmDialogProps {
  readonly dispatch: Dispatch<StarBattleAction>;
}

/** Asks to discard the current game. Rendered only while open. */
export function ConfirmDialog({ dispatch }: ConfirmDialogProps) {
  return (
    <div className="star-battle-dialog-backdrop">
      <div
        className="star-battle-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={TITLE_ID}
      >
        <h2 id={TITLE_ID} className="star-battle-dialog-title">
          Discard this game?
        </h2>
        <div className="star-battle-dialog-buttons">
          <button
            type="button"
            className="star-battle-control"
            onClick={() => {
              dispatch({ type: 'cancelNewGame' });
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            className="star-battle-control star-battle-control--danger"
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
