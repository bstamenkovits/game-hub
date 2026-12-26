import { useReducer } from 'react';
import { Link } from 'react-router';
import { ConfirmDialog } from './components/ConfirmDialog';
import { GeneratingView } from './components/GeneratingView';
import { ChevronLeftIcon, LightbulbIcon, PlusIcon } from './components/icons';
import { SolvedDialog } from './components/SolvedDialog';
import { StarBattleBoard } from './components/StarBattleBoard';
import {
  LEVEL_LABELS,
  StarBattlePicker,
  getSizeLabel,
  getStarCountLabel,
} from './components/StarBattlePicker';
import {
  DEFAULT_REQUEST,
  createPickerState,
  reduceStarBattle,
  type StarBattleState,
} from './logic/game';
import {
  startGeneration as startWorkerGeneration,
  type StartGeneration,
} from './startGeneration';
import { loadSave, loadSettings } from './storage';
import { useStarBattleEffects } from './useStarBattleEffects';
import './star-battle.css';

/** Creates a random 32-bit seed for a new game. */
function createRandomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
}

/**
 * Starts on the saved game when a valid save exists. Else starts on the picker with the
 * choices of the last started game, or 6x6, 1 star, Easy.
 */
function initFromSave(): StarBattleState {
  const game = loadSave();
  return game === null
    ? createPickerState(loadSettings() ?? DEFAULT_REQUEST)
    : { screen: 'game', game };
}

export interface StarBattleScreenProps {
  /** Seed source for new games. Tests pass a fixed seed. */
  readonly createSeed?: () => number;
  /** Puzzle source for new games. Tests pass a fake, because jsdom has no worker. */
  readonly startGeneration?: StartGeneration;
}

export function StarBattleScreen({
  createSeed = createRandomSeed,
  startGeneration = startWorkerGeneration,
}: StarBattleScreenProps) {
  const [state, dispatch] = useReducer(
    reduceStarBattle,
    undefined,
    initFromSave,
  );
  const boardInput = useStarBattleEffects(state, dispatch, startGeneration);

  if (state.screen === 'picker') {
    return (
      <main className="star-battle-screen game-surface">
        <StarBattlePicker
          request={state}
          dispatch={dispatch}
          onStart={() => {
            dispatch({ type: 'start', seed: createSeed() });
          }}
        />
      </main>
    );
  }

  if (state.screen === 'generating') {
    return (
      <main className="star-battle-screen game-surface">
        <GeneratingView failed={state.failed} dispatch={dispatch} />
      </main>
    );
  }

  const { game } = state;
  return (
    <main className="star-battle-screen game-surface">
      <div className="star-battle-top-area">
        <header className="star-battle-header">
          <Link
            to="/"
            className="star-battle-round-button"
            aria-label="Back to games"
          >
            <ChevronLeftIcon />
          </Link>
          <h1 className="star-battle-header-title">
            {getSizeLabel(game.size)} · {getStarCountLabel(game.starCount)} ·{' '}
            {LEVEL_LABELS[game.level]}
          </h1>
          <button
            type="button"
            className="star-battle-round-button"
            aria-label="New game"
            onClick={() => {
              dispatch({ type: 'requestNewGame' });
            }}
          >
            <PlusIcon />
          </button>
        </header>
        <p className="star-battle-message" role="status">
          {game.hint?.text ?? ''}
        </p>
      </div>
      <div className="star-battle-board-area">
        <StarBattleBoard game={game} input={boardInput} />
      </div>
      <div className="star-battle-bottom-area">
        <button
          type="button"
          className="star-battle-round-button"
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
