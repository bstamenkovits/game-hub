import { describe, expect, it } from 'vitest';
import type { Cell, Digit, Grid } from './board';
import { findConflicts, mergeBoard } from './checks';
import { LEVEL_GIVENS } from './generate';
import {
  PICKER_STATE,
  reduceSudoku,
  type GameState,
  type SudokuAction,
  type SudokuState,
} from './game';
import { FUN_MESSAGES, NOT_CORRECT_MESSAGE, SOLVED_MESSAGE } from './messages';

function parseGrid(text: string): Grid {
  return text
    .replace(/\s/g, '')
    .split('')
    .map((char) => (char === '.' ? 0 : Number(char)) as Cell);
}

const GIVENS = parseGrid(`
  53..7....
  6..195...
  .98....6.
  8...6...3
  4..8.3..1
  7...2...6
  .6....28.
  ...419..5
  ....8..79
`);

const SOLUTION = parseGrid(`
  534678912
  672195348
  198342567
  859761423
  426853791
  713924856
  961537284
  287419635
  345286179
`);

// Cell indices used in the tests.
const GIVEN_IDX = 0; // Given 5.
const EMPTY_IDX = 2; // Solution 4. Row 0 has given 5 at index 0.
const OTHER_EMPTY_IDX = 3; // Solution 6.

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
    level: 'easy',
    givens: GIVENS,
    solution: SOLUTION,
    values: new Array<Cell>(81).fill(0),
    drafts: new Array<readonly Digit[]>(81).fill([]),
    mode: 'edit',
    selected: null,
    checkMarks: [],
    solved: false,
    message: null,
    confirmOpen: false,
    rng: 12345,
    ...overrides,
  };
}

function createGameState(overrides: Partial<GameState> = {}): SudokuState {
  return freezeDeep({ screen: 'game', game: createTestGame(overrides) });
}

function applyActions(
  state: SudokuState,
  actions: readonly SudokuAction[],
): SudokuState {
  return actions.reduce(reduceSudoku, state);
}

function getGame(state: SudokuState): GameState {
  if (state.screen !== 'game') {
    throw new Error('Expected the game screen');
  }
  return state.game;
}

/** User values that fill every empty cell with the solution. */
const SOLVED_VALUES: Grid = SOLUTION.map((cell, cellIdx) =>
  GIVENS[cellIdx] === 0 ? cell : 0,
);

describe('pickLevel', () => {
  it('creates a game with the target givens, Edit mode and no selection', () => {
    const state = reduceSudoku(PICKER_STATE, {
      type: 'pickLevel',
      level: 'medium',
      seed: 42,
    });
    const game = getGame(state);

    expect(game.level).toBe('medium');
    expect(game.givens.filter((cell) => cell !== 0)).toHaveLength(
      LEVEL_GIVENS.medium,
    );
    expect(game.values.every((value) => value === 0)).toBe(true);
    expect(game.drafts.every((cellDrafts) => cellDrafts.length === 0)).toBe(
      true,
    );
    expect(game.mode).toBe('edit');
    expect(game.selected).toBeNull();
    expect(game.checkMarks).toEqual([]);
    expect(game.solved).toBe(false);
    expect(game.message).toBeNull();
    expect(game.confirmOpen).toBe(false);
  });

  it('creates the same game for the same seed', () => {
    const action: SudokuAction = { type: 'pickLevel', level: 'easy', seed: 7 };

    expect(reduceSudoku(PICKER_STATE, action)).toEqual(
      reduceSudoku(PICKER_STATE, action),
    );
  });

  it('is ignored on the game screen', () => {
    const state = createGameState();

    expect(
      reduceSudoku(state, { type: 'pickLevel', level: 'hard', seed: 1 }),
    ).toBe(state);
  });

  it('is the only action handled on the picker', () => {
    expect(reduceSudoku(PICKER_STATE, { type: 'check' })).toBe(PICKER_STATE);
  });
});

describe('select (criterion 4)', () => {
  it('selects a cell, including a given cell', () => {
    const state = createGameState();

    expect(
      getGame(reduceSudoku(state, { type: 'select', cellIdx: EMPTY_IDX }))
        .selected,
    ).toBe(EMPTY_IDX);
    expect(
      getGame(reduceSudoku(state, { type: 'select', cellIdx: GIVEN_IDX }))
        .selected,
    ).toBe(GIVEN_IDX);
  });

  it('keeps the cell selected when it is tapped again', () => {
    const state = createGameState({ selected: EMPTY_IDX });

    expect(reduceSudoku(state, { type: 'select', cellIdx: EMPTY_IDX })).toBe(
      state,
    );
  });

  it('ignores an index out of range', () => {
    const state = createGameState();

    expect(reduceSudoku(state, { type: 'select', cellIdx: 81 })).toBe(state);
    expect(reduceSudoku(state, { type: 'select', cellIdx: -1 })).toBe(state);
  });
});

describe('Edit mode (criterion 5)', () => {
  it('sets the value of the selected cell', () => {
    const state = createGameState({ selected: EMPTY_IDX });
    const next = reduceSudoku(state, { type: 'digit', digit: 4 });

    expect(getGame(next).values[EMPTY_IDX]).toBe(4);
  });

  it('replaces a value with a different digit', () => {
    const state = createGameState({ selected: EMPTY_IDX });
    const next = applyActions(state, [
      { type: 'digit', digit: 4 },
      { type: 'digit', digit: 7 },
    ]);

    expect(getGame(next).values[EMPTY_IDX]).toBe(7);
  });

  it('clears the value when the same digit is tapped again', () => {
    const state = createGameState({ selected: EMPTY_IDX });
    const next = applyActions(state, [
      { type: 'digit', digit: 4 },
      { type: 'digit', digit: 4 },
    ]);

    expect(getGame(next).values[EMPTY_IDX]).toBe(0);
  });

  it('does nothing with no selected cell', () => {
    const state = createGameState();

    expect(reduceSudoku(state, { type: 'digit', digit: 4 })).toBe(state);
  });
});

describe('Draft mode (criterion 6)', () => {
  it('toggles a draft digit on an empty cell, in ascending order', () => {
    const state = createGameState({ selected: EMPTY_IDX, mode: 'draft' });
    const next = applyActions(state, [
      { type: 'digit', digit: 7 },
      { type: 'digit', digit: 2 },
    ]);

    expect(getGame(next).drafts[EMPTY_IDX]).toEqual([2, 7]);
    expect(getGame(next).values[EMPTY_IDX]).toBe(0);
  });

  it('removes a draft digit when it is tapped again', () => {
    const state = createGameState({ selected: EMPTY_IDX, mode: 'draft' });
    const next = applyActions(state, [
      { type: 'digit', digit: 7 },
      { type: 'digit', digit: 7 },
    ]);

    expect(getGame(next).drafts[EMPTY_IDX]).toEqual([]);
  });

  it('ignores a draft tap on a cell with a value', () => {
    const state = createGameState({
      selected: EMPTY_IDX,
      mode: 'draft',
      values: SOLVED_VALUES,
    });

    expect(reduceSudoku(state, { type: 'digit', digit: 1 })).toBe(state);
  });

  it('toggles between Edit and Draft mode', () => {
    const state = createGameState();
    const draft = reduceSudoku(state, { type: 'toggleMode' });

    expect(getGame(draft).mode).toBe('draft');
    expect(getGame(reduceSudoku(draft, { type: 'toggleMode' })).mode).toBe(
      'edit',
    );
  });
});

describe('drafts under a value (criterion 7)', () => {
  it('keeps the drafts when a value is set and after it is cleared', () => {
    const state = createGameState({ selected: EMPTY_IDX, mode: 'draft' });
    const withDrafts = applyActions(state, [
      { type: 'digit', digit: 1 },
      { type: 'digit', digit: 9 },
      { type: 'toggleMode' },
    ]);
    const withValue = reduceSudoku(withDrafts, { type: 'digit', digit: 4 });
    const cleared = reduceSudoku(withValue, { type: 'digit', digit: 4 });

    expect(getGame(withValue).values[EMPTY_IDX]).toBe(4);
    expect(getGame(withValue).drafts[EMPTY_IDX]).toEqual([1, 9]);
    expect(getGame(cleared).values[EMPTY_IDX]).toBe(0);
    expect(getGame(cleared).drafts[EMPTY_IDX]).toEqual([1, 9]);
  });
});

describe('erase (criterion 8)', () => {
  it('clears the value first, then the drafts', () => {
    const drafts = new Array<readonly Digit[]>(81).fill([]);
    const values = new Array<Cell>(81).fill(0);
    const state = createGameState({
      selected: EMPTY_IDX,
      drafts: drafts.map((cellDrafts, cellIdx) =>
        cellIdx === EMPTY_IDX ? [1, 9] : cellDrafts,
      ),
      values: values.map((value, cellIdx) =>
        cellIdx === EMPTY_IDX ? 4 : value,
      ),
    });

    const first = reduceSudoku(state, { type: 'erase' });
    const second = reduceSudoku(first, { type: 'erase' });

    expect(getGame(first).values[EMPTY_IDX]).toBe(0);
    expect(getGame(first).drafts[EMPTY_IDX]).toEqual([1, 9]);
    expect(getGame(second).drafts[EMPTY_IDX]).toEqual([]);
  });

  it('does nothing on an empty cell without drafts', () => {
    const state = createGameState({ selected: EMPTY_IDX });

    expect(reduceSudoku(state, { type: 'erase' })).toBe(state);
  });

  it('does nothing with no selected cell', () => {
    const state = createGameState();

    expect(reduceSudoku(state, { type: 'erase' })).toBe(state);
  });
});

describe('given cells (criterion 9)', () => {
  it('ignores digit and erase on a given cell, in both modes', () => {
    const editState = createGameState({ selected: GIVEN_IDX });
    const draftState = createGameState({ selected: GIVEN_IDX, mode: 'draft' });

    expect(reduceSudoku(editState, { type: 'digit', digit: 1 })).toBe(
      editState,
    );
    expect(reduceSudoku(editState, { type: 'erase' })).toBe(editState);
    expect(reduceSudoku(draftState, { type: 'digit', digit: 1 })).toBe(
      draftState,
    );
  });
});

describe('conflicts (criterion 10)', () => {
  it('reports a user value that repeats a given, and the given', () => {
    // Row 0 has given 5 at index 0.
    const state = createGameState({ selected: EMPTY_IDX });
    const game = getGame(reduceSudoku(state, { type: 'digit', digit: 5 }));
    const conflicts = findConflicts(mergeBoard(game.givens, game.values));

    expect(conflicts.has(EMPTY_IDX)).toBe(true);
    expect(conflicts.has(GIVEN_IDX)).toBe(true);
  });

  it('clears the conflict when the value changes', () => {
    const state = createGameState({ selected: EMPTY_IDX });
    const game = getGame(
      applyActions(state, [
        { type: 'digit', digit: 5 },
        { type: 'digit', digit: 4 },
      ]),
    );

    expect(findConflicts(mergeBoard(game.givens, game.values)).size).toBe(0);
  });
});

describe('check on a partly filled board (criterion 11)', () => {
  it('marks each wrong cell and shows no message', () => {
    const state = createGameState({
      selected: EMPTY_IDX,
      message: { text: FUN_MESSAGES[0] ?? '', id: 1 },
    });
    const next = applyActions(state, [
      { type: 'digit', digit: 1 },
      { type: 'select', cellIdx: OTHER_EMPTY_IDX },
      { type: 'digit', digit: 6 },
      { type: 'check' },
    ]);

    expect(getGame(next).checkMarks).toEqual([EMPTY_IDX]);
    expect(getGame(next).message).toBeNull();
  });

  it('shows a fun message picked with the RNG when no cell is wrong', () => {
    const state = createGameState({ selected: EMPTY_IDX });
    const next = applyActions(state, [
      { type: 'digit', digit: 4 },
      { type: 'check' },
    ]);
    const game = getGame(next);

    expect(game.checkMarks).toEqual([]);
    expect(FUN_MESSAGES).toContain(game.message?.text);
    expect(game.rng).not.toBe(getGame(state).rng);
  });

  it('picks the same fun message for the same RNG state', () => {
    const state = createGameState({ rng: 999 });

    expect(getGame(reduceSudoku(state, { type: 'check' })).message).toEqual(
      getGame(reduceSudoku(state, { type: 'check' })).message,
    );
  });

  it('changes message.id on each check', () => {
    const state = createGameState();
    const first = reduceSudoku(state, { type: 'check' });
    const second = reduceSudoku(first, { type: 'check' });

    expect(getGame(first).message?.id).toBe(1);
    expect(getGame(second).message?.id).toBe(2);
  });
});

describe('check marks (criterion 12)', () => {
  it('clears the mark when the value changes', () => {
    const state = createGameState({ selected: EMPTY_IDX });
    const next = applyActions(state, [
      { type: 'digit', digit: 1 },
      { type: 'check' },
      { type: 'digit', digit: 2 },
    ]);

    expect(getGame(next).checkMarks).toEqual([]);
  });

  it('clears the mark when the value is erased', () => {
    const state = createGameState({ selected: EMPTY_IDX });
    const next = applyActions(state, [
      { type: 'digit', digit: 1 },
      { type: 'check' },
      { type: 'erase' },
    ]);

    expect(getGame(next).checkMarks).toEqual([]);
  });

  it('keeps the marks of other cells', () => {
    const state = createGameState({ selected: EMPTY_IDX });
    const next = applyActions(state, [
      { type: 'digit', digit: 1 },
      { type: 'select', cellIdx: OTHER_EMPTY_IDX },
      { type: 'digit', digit: 1 },
      { type: 'check' },
      { type: 'erase' },
    ]);

    expect(getGame(next).checkMarks).toEqual([EMPTY_IDX]);
  });
});

describe('check on a full board (criterion 13)', () => {
  const lastValues = SOLVED_VALUES.map((value, cellIdx) =>
    cellIdx === EMPTY_IDX ? 0 : value,
  );

  it('shows Solved and locks the board when correct', () => {
    const state = createGameState({ values: lastValues, selected: EMPTY_IDX });
    const solved = applyActions(state, [
      { type: 'digit', digit: 4 },
      { type: 'check' },
    ]);
    const game = getGame(solved);

    expect(game.solved).toBe(true);
    expect(game.message?.text).toBe(SOLVED_MESSAGE);
    expect(reduceSudoku(solved, { type: 'digit', digit: 1 })).toBe(solved);
    expect(reduceSudoku(solved, { type: 'erase' })).toBe(solved);
    expect(reduceSudoku(solved, { type: 'check' })).toBe(solved);
  });

  it('marks wrong cells and shows Not correct when incorrect', () => {
    const state = createGameState({ values: lastValues, selected: EMPTY_IDX });
    const next = applyActions(state, [
      { type: 'digit', digit: 1 },
      { type: 'check' },
    ]);
    const game = getGame(next);

    expect(game.solved).toBe(false);
    expect(game.checkMarks).toEqual([EMPTY_IDX]);
    expect(game.message?.text).toBe(NOT_CORRECT_MESSAGE);
  });
});

describe('hideMessage (criterion 14)', () => {
  it('hides the message', () => {
    const state = createGameState({ message: { text: 'x', id: 3 } });

    expect(
      getGame(reduceSudoku(state, { type: 'hideMessage' })).message,
    ).toBeNull();
  });

  it('does nothing when no message shows', () => {
    const state = createGameState();

    expect(reduceSudoku(state, { type: 'hideMessage' })).toBe(state);
  });
});

describe('new game (criterion 15)', () => {
  it('goes to the picker when the board has no user input', () => {
    expect(reduceSudoku(createGameState(), { type: 'requestNewGame' })).toBe(
      PICKER_STATE,
    );
  });

  it('goes to the picker when the board is solved', () => {
    const state = createGameState({ values: SOLVED_VALUES, solved: true });

    expect(reduceSudoku(state, { type: 'requestNewGame' })).toBe(PICKER_STATE);
  });

  it('opens the confirm dialog when the board has a user value', () => {
    const state = createGameState({ selected: EMPTY_IDX });
    const next = applyActions(state, [
      { type: 'digit', digit: 4 },
      { type: 'requestNewGame' },
    ]);

    expect(getGame(next).confirmOpen).toBe(true);
  });

  it('opens the confirm dialog when the board has only a draft', () => {
    const state = createGameState({ selected: EMPTY_IDX, mode: 'draft' });
    const next = applyActions(state, [
      { type: 'digit', digit: 4 },
      { type: 'requestNewGame' },
    ]);

    expect(getGame(next).confirmOpen).toBe(true);
  });

  it('goes to the picker when the user erased all input', () => {
    const state = createGameState({ selected: EMPTY_IDX });
    const next = applyActions(state, [
      { type: 'digit', digit: 4 },
      { type: 'erase' },
      { type: 'requestNewGame' },
    ]);

    expect(next).toBe(PICKER_STATE);
  });

  it('goes to the picker on confirm', () => {
    const state = createGameState({ confirmOpen: true });

    expect(reduceSudoku(state, { type: 'confirmNewGame' })).toBe(PICKER_STATE);
  });

  it('closes the dialog and keeps the game on cancel', () => {
    const state = createGameState({ confirmOpen: true, values: SOLVED_VALUES });
    const game = getGame(reduceSudoku(state, { type: 'cancelNewGame' }));

    expect(game.confirmOpen).toBe(false);
    expect(game.values).toBe(SOLVED_VALUES);
  });

  it('ignores confirm when the dialog is not open', () => {
    const state = createGameState();

    expect(reduceSudoku(state, { type: 'confirmNewGame' })).toBe(state);
  });
});

describe('purity', () => {
  it('returns a new state object and does not mutate the input', () => {
    // createGameState freezes the state deeply, so a mutation would throw.
    const state = createGameState({ selected: EMPTY_IDX });
    const next = reduceSudoku(state, { type: 'digit', digit: 4 });

    expect(next).not.toBe(state);
    expect(getGame(state).values[EMPTY_IDX]).toBe(0);
  });
});
