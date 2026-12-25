import type { Dispatch } from 'react';
import type { TakuzuAction } from '../logic/game';
import { CheckIcon } from './icons';

export interface CheckButtonProps {
  readonly disabled: boolean;
  readonly dispatch: Dispatch<TakuzuAction>;
}

/** Round Check button below the board. */
export function CheckButton({ disabled, dispatch }: CheckButtonProps) {
  return (
    <button
      type="button"
      className="takuzu-round-button"
      aria-label="Check"
      disabled={disabled}
      onClick={() => {
        dispatch({ type: 'check' });
      }}
    >
      <CheckIcon />
    </button>
  );
}
