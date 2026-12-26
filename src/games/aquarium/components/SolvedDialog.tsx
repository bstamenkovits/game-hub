import type { Dispatch } from 'react';
import type { AquariumAction } from '../logic/game';
import { SOLVED_MESSAGE } from '../logic/messages';

const TITLE_ID = 'aquarium-solved-title';

export interface SolvedDialogProps {
  readonly dispatch: Dispatch<AquariumAction>;
}

/** Tells the player the board is solved. Rendered only while open. */
export function SolvedDialog({ dispatch }: SolvedDialogProps) {
  return (
    <div className="aquarium-dialog-backdrop">
      <div
        className="aquarium-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={TITLE_ID}
      >
        <h2 id={TITLE_ID} className="aquarium-dialog-title">
          {SOLVED_MESSAGE}
        </h2>
        <div className="aquarium-dialog-buttons">
          <button
            type="button"
            className="aquarium-control"
            onClick={() => {
              dispatch({ type: 'closeSolvedDialog' });
            }}
          >
            Close
          </button>
          <button
            type="button"
            className="aquarium-control"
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
