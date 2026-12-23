import type { Dispatch } from 'react';
import type { Mode, SudokuAction } from '../logic/game';
import { CheckButton } from './CheckButton';
import { EraserIcon, PencilIcon } from './icons';

export interface SudokuControlsProps {
  readonly mode: Mode;
  readonly disabled: boolean;
  readonly dispatch: Dispatch<SudokuAction>;
}

/**
 * Draft mode toggle, Erase and Check buttons above the number pad.
 * Icon-only buttons with no background, the same in both themes.
 */
export function SudokuControls({
  mode,
  disabled,
  dispatch,
}: SudokuControlsProps) {
  const isDraftMode = mode === 'draft';
  return (
    <div className="sudoku-controls">
      <button
        type="button"
        className={
          isDraftMode
            ? 'sudoku-round-button sudoku-round-button--active'
            : 'sudoku-round-button'
        }
        aria-label="Draft mode"
        aria-pressed={isDraftMode}
        disabled={disabled}
        onClick={() => {
          dispatch({ type: 'toggleMode' });
        }}
      >
        <PencilIcon />
      </button>
      <button
        type="button"
        className="sudoku-round-button"
        aria-label="Erase"
        disabled={disabled}
        onClick={() => {
          dispatch({ type: 'erase' });
        }}
      >
        <EraserIcon />
      </button>
      <CheckButton disabled={disabled} dispatch={dispatch} />
    </div>
  );
}
