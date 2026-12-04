import type { Dispatch } from 'react';
import type { Digit } from '../logic/board';
import type { SudokuAction } from '../logic/game';

const DIGITS: readonly Digit[] = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export interface NumberPadProps {
  readonly disabled: boolean;
  readonly dispatch: Dispatch<SudokuAction>;
}

export function NumberPad({ disabled, dispatch }: NumberPadProps) {
  return (
    <div className="sudoku-pad" role="group" aria-label="Numbers">
      {DIGITS.map((digit) => (
        <button
          key={digit}
          type="button"
          className="sudoku-pad-button"
          disabled={disabled}
          onClick={() => {
            dispatch({ type: 'digit', digit });
          }}
        >
          {digit}
        </button>
      ))}
    </div>
  );
}
