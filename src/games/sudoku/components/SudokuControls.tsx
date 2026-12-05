import type { Dispatch } from 'react';
import type { Theme } from '../../../theme/theme';
import type { Mode, SudokuAction } from '../logic/game';
import { CheckButton } from './CheckButton';
import { EraserIcon, PencilIcon, PencilSimpleIcon, TrashIcon } from './icons';

export interface SudokuControlsProps {
  readonly mode: Mode;
  readonly theme: Theme;
  readonly disabled: boolean;
  readonly dispatch: Dispatch<SudokuAction>;
}

/**
 * Draft mode toggle, Erase and Check buttons above the number pad.
 * Dark theme: round buttons. Light theme: minimal icon-only buttons.
 */
export function SudokuControls({
  mode,
  theme,
  disabled,
  dispatch,
}: SudokuControlsProps) {
  const isDraftMode = mode === 'draft';
  const isLightTheme = theme === 'light';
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
        {isLightTheme ? <PencilSimpleIcon /> : <PencilIcon />}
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
        {isLightTheme ? <EraserIcon /> : <TrashIcon />}
      </button>
      <CheckButton disabled={disabled} dispatch={dispatch} />
    </div>
  );
}
