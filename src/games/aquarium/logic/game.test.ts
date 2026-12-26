import { describe, expect, it } from 'vitest';
import { createEmptyMarks, type AquariumMark } from './aquariums';
import type { Puzzle } from './board';
import {
  DEFAULT_LEVEL,
  DEFAULT_SIZE,
  createGame,
  createPickerState,
  reduceAquarium,
  type AquariumAction,
  type AquariumState,
  type GameState,
} from './game';
import { generatePuzzle } from './generate';
import { NO_HINT_TEXT, getHint } from './hint';

/** Aquariums 0, 1 and 2 are full-width blocks of two rows. Water: none, 1 row, 2 rows. */
const PUZZLE: Puzzle = {
  size: 6,
  aquariumIdxs: Array.from({ length: 36 }, (_, cellIdx) =>
    Math.floor(cellIdx / 12),
  ),
  clues: [0, 0, 0, 6, 6, 6, 3, 3, 3, 3, 3, 3],
};

const EMPTY: AquariumMark = { waterRowCount: 0, dryRowCount: 0 };
const EMPTY_MARKS = createEmptyMarks(3);
const SOLVED_MARKS: readonly AquariumMark[] = [
  EMPTY,
  { waterRowCount: 1, dryRowCount: 0 },
  { waterRowCount: 2, dryRowCount: 0 },
];

/** Cells of aquarium 1: a cell in its upper and in its lower row. */
const UPPER_IDX = 12;
const LOWER_IDX = 18;

/** Freezes the state deeply, so any mutation in the reducer throws. */
function freezeDeep<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach((child: unknown) => {
      freezeDeep(child);
    });
    Object.freeze(value);
  }
  return value;
}

function createGameState(overrides: Partial<GameState> = {}): AquariumState {
  return freezeDeep({
    screen: 'game',
    game: {
      level: 'easy',
      puzzle: PUZZLE,
      marks: EMPTY_MARKS,
      tapMode: 'water',
      solved: false,
      confirmOpen: false,
      solvedDialogOpen: false,
      hint: null,
      ...overrides,
    },
  });
}

function applyActions(
  state: AquariumState,
  actions: readonly AquariumAction[],
): AquariumState {
  return actions.reduce(reduceAquarium, state);
}

function getGame(state: AquariumState): GameState {
  if (state.screen !== 'game') {
    throw new Error('Expected the game screen');
  }
  return state.game;
}

describe('picker', () => {
  const picker = freezeDeep(createPickerState(DEFAULT_SIZE, DEFAULT_LEVEL));

  it('defaults to 6x6 Easy', () => {
    expect(picker).toEqual({ screen: 'picker', size: 6, level: 'easy' });
  });

  it('pickSize and pickLevel change the selection', () => {
    const state = applyActions(picker, [
      { type: 'pickSize', size: 10 },
      { type: 'pickLevel', level: 'hard' },
    ]);

    expect(state).toEqual({ screen: 'picker', size: 10, level: 'hard' });
  });

  it('returns the same state for the current selection', () => {
    expect(reduceAquarium(picker, { type: 'pickSize', size: 6 })).toBe(picker);
    expect(reduceAquarium(picker, { type: 'pickLevel', level: 'easy' })).toBe(
      picker,
    );
  });

  it('start creates a game with the picked size and level', () => {
    const game = getGame(
      applyActions(picker, [
        { type: 'pickSize', size: 8 },
        { type: 'pickLevel', level: 'medium' },
        { type: 'start', seed: 42 },
      ]),
    );

    expect(game).toEqual({
      level: 'medium',
      puzzle: generatePuzzle(8, 'medium', 42).puzzle,
      marks: createEmptyMarks(new Set(game.puzzle.aquariumIdxs).size),
      tapMode: 'water',
      solved: false,
      confirmOpen: false,
      solvedDialogOpen: false,
      hint: null,
    });
  });

  it('ignores game actions', () => {
    for (const action of [
      { type: 'tapCell', cellIdx: 0 },
      { type: 'pickTapMode', tapMode: 'dry' },
      { type: 'requestHint' },
    ] as const) {
      expect(reduceAquarium(picker, action)).toBe(picker);
    }
  });
});

describe('createGame', () => {
  it('is deterministic for the same seed', () => {
    expect(createGame(6, 'easy', 3)).toEqual(createGame(6, 'easy', 3));
  });
});

describe('pickTapMode', () => {
  it('changes the mode and keeps the hint and the marks', () => {
    const state = createGameState({
      hint: { kind: 'unavailable', text: NO_HINT_TEXT },
    });
    const game = getGame(
      reduceAquarium(state, { type: 'pickTapMode', tapMode: 'dry' }),
    );

    expect(game).toEqual({ ...getGame(state), tapMode: 'dry' });
  });

  it('does nothing for the current mode', () => {
    const state = createGameState();

    expect(
      reduceAquarium(state, { type: 'pickTapMode', tapMode: 'water' }),
    ).toBe(state);
  });

  it('does nothing after a win', () => {
    const state = createGameState({ marks: SOLVED_MARKS, solved: true });

    expect(reduceAquarium(state, { type: 'pickTapMode', tapMode: 'dry' })).toBe(
      state,
    );
  });
});

describe('tapCell', () => {
  it('places and removes water in one aquarium', () => {
    const tap: AquariumAction = { type: 'tapCell', cellIdx: UPPER_IDX };
    const waterState = reduceAquarium(createGameState(), tap);

    expect(getGame(waterState).marks).toEqual([
      EMPTY,
      { waterRowCount: 2, dryRowCount: 0 },
      EMPTY,
    ]);
    expect(getGame(reduceAquarium(waterState, tap)).marks).toEqual([
      EMPTY,
      { waterRowCount: 1, dryRowCount: 0 },
      EMPTY,
    ]);
  });

  it('places X in X mode, without water', () => {
    const game = getGame(
      reduceAquarium(createGameState({ tapMode: 'dry' }), {
        type: 'tapCell',
        cellIdx: UPPER_IDX,
      }),
    );

    expect(game.marks).toEqual([
      EMPTY,
      { waterRowCount: 0, dryRowCount: 1 },
      EMPTY,
    ]);
  });

  it.each([-1, 36, 1.5])('does nothing for cell index %s', (cellIdx) => {
    const state = createGameState();

    expect(reduceAquarium(state, { type: 'tapCell', cellIdx })).toBe(state);
  });

  it('solves the game when all clues match, without any X', () => {
    const state = createGameState({ marks: SOLVED_MARKS.with(1, EMPTY) });
    const game = getGame(
      reduceAquarium(state, { type: 'tapCell', cellIdx: LOWER_IDX }),
    );

    expect(game.marks).toEqual(SOLVED_MARKS);
    expect(game.solved).toBe(true);
    expect(game.solvedDialogOpen).toBe(true);
  });

  it('does not solve the game with too much water', () => {
    const state = createGameState({ marks: SOLVED_MARKS.with(1, EMPTY) });
    const game = getGame(
      reduceAquarium(state, { type: 'tapCell', cellIdx: UPPER_IDX }),
    );

    expect(game.solved).toBe(false);
    expect(game.solvedDialogOpen).toBe(false);
  });

  it('is locked after a win', () => {
    const state = createGameState({ marks: SOLVED_MARKS, solved: true });

    expect(reduceAquarium(state, { type: 'tapCell', cellIdx: 0 })).toBe(state);
  });
});

describe('solved dialog', () => {
  const solvedState = createGameState({
    marks: SOLVED_MARKS,
    solved: true,
    solvedDialogOpen: true,
  });

  it('close hides the dialog and keeps the solved board', () => {
    const game = getGame(
      reduceAquarium(solvedState, { type: 'closeSolvedDialog' }),
    );

    expect(game.solvedDialogOpen).toBe(false);
    expect(game.solved).toBe(true);
    expect(game.marks).toEqual(SOLVED_MARKS);
  });

  it('close without an open dialog does nothing', () => {
    const state = createGameState();

    expect(reduceAquarium(state, { type: 'closeSolvedDialog' })).toBe(state);
  });

  it('new game from the open dialog goes to the picker', () => {
    expect(reduceAquarium(solvedState, { type: 'requestNewGame' })).toEqual({
      screen: 'picker',
      size: 6,
      level: 'easy',
    });
  });
});

describe('new game', () => {
  it('goes to the picker with the current size and level without input', () => {
    // A mode change is not player input.
    const state = createGameState({ level: 'hard', tapMode: 'dry' });

    expect(reduceAquarium(state, { type: 'requestNewGame' })).toEqual({
      screen: 'picker',
      size: 6,
      level: 'hard',
    });
  });

  it.each([
    ['water', { waterRowCount: 1, dryRowCount: 0 }],
    ['X', { waterRowCount: 0, dryRowCount: 1 }],
  ])('opens the dialog when the board has %s', (_, mark) => {
    const state = createGameState({ marks: EMPTY_MARKS.with(0, mark) });

    expect(
      getGame(reduceAquarium(state, { type: 'requestNewGame' })).confirmOpen,
    ).toBe(true);
  });

  it('confirm goes to the picker', () => {
    const state = createGameState({ confirmOpen: true });

    expect(reduceAquarium(state, { type: 'confirmNewGame' }).screen).toBe(
      'picker',
    );
  });

  it('confirm and cancel without an open dialog do nothing', () => {
    const state = createGameState();

    expect(reduceAquarium(state, { type: 'confirmNewGame' })).toBe(state);
    expect(reduceAquarium(state, { type: 'cancelNewGame' })).toBe(state);
  });

  it('cancel closes the dialog and keeps the game', () => {
    const state = createGameState({ confirmOpen: true });

    expect(getGame(reduceAquarium(state, { type: 'cancelNewGame' }))).toEqual({
      ...getGame(state),
      confirmOpen: false,
    });
  });

  it('ignores picker actions on the game screen', () => {
    const state = createGameState();

    expect(reduceAquarium(state, { type: 'pickSize', size: 8 })).toBe(state);
    expect(reduceAquarium(state, { type: 'pickLevel', level: 'hard' })).toBe(
      state,
    );
    expect(reduceAquarium(state, { type: 'start', seed: 1 })).toBe(state);
  });
});

describe('requestHint', () => {
  it('shows the hint for the current marks and keeps the marks', () => {
    const game = getGame(
      reduceAquarium(createGameState(), { type: 'requestHint' }),
    );

    expect(game.hint).toEqual(getHint(PUZZLE, EMPTY_MARKS, SOLVED_MARKS));
    expect(game.hint?.kind).toBe('deduction');
    expect(game.marks).toBe(EMPTY_MARKS);
  });

  it('reports a wrong mark', () => {
    const state = createGameState({
      marks: EMPTY_MARKS.with(0, { waterRowCount: 1, dryRowCount: 0 }),
    });

    expect(
      getGame(reduceAquarium(state, { type: 'requestHint' })).hint?.kind,
    ).toBe('wrongMark');
  });

  it('is unavailable when logic cannot solve the puzzle', () => {
    const state = createGameState({
      puzzle: { ...PUZZLE, clues: [1, ...PUZZLE.clues.slice(1)] },
    });

    expect(
      getGame(reduceAquarium(state, { type: 'requestHint' })).hint,
    ).toEqual({ kind: 'unavailable', text: NO_HINT_TEXT });
  });

  it('does nothing on a solved game', () => {
    const state = createGameState({ marks: SOLVED_MARKS, solved: true });

    expect(reduceAquarium(state, { type: 'requestHint' })).toBe(state);
  });

  it('a tap clears the hint', () => {
    const state = applyActions(createGameState(), [
      { type: 'requestHint' },
      { type: 'tapCell', cellIdx: UPPER_IDX },
    ]);

    expect(getGame(state).hint).toBeNull();
  });
});
