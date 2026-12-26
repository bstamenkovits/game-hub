import type { Dispatch } from 'react';
import type { StarBattleAction } from '../logic/game';
import {
  GENERATING_MESSAGE,
  GENERATION_FAILED_MESSAGE,
} from '../logic/messages';

export interface GeneratingViewProps {
  readonly failed: boolean;
  readonly dispatch: Dispatch<StarBattleAction>;
}

/** Shows while the worker generates a puzzle, and when the generation fails. */
export function GeneratingView({ failed, dispatch }: GeneratingViewProps) {
  return (
    <div className="star-battle-generating">
      {!failed && <div className="star-battle-spinner" aria-hidden="true" />}
      <p
        className="star-battle-generating-text"
        role={failed ? 'alert' : 'status'}
      >
        {failed ? GENERATION_FAILED_MESSAGE : GENERATING_MESSAGE}
      </p>
      <button
        type="button"
        className="star-battle-option-button"
        onClick={() => {
          dispatch({ type: 'cancelGeneration' });
        }}
      >
        {failed ? 'Back' : 'Cancel'}
      </button>
    </div>
  );
}
