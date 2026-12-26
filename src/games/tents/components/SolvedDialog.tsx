import type { Dispatch } from 'react';
import type { TentsAction } from '../logic/game';
import { SOLVED_MESSAGE } from '../logic/messages';

const TITLE_ID = 'tents-solved-title';

export interface SolvedDialogProps {
  readonly dispatch: Dispatch<TentsAction>;
}

/** Tells the player the board is solved. Rendered only while open. */
export function SolvedDialog({ dispatch }: SolvedDialogProps) {
  return (
    <div className="tents-dialog-backdrop">
      <div
        className="tents-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={TITLE_ID}
      >
        <h2 id={TITLE_ID} className="tents-dialog-title">
          {SOLVED_MESSAGE}
        </h2>
        <div className="tents-dialog-buttons">
          <button
            type="button"
            className="tents-control"
            onClick={() => {
              dispatch({ type: 'closeSolvedDialog' });
            }}
          >
            Close
          </button>
          <button
            type="button"
            className="tents-control"
            onClick={() => {
              dispatch({ type: 'requestNewGame' });
            }}
          >
            New game
          </button>
        </div>
      </div>
    </div>
  );
}
