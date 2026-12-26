import { useReducer } from 'react';
import { Link } from 'react-router';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ChevronLeftIcon, LightbulbIcon, PlusIcon } from './components/icons';
import { SolvedDialog } from './components/SolvedDialog';
import { TapModeSwitch } from './components/TapModeSwitch';
import { AquariumBoard } from './components/AquariumBoard';
import {
  LEVEL_LABELS,
  AquariumPicker,
  getSizeLabel,
} from './components/AquariumPicker';
import {
  DEFAULT_LEVEL,
  DEFAULT_SIZE,
  createPickerState,
  reduceAquarium,
  type AquariumState,
} from './logic/game';
import { loadSave, loadSettings } from './storage';
import { useAquariumEffects } from './useAquariumEffects';
import './aquarium.css';

/** Creates a random 32-bit seed for a new game. */
function createRandomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
}

/**
 * Starts on the saved game when a valid save exists. Else starts on the picker with the
 * size and level of the last started game, or 6x6 Easy.
 */
function initFromSave(): AquariumState {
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

export interface AquariumScreenProps {
  /** Seed source for new games. Tests pass a fixed seed. */
  readonly createSeed?: () => number;
}

export function AquariumScreen({
  createSeed = createRandomSeed,
}: AquariumScreenProps) {
  const [state, dispatch] = useReducer(reduceAquarium, undefined, initFromSave);
  useAquariumEffects(state);

  if (state.screen === 'picker') {
    return (
      <main className="aquarium-screen game-surface">
        <AquariumPicker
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
    <main className="aquarium-screen game-surface">
      <div className="aquarium-top-area">
        <header className="aquarium-header">
          <Link
            to="/"
            className="aquarium-round-button"
            aria-label="Back to games"
          >
            <ChevronLeftIcon />
          </Link>
          <h1 className="aquarium-header-title">
            Aquarium · {getSizeLabel(game.puzzle.size)} ·{' '}
            {LEVEL_LABELS[game.level]}
          </h1>
          <button
            type="button"
            className="aquarium-round-button"
            aria-label="New game"
            onClick={() => {
              dispatch({ type: 'requestNewGame' });
            }}
          >
            <PlusIcon />
          </button>
        </header>
        <p className="aquarium-message" role="status">
          {game.hint?.text ?? ''}
        </p>
      </div>
      <div className="aquarium-board-area">
        <AquariumBoard game={game} dispatch={dispatch} />
      </div>
      <div className="aquarium-bottom-area">
        <TapModeSwitch
          tapMode={game.tapMode}
          isLocked={game.solved}
          dispatch={dispatch}
        />
        <button
          type="button"
          className="aquarium-round-button"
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
