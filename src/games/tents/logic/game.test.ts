import { describe, expect, it } from 'vitest';
import { createEmptyGrid, type Cell, type Grid } from './board';
import {
  DEFAULT_LEVEL,
  DEFAULT_SIZE,
  createGame,
  createPickerState,
  hasPlayerInput,
  reduceTents,
  type GameState,
  type TentsAction,
  type TentsState,
} from './game';
import { generatePuzzle } from './generate';
import { NO_HINT_TEXT, getHint } from './hint';
import { TECHNIQUE_ORDER, solveByLogic } from './logicSolver';

const { puzzle: PUZZLE, tents: SOLVED_TENTS } = generatePuzzle(6, 'easy', 1);
const SOLUTION: Grid = solveByLogic(PUZZLE, TECHNIQUE_ORDER) ?? [];
const EMPTY = createEmptyGrid(6);

const TREE_IDX = PUZZLE.treeIdxs[0] ?? -1;
const TENT_IDX = SOLUTION.indexOf('tent');
const GRASS_IDX = SOLUTION.indexOf('grass');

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

function createGameState(overrides: Partial<GameState> = {}): TentsState {
  return freezeDeep({
    screen: 'game',
    game: { ...createGame(6, 'easy', 1), ...overrides },
  });
}

function applyActions(
  state: TentsState,
  actions: readonly TentsAction[],
): TentsState {
  return actions.reduce(reduceTents, state);
}

function getGame(state: TentsState): GameState {
  if (state.screen !== 'game') {
    throw new Error('Expected the game screen');
  }
  return state.game;
}

function setCell(values: Grid, cellIdx: number, cell: Cell): Grid {
  return values.map((value, valueIdx) => (valueIdx === cellIdx ? cell : value));
}

describe('picker', () => {
  const picker = freezeDeep(createPickerState(DEFAULT_SIZE, DEFAULT_LEVEL));

  it('defaults to 6x6 Easy', () => {
    expect(picker).toEqual({ screen: 'picker', size: 6, level: 'easy' });
  });

  it('returns the same state for the current selection', () => {
    expect(reduceTents(picker, { type: 'pickSize', size: 6 })).toBe(picker);
    expect(reduceTents(picker, { type: 'pickLevel', level: 'easy' })).toBe(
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
      values: createEmptyGrid(8),
      solved: false,
      confirmOpen: false,
      solvedDialogOpen: false,
      hint: null,
    });
  });

  it('ignores game actions', () => {
    expect(reduceTents(picker, { type: 'tapCell', cellIdx: 0 })).toBe(picker);
    expect(reduceTents(picker, { type: 'requestHint' })).toBe(picker);
  });
});

describe('tapCell', () => {
  it('cycles empty → grass → tent → empty', () => {
    const tap: TentsAction = { type: 'tapCell', cellIdx: GRASS_IDX };
    const states = [1, 2, 3].map((count) =>
      applyActions(createGameState(), new Array<TentsAction>(count).fill(tap)),
    );

    expect(states.map((state) => getGame(state).values[GRASS_IDX])).toEqual([
      'grass',
      'tent',
      null,
    ]);
  });

  it.each([TREE_IDX, -1, 36, 1.5])(
    'does nothing on a tree or outside the board (%s)',
    (cellIdx) => {
      const state = createGameState();

      expect(reduceTents(state, { type: 'tapCell', cellIdx })).toBe(state);
    },
  );

  it('solves the game with the last tent, without grass', () => {
    // The last tent is grass, so one tap makes it a tent.
    const state = createGameState({
      values: setCell(SOLVED_TENTS, TENT_IDX, 'grass'),
    });
    const game = getGame(
      reduceTents(state, { type: 'tapCell', cellIdx: TENT_IDX }),
    );

    expect(game.solved).toBe(true);
    expect(game.solvedDialogOpen).toBe(true);
  });

  it('solves the game when the player removes an extra tent', () => {
    const state = createGameState({
      values: setCell(SOLVED_TENTS, GRASS_IDX, 'tent'),
    });

    expect(
      getGame(reduceTents(state, { type: 'tapCell', cellIdx: GRASS_IDX }))
        .solved,
    ).toBe(true);
  });

  it('does not solve the game with a wrong tent', () => {
    const values = setCell(
      setCell(SOLVED_TENTS, TENT_IDX, null),
      GRASS_IDX,
      'grass',
    );
    const game = getGame(
      reduceTents(createGameState({ values }), {
        type: 'tapCell',
        cellIdx: GRASS_IDX,
      }),
    );

    expect(game.values[GRASS_IDX]).toBe('tent');
    expect(game.solved).toBe(false);
    expect(game.solvedDialogOpen).toBe(false);
  });

  it('is locked after a win', () => {
    const state = createGameState({ values: SOLVED_TENTS, solved: true });

    expect(reduceTents(state, { type: 'tapCell', cellIdx: TENT_IDX })).toBe(
      state,
    );
  });
});

describe('solved dialog', () => {
  const SOLVED = {
    values: SOLVED_TENTS,
    solved: true,
    solvedDialogOpen: true,
  } as const;

  it('close hides the dialog and keeps the solved board', () => {
    const game = getGame(
      reduceTents(createGameState(SOLVED), { type: 'closeSolvedDialog' }),
    );

    expect(game.solvedDialogOpen).toBe(false);
    expect(game.solved).toBe(true);
    expect(game.values).toEqual(SOLVED_TENTS);
  });

  it('close without an open dialog does nothing', () => {
    const state = createGameState();

    expect(reduceTents(state, { type: 'closeSolvedDialog' })).toBe(state);
  });

  it('new game goes to the picker', () => {
    expect(
      reduceTents(createGameState(SOLVED), { type: 'requestNewGame' }).screen,
    ).toBe('picker');
  });
});

describe('new game', () => {
  it('goes to the picker with the current size and level without input', () => {
    const state = createGameState({ level: 'hard' });

    expect(reduceTents(state, { type: 'requestNewGame' })).toEqual({
      screen: 'picker',
      size: 6,
      level: 'hard',
    });
  });

  it.each(['grass', 'tent'] as const)(
    'opens the dialog when the board has only a %s mark',
    (mark) => {
      const state = createGameState({
        values: setCell(EMPTY, GRASS_IDX, mark),
      });

      expect(hasPlayerInput(getGame(state))).toBe(true);
      expect(
        getGame(reduceTents(state, { type: 'requestNewGame' })).confirmOpen,
      ).toBe(true);
    },
  );

  it('confirm goes to the picker', () => {
    const state = createGameState({ confirmOpen: true });

    expect(reduceTents(state, { type: 'confirmNewGame' }).screen).toBe(
      'picker',
    );
  });

  it('confirm without an open dialog does nothing', () => {
    const state = createGameState();

    expect(reduceTents(state, { type: 'confirmNewGame' })).toBe(state);
  });

  it('cancel closes the dialog and keeps the game', () => {
    const values = setCell(EMPTY, GRASS_IDX, 'grass');
    const game = getGame(
      reduceTents(createGameState({ values, confirmOpen: true }), {
        type: 'cancelNewGame',
      }),
    );

    expect(game.confirmOpen).toBe(false);
    expect(game.values).toEqual(values);
  });

  it('ignores picker actions on the game screen', () => {
    const state = createGameState();

    expect(reduceTents(state, { type: 'pickSize', size: 8 })).toBe(state);
    expect(reduceTents(state, { type: 'start', seed: 1 })).toBe(state);
  });
});

describe('requestHint', () => {
  it('shows the hint and does not change the board', () => {
    const game = getGame(
      reduceTents(createGameState(), { type: 'requestHint' }),
    );

    expect(game.hint).toEqual(getHint(PUZZLE, EMPTY, SOLUTION));
    expect(game.hint?.kind).toBe('step');
    expect(game.values).toEqual(EMPTY);
  });

  it('reports a wrong mark', () => {
    const state = createGameState({
      values: setCell(EMPTY, TENT_IDX, 'grass'),
    });

    expect(
      getGame(reduceTents(state, { type: 'requestHint' })).hint,
    ).toMatchObject({ kind: 'wrongMark', cellIdx: TENT_IDX });
  });

  it('is unavailable when the puzzle cannot be solved by logic', () => {
    const state = createGameState({
      puzzle: { ...PUZZLE, lineCounts: PUZZLE.lineCounts.map(() => 0) },
    });

    expect(getGame(reduceTents(state, { type: 'requestHint' })).hint).toEqual({
      kind: 'unavailable',
      text: NO_HINT_TEXT,
    });
  });

  it('does nothing on a solved game', () => {
    const state = createGameState({ values: SOLVED_TENTS, solved: true });

    expect(reduceTents(state, { type: 'requestHint' })).toBe(state);
  });

  it('a cell change clears the hint', () => {
    const state = applyActions(createGameState(), [
      { type: 'requestHint' },
      { type: 'tapCell', cellIdx: GRASS_IDX },
    ]);

    expect(getGame(state).hint).toBeNull();
  });

  it('a tap on a tree keeps the hint', () => {
    const state = reduceTents(createGameState(), { type: 'requestHint' });

    expect(reduceTents(state, { type: 'tapCell', cellIdx: TREE_IDX })).toBe(
      state,
    );
  });
});
