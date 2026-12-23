import { describe, expect, it } from 'vitest';
import type { Cell, Digit, Grid } from './board';
import type { GameState } from './game';
import { createSave, parseSave, SAVE_VERSION } from './save';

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

const EMPTY_IDX = 2;
const GIVEN_IDX = 0;

const GAME: GameState = {
  level: 'hard',
  givens: GIVENS,
  solution: SOLUTION,
  values: new Array<Cell>(81)
    .fill(0)
    .map((value, cellIdx) => (cellIdx === EMPTY_IDX ? 1 : value)),
  drafts: new Array<readonly Digit[]>(81)
    .fill([])
    .map((cellDrafts, cellIdx) => (cellIdx === 3 ? [2, 6] : cellDrafts)),
  mode: 'draft',
  selected: 3,
  checkMarks: [EMPTY_IDX],
  solved: false,
  message: { text: 'Not correct', id: 4 },
  confirmOpen: true,
  rng: -123456789,
};

/** Simulates a write and read through `localStorage`. */
function roundTrip(data: unknown): unknown {
  return JSON.parse(JSON.stringify(data));
}

function createSaveWith(overrides: Record<string, unknown>): unknown {
  return roundTrip({ ...createSave(GAME), ...overrides });
}

function setCell(grid: Grid, cellIdx: number, value: Cell): Grid {
  return grid.map((cell, idx) => (idx === cellIdx ? value : cell));
}

describe('createSave and parseSave', () => {
  it('round-trips the saved fields', () => {
    const parsed = parseSave(roundTrip(createSave(GAME)));

    expect(parsed).toEqual({
      ...GAME,
      selected: null,
      message: null,
      confirmOpen: false,
    });
  });

  it('does not save selection, dialog or message', () => {
    const save = createSave(GAME);

    expect(save).not.toHaveProperty('selected');
    expect(save).not.toHaveProperty('confirmOpen');
    expect(save).not.toHaveProperty('message');
    expect(save).not.toHaveProperty('solved');
    expect(save.version).toBe(SAVE_VERSION);
  });
});

describe('parseSave rejects', () => {
  it('a value that is not a save object', () => {
    expect(parseSave(null)).toBeNull();
    expect(parseSave(undefined)).toBeNull();
    expect(parseSave('not json')).toBeNull();
    expect(parseSave(42)).toBeNull();
    expect(parseSave([])).toBeNull();
  });

  it('a different version', () => {
    expect(parseSave(createSaveWith({ version: SAVE_VERSION + 1 }))).toBeNull();
    expect(parseSave(createSaveWith({ version: '1' }))).toBeNull();
  });

  it.each([
    'version',
    'level',
    'givens',
    'solution',
    'values',
    'drafts',
    'mode',
    'checkMarks',
    'rng',
  ])('a save without %s', (field) => {
    const save = Object.fromEntries(
      Object.entries(createSave(GAME)).filter(([key]) => key !== field),
    );

    expect(parseSave(save)).toBeNull();
  });

  it('wrong lengths', () => {
    expect(parseSave(createSaveWith({ givens: GIVENS.slice(1) }))).toBeNull();
    expect(
      parseSave(createSaveWith({ solution: [...SOLUTION, 1] })),
    ).toBeNull();
    expect(parseSave(createSaveWith({ values: [] }))).toBeNull();
    expect(
      parseSave(createSaveWith({ drafts: GAME.drafts.slice(1) })),
    ).toBeNull();
  });

  it('wrong field types and values', () => {
    expect(parseSave(createSaveWith({ level: 'expert' }))).toBeNull();
    expect(parseSave(createSaveWith({ mode: 'pen' }))).toBeNull();
    expect(parseSave(createSaveWith({ rng: '1' }))).toBeNull();
    expect(parseSave(createSaveWith({ rng: 1.5 }))).toBeNull();
    expect(
      parseSave(
        createSaveWith({ values: setCell(GAME.values, 5, 10 as Cell) }),
      ),
    ).toBeNull();
  });

  it('drafts that are not ascending unique digits 1-9', () => {
    const withDrafts = (cellDrafts: unknown) =>
      createSaveWith({
        drafts: GAME.drafts.map((current, cellIdx) =>
          cellIdx === 3 ? cellDrafts : current,
        ),
      });

    expect(parseSave(withDrafts([6, 2]))).toBeNull();
    expect(parseSave(withDrafts([2, 2]))).toBeNull();
    expect(parseSave(withDrafts([0]))).toBeNull();
    expect(parseSave(withDrafts([10]))).toBeNull();
  });

  it('check marks out of range or not ascending', () => {
    expect(parseSave(createSaveWith({ checkMarks: [81] }))).toBeNull();
    expect(parseSave(createSaveWith({ checkMarks: [5, 2] }))).toBeNull();
  });

  it('a solution that is not a valid full grid', () => {
    expect(
      parseSave(createSaveWith({ solution: setCell(SOLUTION, 80, 0) })),
    ).toBeNull();
    const swapped = setCell(setCell(SOLUTION, 0, 3), 1, 5);
    expect(
      parseSave(
        createSaveWith({ solution: swapped, givens: setCell(GIVENS, 0, 0) }),
      ),
    ).toBeNull();
  });

  it('givens that disagree with the solution', () => {
    expect(
      parseSave(createSaveWith({ givens: setCell(GIVENS, GIVEN_IDX, 6) })),
    ).toBeNull();
  });

  it('a user value on a given cell', () => {
    expect(
      parseSave(createSaveWith({ values: setCell(GAME.values, GIVEN_IDX, 5) })),
    ).toBeNull();
  });
});
