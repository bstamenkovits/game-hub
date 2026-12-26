import { describe, expect, it } from 'vitest';
import type { Board } from './board';
import {
  DEFAULT_REQUEST,
  createGame,
  createPickerState,
  hasPlayerInput,
  reduceStarBattle,
  type GameState,
  type StarBattleAction,
  type StarBattleState,
} from './game';
import { getFixture } from './puzzleFixtures';

const { puzzle: PUZZLE, solution: SOLUTION } = getFixture(6, 1, 'easy');
const STAR_IDXS = SOLUTION.flatMap((cell, cellIdx) =>
  cell === 'star' ? [cellIdx] : [],
);
const LAST_STAR_IDX = STAR_IDXS.at(-1) ?? -1;
const SEED = 5;

/** The solution with only a mark on the last star. One tap solves it. */
const ALMOST_SOLVED: Board = SOLUTION.map((cell, cellIdx) =>
  cellIdx === LAST_STAR_IDX ? 'mark' : cell,
);

function freezeDeep<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach(freezeDeep);
    Object.freeze(value);
  }
  return value;
}

function createGameState(overrides: Partial<GameState> = {}): StarBattleState {
  return freezeDeep({
    screen: 'game',
    game: { ...createGame(PUZZLE), ...overrides },
  });
}

function applyActions(
  state: StarBattleState,
  ...actions: readonly StarBattleAction[]
): StarBattleState {
  return actions.reduce(reduceStarBattle, state);
}

function getGame(state: StarBattleState): GameState {
  if (state.screen !== 'game') throw new Error('Not on the game screen');
  return state.game;
}

function createCells(
  entries: Readonly<Record<number, 'star' | 'mark'>>,
): Board {
  return SOLUTION.map((_, cellIdx) => entries[cellIdx] ?? null);
}

describe('picker', () => {
  const picker = freezeDeep(createPickerState(DEFAULT_REQUEST));

  it('changes the size, star count and level', () => {
    expect(
      applyActions(
        picker,
        { type: 'pickSize', size: 12 },
        { type: 'pickStarCount', starCount: 2 },
        { type: 'pickLevel', level: 'hard' },
      ),
    ).toEqual({ screen: 'picker', size: 12, starCount: 2, level: 'hard' });
  });

  it('ignores 2 stars when the size does not allow it', () => {
    expect(
      reduceStarBattle(picker, { type: 'pickStarCount', starCount: 2 }),
    ).toBe(picker);
  });

  it('keeps 2 stars for 12x12 and sets 1 star for 8x8', () => {
    const twoStars = createPickerState({
      size: 10,
      starCount: 2,
      level: 'easy',
    });

    expect(
      reduceStarBattle(twoStars, { type: 'pickSize', size: 12 }),
    ).toMatchObject({ size: 12, starCount: 2 });
    expect(
      reduceStarBattle(twoStars, { type: 'pickSize', size: 8 }),
    ).toMatchObject({ size: 8, starCount: 1 });
  });

  it.each<StarBattleAction>([
    { type: 'pickSize', size: 6 },
    { type: 'pickStarCount', starCount: 1 },
    { type: 'pickLevel', level: 'easy' },
    { type: 'tapCell', cellIdx: 0 },
    { type: 'puzzleReady', seed: SEED, regions: PUZZLE.regions },
  ])('returns the same state for $type without effect', (action) => {
    expect(reduceStarBattle(picker, action)).toBe(picker);
  });
});

describe('generation', () => {
  const generating = freezeDeep(
    reduceStarBattle(createPickerState(DEFAULT_REQUEST), {
      type: 'start',
      seed: SEED,
    }),
  );

  it('starts with the picker values', () => {
    expect(generating).toEqual({
      ...DEFAULT_REQUEST,
      screen: 'generating',
      seed: SEED,
      failed: false,
    });
  });

  it('opens the game when the puzzle is ready', () => {
    expect(
      reduceStarBattle(generating, {
        type: 'puzzleReady',
        seed: SEED,
        regions: PUZZLE.regions,
      }),
    ).toEqual({ screen: 'game', game: createGame(PUZZLE) });
  });

  it('shows the failure and goes back to the picker', () => {
    const failed = reduceStarBattle(generating, {
      type: 'generationFailed',
      seed: SEED,
    });

    expect(failed).toMatchObject({ screen: 'generating', failed: true });
    expect(reduceStarBattle(failed, { type: 'cancelGeneration' })).toEqual(
      createPickerState(DEFAULT_REQUEST),
    );
  });

  it('ignores results of another generation', () => {
    expect(
      applyActions(
        generating,
        { type: 'puzzleReady', seed: SEED + 1, regions: PUZZLE.regions },
        { type: 'generationFailed', seed: SEED + 1 },
      ),
    ).toBe(generating);
  });
});

describe('tapCell', () => {
  it('cycles empty, mark, star, empty', () => {
    const tap = { type: 'tapCell', cellIdx: 3 } as const;
    const marked = applyActions(createGameState(), tap);
    const starred = applyActions(marked, tap);
    const emptied = applyActions(starred, tap);

    expect(getGame(marked).cells[3]).toBe('mark');
    expect(getGame(starred).cells[3]).toBe('star');
    expect(getGame(emptied).cells[3]).toBeNull();
  });

  it('solves the board with the last star', () => {
    const state = applyActions(createGameState({ cells: ALMOST_SOLVED }), {
      type: 'tapCell',
      cellIdx: LAST_STAR_IDX,
    });

    expect(getGame(state)).toMatchObject({
      solved: true,
      solvedDialogOpen: true,
    });
  });

  it.each([-1, 36, 0.5])('ignores the cell index %d', (cellIdx) => {
    const state = createGameState();

    expect(reduceStarBattle(state, { type: 'tapCell', cellIdx })).toBe(state);
  });

  it('does nothing on a solved board', () => {
    const state = createGameState({ cells: SOLUTION, solved: true });

    expect(reduceStarBattle(state, { type: 'tapCell', cellIdx: 0 })).toBe(
      state,
    );
  });
});

describe('paintCells', () => {
  const cells = createCells({ 1: 'star', 2: 'mark' });

  it('marks only empty cells', () => {
    const state = applyActions(createGameState({ cells }), {
      type: 'paintCells',
      cellIdxs: [0, 1, 2, 3, 99],
      mode: 'mark',
    });

    expect(getGame(state).cells).toEqual(
      createCells({ 0: 'mark', 1: 'star', 2: 'mark', 3: 'mark' }),
    );
  });

  it('erases only marks', () => {
    const state = applyActions(createGameState({ cells }), {
      type: 'paintCells',
      cellIdxs: [0, 1, 2, 3],
      mode: 'erase',
    });

    expect(getGame(state).cells).toEqual(createCells({ 1: 'star' }));
  });

  it.each([
    ['no cell changes', { cells }, [1, 2]],
    ['the board is solved', { cells: SOLUTION, solved: true }, [0]],
    ['the confirm dialog is open', { confirmOpen: true }, [0]],
  ] as const)('returns the same state when %s', (_, overrides, cellIdxs) => {
    const state = createGameState(overrides);

    expect(
      reduceStarBattle(state, { type: 'paintCells', cellIdxs, mode: 'mark' }),
    ).toBe(state);
  });
});

describe('requestHint', () => {
  it('shows a hint and does not change the cells', () => {
    const game = getGame(
      applyActions(createGameState(), { type: 'requestHint' }),
    );

    expect(game.hint?.kind).toBe('step');
    expect(game.cells).toEqual(createCells({}));
  });

  it('reports a wrong star', () => {
    const state = createGameState({ cells: createCells({ 0: 'star' }) });

    expect(
      getGame(applyActions(state, { type: 'requestHint' })).hint,
    ).toMatchObject({ kind: 'wrongCell', cellIdx: 0 });
  });

  it.each<StarBattleAction>([
    { type: 'tapCell', cellIdx: 0 },
    { type: 'paintCells', cellIdxs: [0], mode: 'mark' },
  ])('$type clears the hint', (action) => {
    const state = applyActions(
      createGameState(),
      { type: 'requestHint' },
      action,
    );

    expect(getGame(state).hint).toBeNull();
  });

  it('does nothing on a solved board', () => {
    const state = createGameState({ cells: SOLUTION, solved: true });

    expect(reduceStarBattle(state, { type: 'requestHint' })).toBe(state);
  });
});

describe('new game', () => {
  const picker = createPickerState(PUZZLE);

  it('counts marks as player input', () => {
    expect(hasPlayerInput(createGame(PUZZLE))).toBe(false);
    expect(
      hasPlayerInput({
        ...createGame(PUZZLE),
        cells: createCells({ 0: 'mark' }),
      }),
    ).toBe(true);
  });

  it('goes to the picker without player input or when solved', () => {
    expect(applyActions(createGameState(), { type: 'requestNewGame' })).toEqual(
      picker,
    );
    expect(
      applyActions(createGameState({ cells: SOLUTION, solved: true }), {
        type: 'requestNewGame',
      }),
    ).toEqual(picker);
  });

  it('asks first when the board has a mark', () => {
    const asked = applyActions(
      createGameState({ cells: createCells({ 0: 'mark' }) }),
      { type: 'requestNewGame' },
    );

    expect(getGame(asked).confirmOpen).toBe(true);
    expect(
      getGame(applyActions(asked, { type: 'cancelNewGame' })).confirmOpen,
    ).toBe(false);
    expect(applyActions(asked, { type: 'confirmNewGame' })).toEqual(picker);
  });

  it('ignores a confirmation when the dialog is closed', () => {
    const state = createGameState();

    expect(
      applyActions(
        state,
        { type: 'confirmNewGame' },
        { type: 'cancelNewGame' },
        { type: 'closeSolvedDialog' },
      ),
    ).toBe(state);
  });

  it('closes the solved dialog and keeps the board', () => {
    const state = createGameState({
      cells: SOLUTION,
      solved: true,
      solvedDialogOpen: true,
    });

    expect(
      getGame(applyActions(state, { type: 'closeSolvedDialog' })),
    ).toMatchObject({ solved: true, solvedDialogOpen: false });
  });
});
