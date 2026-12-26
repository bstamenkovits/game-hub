import { describe, expect, it } from 'vitest';
import { createEmptyGrid, getOtherTile, type Cell, type Grid } from './board';
import { mergeBoard } from './checks';
import { generatePuzzle } from './generate';
import { NO_HINT_TEXT, getHint } from './hint';
import {
  DEFAULT_LEVEL,
  DEFAULT_SIZE,
  createGame,
  createPickerState,
  reduceTakuzu,
  type GameState,
  type TakuzuAction,
  type TakuzuState,
} from './game';

/** `b` = blue, `g` = green, `.` = empty. Whitespace is ignored. */
function parseGrid(text: string): Grid {
  return text
    .replace(/\s/g, '')
    .split('')
    .map((char): Cell => {
      if (char === 'b') return 'blue';
      if (char === 'g') return 'green';
      return null;
    });
}

const SOLUTION = parseGrid(`
  bbgbgg
  bbggbg
  ggbbgb
  bgbbgg
  gbggbb
  ggbgbb
`);

/** Givens: every third cell of the solution. */
const GIVENS: Grid = SOLUTION.map((cell, cellIdx) =>
  cellIdx % 3 === 0 ? cell : null,
);

const GIVEN_IDX = 0; // Given blue.
const EMPTY_IDX = 1; // Solution blue.
const OTHER_EMPTY_IDX = 2; // Solution green.

/** Player values that fill every empty cell with the solution. */
const SOLVED_VALUES: Grid = SOLUTION.map((cell, cellIdx) =>
  GIVENS[cellIdx] === null ? cell : null,
);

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

function createTestGame(overrides: Partial<GameState> = {}): GameState {
  return {
    size: 6,
    level: 'easy',
    givens: GIVENS,
    values: createEmptyGrid(6),
    solved: false,
    confirmOpen: false,
    solvedDialogOpen: false,
    hint: null,
    ...overrides,
  };
}

function createGameState(overrides: Partial<GameState> = {}): TakuzuState {
  return freezeDeep({ screen: 'game', game: createTestGame(overrides) });
}

function applyActions(
  state: TakuzuState,
  actions: readonly TakuzuAction[],
): TakuzuState {
  return actions.reduce(reduceTakuzu, state);
}

function getGame(state: TakuzuState): GameState {
  if (state.screen !== 'game') {
    throw new Error('Expected the game screen');
  }
  return state.game;
}

/** Values with every empty cell solved except `cellIdx`. */
function getValuesWithout(cellIdx: number): Grid {
  return SOLVED_VALUES.map((value, valueIdx) =>
    valueIdx === cellIdx ? null : value,
  );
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
    expect(reduceTakuzu(picker, { type: 'pickSize', size: 6 })).toBe(picker);
    expect(reduceTakuzu(picker, { type: 'pickLevel', level: 'easy' })).toBe(
      picker,
    );
  });

  it('start creates a game with the picked size and level', () => {
    const state = applyActions(picker, [
      { type: 'pickSize', size: 8 },
      { type: 'pickLevel', level: 'medium' },
      { type: 'start', seed: 42 },
    ]);
    const game = getGame(state);

    expect(game.size).toBe(8);
    expect(game.level).toBe('medium');
    expect(game.givens).toHaveLength(64);
    expect(game.values.every((value) => value === null)).toBe(true);
    expect(game.solved).toBe(false);
    expect(game.confirmOpen).toBe(false);
    expect(game.hint).toBeNull();
    expect(game).not.toHaveProperty('solution');
  });

  it('start is deterministic for the same seed', () => {
    expect(reduceTakuzu(picker, { type: 'start', seed: 7 })).toEqual(
      reduceTakuzu(picker, { type: 'start', seed: 7 }),
    );
  });

  it('ignores game actions', () => {
    expect(reduceTakuzu(picker, { type: 'tapCell', cellIdx: 0 })).toBe(picker);
  });
});

describe('createGame', () => {
  it('is deterministic for the same seed', () => {
    expect(createGame(6, 'easy', 3)).toEqual(createGame(6, 'easy', 3));
  });
});

describe('tapCell', () => {
  it('cycles empty → blue → green → empty', () => {
    const tap: TakuzuAction = { type: 'tapCell', cellIdx: EMPTY_IDX };
    const states = [1, 2, 3].map((count) =>
      applyActions(createGameState(), new Array<TakuzuAction>(count).fill(tap)),
    );

    expect(states.map((state) => getGame(state).values[EMPTY_IDX])).toEqual([
      'blue',
      'green',
      null,
    ]);
  });

  it('does nothing on a given', () => {
    const state = createGameState();

    expect(reduceTakuzu(state, { type: 'tapCell', cellIdx: GIVEN_IDX })).toBe(
      state,
    );
  });

  it.each([-1, 36, 1.5])('does nothing for cell index %s', (cellIdx) => {
    const state = createGameState();

    expect(reduceTakuzu(state, { type: 'tapCell', cellIdx })).toBe(state);
  });

  it('solves the game when the last cell makes a valid full board', () => {
    const state = createGameState({ values: getValuesWithout(EMPTY_IDX) });
    const game = getGame(
      reduceTakuzu(state, { type: 'tapCell', cellIdx: EMPTY_IDX }),
    );

    expect(game.solved).toBe(true);
    expect(game.solvedDialogOpen).toBe(true);
  });

  it('does not solve a full board with a rule break', () => {
    // Blue where green belongs at OTHER_EMPTY_IDX: the full board breaks a rule.
    const values = getValuesWithout(EMPTY_IDX).map((value, cellIdx) =>
      cellIdx === OTHER_EMPTY_IDX ? 'blue' : value,
    );
    const game = getGame(
      reduceTakuzu(createGameState({ values }), {
        type: 'tapCell',
        cellIdx: EMPTY_IDX,
      }),
    );

    expect(game.solved).toBe(false);
    expect(game.solvedDialogOpen).toBe(false);
  });

  it('is locked after a win', () => {
    const state = createGameState({ values: SOLVED_VALUES, solved: true });

    expect(reduceTakuzu(state, { type: 'tapCell', cellIdx: EMPTY_IDX })).toBe(
      state,
    );
  });
});

describe('solved dialog', () => {
  it('stays closed on a tap that does not solve the board', () => {
    const game = getGame(
      reduceTakuzu(createGameState(), { type: 'tapCell', cellIdx: EMPTY_IDX }),
    );

    expect(game.solvedDialogOpen).toBe(false);
  });

  it('close hides the dialog and keeps the solved board', () => {
    const state = createGameState({
      values: SOLVED_VALUES,
      solved: true,
      solvedDialogOpen: true,
    });
    const game = getGame(reduceTakuzu(state, { type: 'closeSolvedDialog' }));

    expect(game.solvedDialogOpen).toBe(false);
    expect(game.solved).toBe(true);
    expect(game.values).toEqual(SOLVED_VALUES);
  });

  it('close without an open dialog does nothing', () => {
    const state = createGameState();

    expect(reduceTakuzu(state, { type: 'closeSolvedDialog' })).toBe(state);
  });

  it('new game from the open dialog goes to the picker', () => {
    const state = createGameState({
      values: SOLVED_VALUES,
      solved: true,
      solvedDialogOpen: true,
    });

    expect(reduceTakuzu(state, { type: 'requestNewGame' }).screen).toBe(
      'picker',
    );
  });
});

describe('new game', () => {
  const inputValues = createEmptyGrid(6).map((value, cellIdx) =>
    cellIdx === EMPTY_IDX ? 'blue' : value,
  );

  it('goes to the picker with the current size and level without input', () => {
    const state = createGameState({ size: 6, level: 'hard' });

    expect(reduceTakuzu(state, { type: 'requestNewGame' })).toEqual({
      screen: 'picker',
      size: 6,
      level: 'hard',
    });
  });

  it('goes to the picker after a win', () => {
    const state = createGameState({ values: SOLVED_VALUES, solved: true });

    expect(reduceTakuzu(state, { type: 'requestNewGame' }).screen).toBe(
      'picker',
    );
  });

  it('opens the dialog when the player has input', () => {
    const state = createGameState({ values: inputValues });

    expect(
      getGame(reduceTakuzu(state, { type: 'requestNewGame' })).confirmOpen,
    ).toBe(true);
  });

  it('confirm goes to the picker', () => {
    const state = createGameState({ values: inputValues, confirmOpen: true });

    expect(reduceTakuzu(state, { type: 'confirmNewGame' }).screen).toBe(
      'picker',
    );
  });

  it('confirm without an open dialog does nothing', () => {
    const state = createGameState({ values: inputValues });

    expect(reduceTakuzu(state, { type: 'confirmNewGame' })).toBe(state);
  });

  it('cancel closes the dialog and keeps the game', () => {
    const state = createGameState({ values: inputValues, confirmOpen: true });
    const game = getGame(reduceTakuzu(state, { type: 'cancelNewGame' }));

    expect(game.confirmOpen).toBe(false);
    expect(game.values).toEqual(inputValues);
  });

  it('ignores picker actions on the game screen', () => {
    const state = createGameState();

    expect(reduceTakuzu(state, { type: 'pickSize', size: 8 })).toBe(state);
    expect(reduceTakuzu(state, { type: 'start', seed: 1 })).toBe(state);
  });
});

describe('requestHint', () => {
  // GIVENS above cannot be solved by logic, so the hint tests use a generated puzzle.
  const PUZZLE = generatePuzzle(6, 'easy', 1);
  const PUZZLE_EMPTY_IDX = PUZZLE.givens.indexOf(null);
  const PUZZLE_GIVEN_IDX = PUZZLE.givens.findIndex((given) => given !== null);
  const PUZZLE_WRONG_TILE = getOtherTile(
    PUZZLE.solution[PUZZLE_EMPTY_IDX] ?? 'blue',
  );

  function createHintState(overrides: Partial<GameState> = {}): TakuzuState {
    return createGameState({ givens: PUZZLE.givens, ...overrides });
  }

  it('shows the hint for the current board', () => {
    const game = getGame(
      reduceTakuzu(createHintState(), { type: 'requestHint' }),
    );

    expect(game.hint).toEqual(getHint(PUZZLE.givens, PUZZLE.solution, 6));
    expect(game.hint?.kind).toBe('deduction');
  });

  it('does not change the board', () => {
    const game = getGame(
      reduceTakuzu(createHintState(), { type: 'requestHint' }),
    );

    expect(game.values).toEqual(createEmptyGrid(6));
    expect(game.givens).toBe(PUZZLE.givens);
  });

  it('reports a wrong player tile', () => {
    const state = createHintState({
      values: createEmptyGrid(6).map((value, cellIdx) =>
        cellIdx === PUZZLE_EMPTY_IDX ? PUZZLE_WRONG_TILE : value,
      ),
    });
    const game = getGame(reduceTakuzu(state, { type: 'requestHint' }));

    expect(game.hint).toMatchObject({
      kind: 'wrongTile',
      cellIdx: PUZZLE_EMPTY_IDX,
    });
  });

  it('is unavailable when the givens cannot be solved by logic', () => {
    const game = getGame(
      reduceTakuzu(createGameState(), { type: 'requestHint' }),
    );

    expect(game.hint).toEqual({ kind: 'unavailable', text: NO_HINT_TEXT });
  });

  it('does nothing on a solved game', () => {
    const state = createGameState({ values: SOLVED_VALUES, solved: true });

    expect(reduceTakuzu(state, { type: 'requestHint' })).toBe(state);
  });

  it('is ignored on the picker', () => {
    const picker = freezeDeep(createPickerState(DEFAULT_SIZE, DEFAULT_LEVEL));

    expect(reduceTakuzu(picker, { type: 'requestHint' })).toBe(picker);
  });

  it('a cell change clears the hint', () => {
    const state = applyActions(createHintState(), [
      { type: 'requestHint' },
      { type: 'tapCell', cellIdx: PUZZLE_EMPTY_IDX },
    ]);

    expect(getGame(state).hint).toBeNull();
  });

  it('a tap on a given keeps the hint', () => {
    const hintState = reduceTakuzu(createHintState(), { type: 'requestHint' });

    expect(
      reduceTakuzu(hintState, { type: 'tapCell', cellIdx: PUZZLE_GIVEN_IDX }),
    ).toBe(hintState);
  });

  it('new game clears the hint', () => {
    const state = applyActions(createHintState(), [
      { type: 'requestHint' },
      { type: 'requestNewGame' },
    ]);

    expect(state.screen).toBe('picker');
  });
});

describe('test data', () => {
  it('SOLVED_VALUES fill the board with the solution', () => {
    expect(mergeBoard(GIVENS, SOLVED_VALUES)).toEqual(SOLUTION);
  });
});
