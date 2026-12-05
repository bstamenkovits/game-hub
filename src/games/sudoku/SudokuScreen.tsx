import { useReducer } from 'react';
import { Link } from 'react-router';
import type { Theme } from '../../theme/theme';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ChevronLeftIcon, PlusIcon } from './components/icons';
import { LevelPicker } from './components/LevelPicker';
import { NumberPad } from './components/NumberPad';
import { SudokuBoard } from './components/SudokuBoard';
import { SudokuControls } from './components/SudokuControls';
import { PICKER_STATE, reduceSudoku, type SudokuState } from './logic/game';
import type { Level } from './logic/generate';
import { loadSave } from './storage';
import { useSudokuEffects } from './useSudokuEffects';
import './sudoku.css';

const LEVEL_LABELS: Readonly<Record<Level, string>> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
};

/** Creates a random 32-bit seed for a new game. */
function createRandomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
}

/** Starts on the saved game when a valid save exists, else on the level picker. */
function initFromSave(): SudokuState {
  const game = loadSave();
  return game === null ? PICKER_STATE : { screen: 'game', game };
}

export interface SudokuScreenProps {
  /** App theme. Selects the control icons. */
  readonly theme: Theme;
  /** Seed source for new games. Tests pass a fixed seed. */
  readonly createSeed?: () => number;
}

export function SudokuScreen({
  theme,
  createSeed = createRandomSeed,
}: SudokuScreenProps) {
  const [state, dispatch] = useReducer(reduceSudoku, undefined, initFromSave);
  useSudokuEffects(state, dispatch);

  if (state.screen === 'picker') {
    return (
      <main className="sudoku-screen game-surface">
        <LevelPicker
          onPickLevel={(level) => {
            dispatch({ type: 'pickLevel', level, seed: createSeed() });
          }}
        />
      </main>
    );
  }

  const { game } = state;
  return (
    <main className="sudoku-screen game-surface">
      <div className="sudoku-top-area">
        <header className="sudoku-header">
          <Link
            to="/"
            className="sudoku-round-button"
            aria-label="Back to games"
          >
            <ChevronLeftIcon />
          </Link>
          <h1 className="sudoku-header-title">
            Sudoku · {LEVEL_LABELS[game.level]}
          </h1>
          <button
            type="button"
            className="sudoku-round-button"
            aria-label="New game"
            onClick={() => {
              dispatch({ type: 'requestNewGame' });
            }}
          >
            <PlusIcon />
          </button>
        </header>
        <p className="sudoku-message" role="status">
          {game.message?.text ?? ''}
        </p>
      </div>
      <div className="sudoku-board-area">
        <SudokuBoard game={game} dispatch={dispatch} />
      </div>
      <div className="sudoku-input-area">
        <SudokuControls
          mode={game.mode}
          theme={theme}
          disabled={game.solved}
          dispatch={dispatch}
        />
        <NumberPad disabled={game.solved} dispatch={dispatch} />
      </div>
      {game.confirmOpen && <ConfirmDialog dispatch={dispatch} />}
    </main>
  );
}
