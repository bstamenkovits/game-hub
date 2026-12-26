import { describe, expect, it } from 'vitest';
import {
  createEmptyGrid,
  getLineIdxs,
  type BoardPoint,
  type Cell,
  type Grid,
} from './board';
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
      drag: null,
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

/** The center of a cell, moved by `offsetX` and `offsetY` cells. */
function getPoint(cellIdx: number, offsetX = 0, offsetY = 0): BoardPoint {
  return {
    x: (cellIdx % 6) + 0.5 + offsetX,
    y: Math.floor(cellIdx / 6) + 0.5 + offsetY,
  };
}

function press(cellIdx: number): TentsAction {
  return { type: 'startDrag', point: getPoint(cellIdx) };
}

function moveTo(cellIdx: number): TentsAction {
  return { type: 'dragTo', point: getPoint(cellIdx) };
}

function moveBy(cellIdx: number, offsetX: number, offsetY = 0): TentsAction {
  return { type: 'dragTo', point: getPoint(cellIdx, offsetX, offsetY) };
}

describe('drag', () => {
  /** One tree at 14, in the third row. The clues are not important here. */
  const DRAG_PUZZLE = { ...PUZZLE, treeIdxs: [14] };
  const [ROW_1 = [], , ROW_3 = []] = getLineIdxs(6);

  function createDragState(overrides: Partial<GameState> = {}): TentsState {
    return createGameState({ puzzle: DRAG_PUZZLE, ...overrides });
  }

  function getGrassIdxs(state: TentsState): readonly number[] {
    return getGame(state).values.flatMap((value, cellIdx) =>
      value === 'grass' ? [cellIdx] : [],
    );
  }

  it('a press changes no marks and keeps the hint', () => {
    const state = createDragState({
      hint: { kind: 'unavailable', text: NO_HINT_TEXT },
    });
    const game = getGame(reduceTents(state, press(0)));

    expect(game.values).toEqual(EMPTY);
    expect(game.hint).not.toBeNull();
  });

  it('marks the start cell and each cell it crosses while it moves', () => {
    const first = applyActions(createDragState(), [press(0), moveTo(1)]);
    const second = reduceTents(first, moveTo(7));

    expect(getGrassIdxs(first)).toEqual([0, 1]);
    expect(getGrassIdxs(second)).toEqual([0, 1, 7]);
  });

  it('skips no cells in a fast drag', () => {
    const state = applyActions(createDragState(), [press(0), moveTo(5)]);

    expect(getGrassIdxs(state)).toEqual(ROW_1);
  });

  it('leaves a tree on the path without a mark', () => {
    const state = applyActions(createDragState(), [press(12), moveTo(17)]);

    expect(getGame(state).values[14]).toBeNull();
    expect(getGrassIdxs(state)).toEqual(
      ROW_3.filter((cellIdx) => cellIdx !== 14),
    );
  });

  it('does not change a tent on the path', () => {
    const state = applyActions(
      createDragState({ values: setCell(EMPTY, 2, 'tent') }),
      [press(0), moveTo(5)],
    );

    expect(getGame(state).values[2]).toBe('tent');
    expect(getGrassIdxs(state)).toEqual([0, 1, 3, 4, 5]);
  });

  it.each([
    ['a tree', EMPTY, 14],
    ['grass', setCell(EMPTY, 0, 'grass'), 0],
    ['a tent', setCell(EMPTY, 0, 'tent'), 0],
  ])('changes no marks when it starts on %s', (_, values, startIdx) => {
    const state = applyActions(createDragState({ values }), [
      press(startIdx),
      moveTo(4),
      moveTo(35),
    ]);

    expect(getGame(state).values).toEqual(values);
  });

  it('clears the hint only when a mark changes', () => {
    const hint = { kind: 'unavailable', text: NO_HINT_TEXT } as const;
    const values = setCell(EMPTY, 0, 'grass');

    expect(
      getGame(applyActions(createDragState({ hint }), [press(0), moveTo(1)]))
        .hint,
    ).toBeNull();
    expect(
      getGame(
        applyActions(createDragState({ hint, values }), [press(0), moveTo(1)]),
      ).hint,
    ).toBe(hint);
  });

  it('marks the start cell when it goes directly off the board', () => {
    const state = applyActions(createDragState(), [press(0), moveBy(0, -1)]);

    expect(getGrassIdxs(state)).toEqual([0]);
  });

  it('starts a new path when it comes back to the board', () => {
    const state = applyActions(createDragState(), [
      press(0),
      moveTo(1),
      moveBy(1, 0, -2),
      moveBy(5, 0, -2),
      moveTo(5),
      moveTo(11),
    ]);

    expect(getGrassIdxs(state)).toEqual([0, 1, 5, 11]);
  });

  it.each([
    ['empty', null, 'grass'],
    ['grass', 'grass', 'tent'],
  ] as const)(
    'a small movement across the cell edge stays a tap (%s)',
    (_, before, after) => {
      // Start 0.1 cell from the right edge. Move 0.2 cell into the next cell.
      const state = applyActions(
        createDragState({ values: setCell(EMPTY, 0, before) }),
        [
          { type: 'startDrag', point: getPoint(0, 0.4) },
          moveBy(0, 0.6),
          { type: 'tapCell', cellIdx: 0 },
        ],
      );

      expect(getGame(state).values).toEqual(setCell(EMPTY, 0, after));
    },
  );

  it('a long movement inside the start cell stays a tap', () => {
    const state = applyActions(createDragState(), [
      { type: 'startDrag', point: getPoint(0, -0.4) },
      moveBy(0, 0.4),
      { type: 'tapCell', cellIdx: 0 },
    ]);

    expect(getGrassIdxs(state)).toEqual([0]);
  });

  it('ignores the click at the end of a drag, but not the next tap', () => {
    const dragged = applyActions(createDragState(), [
      press(0),
      moveTo(1),
      moveTo(0),
      { type: 'tapCell', cellIdx: 0 },
    ]);
    const tapped = applyActions(dragged, [
      press(0),
      { type: 'tapCell', cellIdx: 0 },
    ]);

    expect(getGame(dragged).values[0]).toBe('grass');
    expect(getGame(tapped).values[0]).toBe('tent');
  });

  it('a new press replaces the old drag', () => {
    const state = applyActions(createDragState(), [
      press(0),
      { type: 'tapCell', cellIdx: 0 },
      press(35),
      moveTo(34),
    ]);

    expect(getGrassIdxs(state)).toEqual([0, 34, 35]);
  });

  it('a press outside the board removes the old drag', () => {
    const state = applyActions(createDragState(), [
      press(0),
      { type: 'startDrag', point: { x: -1, y: 0 } },
      moveTo(3),
    ]);

    expect(getGame(state).drag).toBeNull();
    expect(getGrassIdxs(state)).toEqual([]);
  });

  it('does nothing without a press', () => {
    const state = createDragState();

    expect(reduceTents(state, moveTo(3))).toBe(state);
    expect(
      reduceTents(state, { type: 'startDrag', point: { x: 9, y: 9 } }),
    ).toBe(state);
  });

  it('returns the same state inside the same cell', () => {
    const state = applyActions(createDragState(), [press(0), moveTo(1)]);

    expect(reduceTents(state, moveBy(1, 0.2))).toBe(state);
  });

  it('does nothing on a solved board', () => {
    const pressed = getGame(reduceTents(createGameState(), press(GRASS_IDX)));
    const state = createGameState({
      values: SOLVED_TENTS,
      solved: true,
      drag: pressed.drag,
    });

    expect(reduceTents(state, press(0))).toBe(state);
    expect(reduceTents(state, moveTo(35))).toBe(state);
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
