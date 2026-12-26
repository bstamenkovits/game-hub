import type { Dispatch } from 'react';
import type { TakuzuAction } from '../logic/game';
import { SOLVED_MESSAGE } from '../logic/messages';

const TITLE_ID = 'takuzu-solved-title';

export interface SolvedDialogProps {
  readonly dispatch: Dispatch<TakuzuAction>;
}

/** Tells the player the board is solved. Rendered only while open. */
export function SolvedDialog({ dispatch }: SolvedDialogProps) {
  return (
    <div className="takuzu-dialog-backdrop">
      <div
        className="takuzu-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={TITLE_ID}
      >
        <h2 id={TITLE_ID} className="takuzu-dialog-title">
          {SOLVED_MESSAGE}
        </h2>
        <div className="takuzu-dialog-buttons">
          <button
            type="button"
            className="takuzu-control"
            onClick={() => {
              dispatch({ type: 'closeSolvedDialog' });
            }}
          >
            Close
          </button>
          <button
            type="button"
            className="takuzu-control"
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
