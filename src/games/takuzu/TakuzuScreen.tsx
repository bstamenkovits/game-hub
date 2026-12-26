import { useReducer } from 'react';
import { Link } from 'react-router';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ChevronLeftIcon, LightbulbIcon, PlusIcon } from './components/icons';
import { SolvedDialog } from './components/SolvedDialog';
import { TakuzuBoard } from './components/TakuzuBoard';
import {
  LEVEL_LABELS,
  TakuzuPicker,
  getSizeLabel,
} from './components/TakuzuPicker';
import {
  DEFAULT_LEVEL,
  DEFAULT_SIZE,
  createPickerState,
  reduceTakuzu,
  type TakuzuState,
} from './logic/game';
import { loadSave, loadSettings } from './storage';
import { useTakuzuEffects } from './useTakuzuEffects';
import './takuzu.css';

/** Creates a random 32-bit seed for a new game. */
function createRandomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
}

/**
 * Starts on the saved game when a valid save exists. Else starts on the picker with the
 * size and level of the last started game, or 6x6 Easy.
 */
function initFromSave(): TakuzuState {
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

export interface TakuzuScreenProps {
  /** Seed source for new games. Tests pass a fixed seed. */
  readonly createSeed?: () => number;
}

export function TakuzuScreen({
  createSeed = createRandomSeed,
}: TakuzuScreenProps) {
  const [state, dispatch] = useReducer(reduceTakuzu, undefined, initFromSave);
  useTakuzuEffects(state);

  if (state.screen === 'picker') {
    return (
      <main className="takuzu-screen game-surface">
        <TakuzuPicker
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
    <main className="takuzu-screen game-surface">
      <div className="takuzu-top-area">
        <header className="takuzu-header">
          <Link
            to="/"
            className="takuzu-round-button"
            aria-label="Back to games"
          >
            <ChevronLeftIcon />
          </Link>
          <h1 className="takuzu-header-title">
            Takuzu · {getSizeLabel(game.size)} · {LEVEL_LABELS[game.level]}
          </h1>
          <button
            type="button"
            className="takuzu-round-button"
            aria-label="New game"
            onClick={() => {
              dispatch({ type: 'requestNewGame' });
            }}
          >
            <PlusIcon />
          </button>
        </header>
        <p className="takuzu-message" role="status">
          {game.hint?.text ?? ''}
        </p>
      </div>
      <div className="takuzu-board-area">
        <TakuzuBoard game={game} dispatch={dispatch} />
      </div>
      <div className="takuzu-bottom-area">
        <button
          type="button"
          className="takuzu-round-button"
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
