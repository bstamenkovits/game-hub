import { describe, expect, it } from 'vitest';
import { createEmptyGrid, type Cell, type Grid } from './board';
import { mergeBoard } from './checks';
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
import { FUN_MESSAGES, SOLVED_MESSAGE } from './messages';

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
    checkMarks: [],
    solved: false,
    message: null,
    confirmOpen: false,
    rng: 12345,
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

/** Empty values with blue at EMPTY_IDX and OTHER_EMPTY_IDX: row 0 becomes `bbbb..`. */
const RUN_VALUES: Grid = createEmptyGrid(6).map((value, cellIdx) =>
  cellIdx === EMPTY_IDX || cellIdx === OTHER_EMPTY_IDX ? 'blue' : value,
);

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
    expect(game.checkMarks).toEqual([]);
    expect(game.solved).toBe(false);
    expect(game.message).toBeNull();
    expect(game.confirmOpen).toBe(false);
    expect(game).not.toHaveProperty('solution');
  });

  it('start is deterministic for the same seed', () => {
    expect(reduceTakuzu(picker, { type: 'start', seed: 7 })).toEqual(
      reduceTakuzu(picker, { type: 'start', seed: 7 }),
    );
  });

  it('ignores game actions', () => {
    expect(reduceTakuzu(picker, { type: 'tapCell', cellIdx: 0 })).toBe(picker);
    expect(reduceTakuzu(picker, { type: 'check' })).toBe(picker);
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

  it('clears the check mark of the tapped cell only', () => {
    const state = createGameState({
      checkMarks: [EMPTY_IDX, OTHER_EMPTY_IDX],
    });
    const game = getGame(
      reduceTakuzu(state, { type: 'tapCell', cellIdx: EMPTY_IDX }),
    );

    expect(game.checkMarks).toEqual([OTHER_EMPTY_IDX]);
  });

  it('solves the game when the last cell makes a valid full board', () => {
    const state = createGameState({ values: getValuesWithout(EMPTY_IDX) });
    const game = getGame(
      reduceTakuzu(state, { type: 'tapCell', cellIdx: EMPTY_IDX }),
    );

    expect(game.solved).toBe(true);
    expect(game.checkMarks).toEqual([]);
    expect(game.message?.text).toBe(SOLVED_MESSAGE);
  });

  it('replaces a fun message with "Solved" and a new id', () => {
    const state = createGameState({
      values: getValuesWithout(EMPTY_IDX),
      message: { text: FUN_MESSAGES[0] ?? '', id: 4 },
    });
    const game = getGame(
      reduceTakuzu(state, { type: 'tapCell', cellIdx: EMPTY_IDX }),
    );

    expect(game.message).toEqual({ text: SOLVED_MESSAGE, id: 5 });
  });

  it('does not solve a full board with a rule break and shows no message', () => {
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
    expect(game.message).toBeNull();
    expect(game.checkMarks).toEqual([]);
  });

  it('is locked after a win', () => {
    const state = createGameState({ values: SOLVED_VALUES, solved: true });

    expect(reduceTakuzu(state, { type: 'tapCell', cellIdx: EMPTY_IDX })).toBe(
      state,
    );
  });
});

describe('check', () => {
  it('marks rule breaks and shows no message', () => {
    // Row 0: givens b at 0 and 3, player b at 1 and 2 → four blue in a row.
    const state = createGameState({
      values: RUN_VALUES,
      message: { text: 'old', id: 1 },
    });
    const game = getGame(reduceTakuzu(state, { type: 'check' }));

    expect(game.checkMarks).toEqual([0, 1, 2, 3]);
    expect(game.message).toBeNull();
  });

  it('does not mark a wrong cell that breaks no rule', () => {
    // Solution at EMPTY_IDX is blue. Green there breaks no rule yet.
    const values = createEmptyGrid(6).map((value, cellIdx) =>
      cellIdx === EMPTY_IDX ? 'green' : value,
    );
    const game = getGame(
      reduceTakuzu(createGameState({ values }), { type: 'check' }),
    );

    expect(game.checkMarks).toEqual([]);
  });

  it('shows a fun message from the seeded RNG when nothing breaks a rule', () => {
    const state = createGameState();
    const first = getGame(reduceTakuzu(state, { type: 'check' }));
    const again = getGame(reduceTakuzu(state, { type: 'check' }));

    expect(FUN_MESSAGES).toContain(first.message?.text);
    expect(first.message).toEqual(again.message);
    expect(first.rng).not.toBe(12345);
  });

  it('gives each message a new id', () => {
    const game = getGame(
      applyActions(createGameState(), [{ type: 'check' }, { type: 'check' }]),
    );

    expect(game.message?.id).toBe(2);
  });

  it('replaces the marks on the next check', () => {
    const game = getGame(
      applyActions(createGameState({ values: RUN_VALUES }), [
        { type: 'check' },
        { type: 'tapCell', cellIdx: OTHER_EMPTY_IDX },
        { type: 'check' },
      ]),
    );

    // OTHER_EMPTY_IDX is now green: no rule break is left.
    expect(game.checkMarks).toEqual([]);
  });

  it('solves a valid full board (for example from a save)', () => {
    const game = getGame(
      reduceTakuzu(createGameState({ values: SOLVED_VALUES }), {
        type: 'check',
      }),
    );

    expect(game.solved).toBe(true);
    expect(game.message?.text).toBe(SOLVED_MESSAGE);
  });

  it('does nothing after a win', () => {
    const state = createGameState({ values: SOLVED_VALUES, solved: true });

    expect(reduceTakuzu(state, { type: 'check' })).toBe(state);
  });
});

describe('hideMessage', () => {
  it('clears the message', () => {
    const state = createGameState({ message: { text: 'x', id: 1 } });

    expect(
      getGame(reduceTakuzu(state, { type: 'hideMessage' })).message,
    ).toBeNull();
  });

  it('returns the same state without a message', () => {
    const state = createGameState();

    expect(reduceTakuzu(state, { type: 'hideMessage' })).toBe(state);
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

describe('test data', () => {
  it('SOLVED_VALUES fill the board with the solution', () => {
    expect(mergeBoard(GIVENS, SOLVED_VALUES)).toEqual(SOLUTION);
  });
});
