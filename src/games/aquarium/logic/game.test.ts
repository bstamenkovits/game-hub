import { describe, expect, it } from 'vitest';
import { createEmptyCellMarks, type CellMarks } from './aquariums';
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

const EMPTY_MARKS = createEmptyCellMarks(6);
/** Rows 4, 5 and 6 are water. */
const SOLVED_MARKS: CellMarks = EMPTY_MARKS.map((_, cellIdx) =>
  cellIdx >= 18 ? 'water' : null,
);

const CELL_IDX = 12;
/** A cell with water in the solution. */
const WATER_IDX = 18;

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
      cellMarks: EMPTY_MARKS,
      stroke: null,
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
      cellMarks: createEmptyCellMarks(8),
      stroke: null,
      solved: false,
      confirmOpen: false,
      solvedDialogOpen: false,
      hint: null,
    });
  });

  it('ignores game actions', () => {
    for (const action of [
      { type: 'tapCell', cellIdx: 0 },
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

describe('tapCell', () => {
  it('cycles empty → cross → water → empty and changes no other cell', () => {
    const tap: AquariumAction = { type: 'tapCell', cellIdx: CELL_IDX };
    const states = [1, 2, 3].map((count) =>
      applyActions(
        createGameState(),
        new Array<AquariumAction>(count).fill(tap),
      ),
    );

    expect(states.map((state) => getGame(state).cellMarks)).toEqual([
      EMPTY_MARKS.with(CELL_IDX, 'dry'),
      EMPTY_MARKS.with(CELL_IDX, 'water'),
      EMPTY_MARKS,
    ]);
  });

  it.each([-1, 36, 1.5])('does nothing for cell index %s', (cellIdx) => {
    const state = createGameState();

    expect(reduceAquarium(state, { type: 'tapCell', cellIdx })).toBe(state);
  });

  it('solves the game when all clues match, without any cross', () => {
    const state = createGameState({
      cellMarks: SOLVED_MARKS.with(WATER_IDX, 'dry'),
    });
    const game = getGame(
      reduceAquarium(state, { type: 'tapCell', cellIdx: WATER_IDX }),
    );

    expect(game.cellMarks).toEqual(SOLVED_MARKS);
    expect(game.solved).toBe(true);
    expect(game.solvedDialogOpen).toBe(true);
  });

  it('does not solve the game with water in a wrong cell', () => {
    const state = createGameState({
      cellMarks: SOLVED_MARKS.with(WATER_IDX, null).with(CELL_IDX, 'dry'),
    });
    const game = getGame(
      reduceAquarium(state, { type: 'tapCell', cellIdx: CELL_IDX }),
    );

    expect(game.solved).toBe(false);
    expect(game.solvedDialogOpen).toBe(false);
  });

  it('is locked after a win', () => {
    const state = createGameState({ cellMarks: SOLVED_MARKS, solved: true });

    expect(reduceAquarium(state, { type: 'tapCell', cellIdx: 0 })).toBe(state);
  });
});

describe('drag', () => {
  /** A press on the first cell, then a move to each other cell. */
  function dragOver(cellIdxs: readonly number[]): readonly AquariumAction[] {
    return cellIdxs.map((cellIdx, i) => ({
      type: i === 0 ? 'startStroke' : 'extendStroke',
      cellIdx,
    }));
  }

  function getMarksAfterDrag(
    cellMarks: CellMarks,
    cellIdxs: readonly number[],
  ): CellMarks {
    return getGame(
      applyActions(createGameState({ cellMarks }), dragOver(cellIdxs)),
    ).cellMarks;
  }

  it('from an empty cell places crosses and keeps other marks', () => {
    const cellMarks = EMPTY_MARKS.with(1, 'water').with(2, 'dry');

    expect(getMarksAfterDrag(cellMarks, [0, 1, 2, 3])).toEqual(
      cellMarks.with(0, 'dry').with(3, 'dry'),
    );
  });

  it('from a cross places water on crosses only', () => {
    const cellMarks = EMPTY_MARKS.with(0, 'dry').with(2, 'dry');

    expect(getMarksAfterDrag(cellMarks, [0, 1, 2])).toEqual(
      EMPTY_MARKS.with(0, 'water').with(2, 'water'),
    );
  });

  it('from water erases water only', () => {
    const cellMarks = EMPTY_MARKS.with(0, 'water')
      .with(1, 'dry')
      .with(2, 'water');

    expect(getMarksAfterDrag(cellMarks, [0, 1, 2])).toEqual(
      EMPTY_MARKS.with(1, 'dry'),
    );
  });

  it('changes a cell only once when the drag goes back', () => {
    expect(getMarksAfterDrag(EMPTY_MARKS, [0, 1, 0, 1])).toEqual(
      EMPTY_MARKS.with(0, 'dry').with(1, 'dry'),
    );
  });

  it('fills the cells that a fast drag skips', () => {
    expect(getMarksAfterDrag(EMPTY_MARKS, [0, 3])).toEqual(
      EMPTY_MARKS.map((_, cellIdx) => (cellIdx <= 3 ? 'dry' : null)),
    );
  });

  it('a press without a move changes nothing until the click', () => {
    const pressed = applyActions(createGameState(), [
      { type: 'startStroke', cellIdx: CELL_IDX },
      { type: 'extendStroke', cellIdx: CELL_IDX },
      { type: 'endStroke' },
    ]);
    expect(getGame(pressed).cellMarks).toEqual(EMPTY_MARKS);

    expect(
      getGame(reduceAquarium(pressed, { type: 'tapCell', cellIdx: CELL_IDX }))
        .cellMarks,
    ).toEqual(EMPTY_MARKS.with(CELL_IDX, 'dry'));
  });

  it('ignores the click after a drag, but not the next tap', () => {
    const tap: AquariumAction = { type: 'tapCell', cellIdx: 0 };
    const dragged = applyActions(createGameState(), [
      ...dragOver([0, 1]),
      { type: 'endStroke' },
      tap,
    ]);
    expect(getGame(dragged).cellMarks[0]).toBe('dry');

    const tapped = applyActions(dragged, [
      { type: 'startStroke', cellIdx: 0 },
      { type: 'endStroke' },
      tap,
    ]);
    expect(getGame(tapped).cellMarks[0]).toBe('water');
  });

  it('ignores a move without a press or after the release', () => {
    const state = createGameState();
    const move: AquariumAction = { type: 'extendStroke', cellIdx: 3 };
    expect(reduceAquarium(state, move)).toBe(state);
    expect(reduceAquarium(state, { type: 'endStroke' })).toBe(state);

    const released = applyActions(state, [
      { type: 'startStroke', cellIdx: 0 },
      { type: 'endStroke' },
    ]);
    expect(reduceAquarium(released, move)).toBe(released);
  });

  it('clears the hint and can solve the game', () => {
    const state = createGameState({
      cellMarks: SOLVED_MARKS.with(18, 'dry').with(19, 'dry'),
      hint: { kind: 'unavailable', text: NO_HINT_TEXT },
    });
    const solvedState = applyActions(state, dragOver([18, 19]));

    expect(getGame(solvedState)).toMatchObject({
      cellMarks: SOLVED_MARKS,
      solved: true,
      solvedDialogOpen: true,
      hint: null,
    });
    // The rest of the drag does not change the solved board.
    expect(
      reduceAquarium(solvedState, { type: 'extendStroke', cellIdx: 0 }),
    ).toBe(solvedState);
  });
});

describe('solved dialog', () => {
  const solvedState = createGameState({
    cellMarks: SOLVED_MARKS,
    solved: true,
    solvedDialogOpen: true,
  });

  it('close hides the dialog and keeps the solved board', () => {
    const game = getGame(
      reduceAquarium(solvedState, { type: 'closeSolvedDialog' }),
    );

    expect(game.solvedDialogOpen).toBe(false);
    expect(game.solved).toBe(true);
    expect(game.cellMarks).toEqual(SOLVED_MARKS);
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
    const state = createGameState({ level: 'hard' });

    expect(reduceAquarium(state, { type: 'requestNewGame' })).toEqual({
      screen: 'picker',
      size: 6,
      level: 'hard',
    });
  });

  it.each(['water', 'dry'] as const)(
    'opens the dialog with a %s mark',
    (mark) => {
      const state = createGameState({
        cellMarks: EMPTY_MARKS.with(CELL_IDX, mark),
      });

      expect(
        getGame(reduceAquarium(state, { type: 'requestNewGame' })).confirmOpen,
      ).toBe(true);
    },
  );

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

    expect(game.hint).toEqual(getHint(PUZZLE, EMPTY_MARKS, [0, 1, 2]));
    expect(game.hint?.kind).toBe('deduction');
    expect(game.cellMarks).toBe(EMPTY_MARKS);
  });

  it('reports a wrong mark', () => {
    const state = createGameState({
      cellMarks: EMPTY_MARKS.with(0, 'water'),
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
    const state = createGameState({ cellMarks: SOLVED_MARKS, solved: true });

    expect(reduceAquarium(state, { type: 'requestHint' })).toBe(state);
  });

  it('a tap clears the hint', () => {
    const state = applyActions(createGameState(), [
      { type: 'requestHint' },
      { type: 'tapCell', cellIdx: CELL_IDX },
    ]);

    expect(getGame(state).hint).toBeNull();
  });
});
