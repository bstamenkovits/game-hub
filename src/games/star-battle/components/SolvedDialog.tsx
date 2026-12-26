import type { Dispatch } from 'react';
import type { StarBattleAction } from '../logic/game';
import { SOLVED_MESSAGE } from '../logic/messages';

const TITLE_ID = 'star-battle-solved-title';

export interface SolvedDialogProps {
  readonly dispatch: Dispatch<StarBattleAction>;
}

/** Tells the player the board is solved. Rendered only while open. */
export function SolvedDialog({ dispatch }: SolvedDialogProps) {
  return (
    <div className="star-battle-dialog-backdrop">
      <div
        className="star-battle-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={TITLE_ID}
      >
        <h2 id={TITLE_ID} className="star-battle-dialog-title">
          {SOLVED_MESSAGE}
        </h2>
        <div className="star-battle-dialog-buttons">
          <button
            type="button"
            className="star-battle-control"
            onClick={() => {
              dispatch({ type: 'closeSolvedDialog' });
            }}
          >
            Close
          </button>
          <button
            type="button"
            className="star-battle-control"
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
