import type { Dispatch } from 'react';
import type { Mode, SudokuAction } from '../logic/game';

export interface SudokuControlsProps {
  readonly mode: Mode;
  readonly disabled: boolean;
  readonly dispatch: Dispatch<SudokuAction>;
}

export function SudokuControls({
  mode,
  disabled,
  dispatch,
}: SudokuControlsProps) {
  return (
    <div className="sudoku-controls">
      <button
        type="button"
        className="sudoku-control sudoku-mode"
        aria-label="Draft mode"
        aria-pressed={mode === 'draft'}
        disabled={disabled}
        onClick={() => {
          dispatch({ type: 'toggleMode' });
        }}
      >
        <span
          className={mode === 'edit' ? 'sudoku-mode-option--active' : undefined}
        >
          Edit
        </span>
        <span
          className={
            mode === 'draft' ? 'sudoku-mode-option--active' : undefined
          }
        >
          Draft
        </span>
      </button>
      <button
        type="button"
        className="sudoku-control"
        disabled={disabled}
        onClick={() => {
          dispatch({ type: 'erase' });
        }}
      >
        Erase
      </button>
      <button
        type="button"
        className="sudoku-control"
        disabled={disabled}
        onClick={() => {
          dispatch({ type: 'check' });
        }}
      >
        Check
      </button>
    </div>
  );
}
