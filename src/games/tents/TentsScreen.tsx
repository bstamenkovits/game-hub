import { useReducer } from 'react';
import { Link } from 'react-router';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ChevronLeftIcon, LightbulbIcon, PlusIcon } from './components/icons';
import { SolvedDialog } from './components/SolvedDialog';
import { TentsBoard } from './components/TentsBoard';
import {
  LEVEL_LABELS,
  TentsPicker,
  getSizeLabel,
} from './components/TentsPicker';
import {
  DEFAULT_LEVEL,
  DEFAULT_SIZE,
  createPickerState,
  reduceTents,
  type TentsState,
} from './logic/game';
import { loadSave, loadSettings } from './storage';
import { useTentsEffects } from './useTentsEffects';
import './tents.css';

/** Creates a random 32-bit seed for a new game. */
function createRandomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
}

/**
 * Starts on the saved game when a valid save exists. Else starts on the picker with the
 * size and level of the last started game, or 6x6 Easy.
 */
function initFromSave(): TentsState {
  const game = loadSave();
  if (game !== null) {
    return { screen: 'game', game };
  }
  const settings = loadSettings();
  return createPickerState(
    settings?.size ?? DEFAULT_SIZE,
    settings?.level ?? DEFAULT_LEVEL,
  );
}

export interface TentsScreenProps {
  /** Seed source for new games. Tests pass a fixed seed. */
  readonly createSeed?: () => number;
}

export function TentsScreen({
  createSeed = createRandomSeed,
}: TentsScreenProps) {
  const [state, dispatch] = useReducer(reduceTents, undefined, initFromSave);
  useTentsEffects(state);

  if (state.screen === 'picker') {
    return (
      <main className="tents-screen game-surface">
        <TentsPicker
          size={state.size}
          level={state.level}
          onPickSize={(size) => {
            dispatch({ type: 'pickSize', size });
          }}
          onPickLevel={(level) => {
            dispatch({ type: 'pickLevel', level });
          }}
          onStart={() => {
            dispatch({ type: 'start', seed: createSeed() });
          }}
        />
      </main>
    );
  }

  const { game } = state;
  return (
    <main className="tents-screen game-surface">
      <div className="tents-top-area">
        <header className="tents-header">
          <Link
            to="/"
            className="tents-round-button"
            aria-label="Back to games"
          >
            <ChevronLeftIcon />
          </Link>
          <h1 className="tents-header-title">
            Tents · {getSizeLabel(game.puzzle.size)} ·{' '}
            {LEVEL_LABELS[game.level]}
          </h1>
          <button
            type="button"
            className="tents-round-button"
            aria-label="New game"
            onClick={() => {
              dispatch({ type: 'requestNewGame' });
            }}
          >
            <PlusIcon />
          </button>
        </header>
        <p className="tents-message" role="status">
          {game.hint?.text ?? ''}
        </p>
      </div>
      <div className="tents-board-area">
        <TentsBoard game={game} dispatch={dispatch} />
      </div>
      <div className="tents-bottom-area">
        <button
          type="button"
          className="tents-round-button"
          aria-label="Hint"
          disabled={game.solved}
          onClick={() => {
            dispatch({ type: 'requestHint' });
          }}
        >
          <LightbulbIcon />
        </button>
      </div>
      {game.confirmOpen && <ConfirmDialog dispatch={dispatch} />}
      {game.solvedDialogOpen && <SolvedDialog dispatch={dispatch} />}
    </main>
  );
}
