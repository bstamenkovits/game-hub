import type { Dispatch } from 'react';
import type { SudokuAction } from '../logic/game';
import { CheckIcon } from './icons';

export interface CheckButtonProps {
  readonly disabled: boolean;
  readonly dispatch: Dispatch<SudokuAction>;
}

/** Round Check button next to the Erase button. */
export function CheckButton({ disabled, dispatch }: CheckButtonProps) {
  return (
    <button
      type="button"
      className="sudoku-round-button"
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
