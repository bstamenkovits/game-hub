import { describe, expect, it } from 'vitest';
import { createEmptyGrid, type Cell, type Grid } from './board';
import type { GameState } from './game';
import { generatePuzzle } from './generate';
import {
  SAVE_VERSION,
  SETTINGS_VERSION,
  createSave,
  createSettings,
  parseSave,
  parseSettings,
} from './save';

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

const GIVENS = parseGrid(`
  b..b..
  ..g..g
  g..b..
  ..b..g
  g..g..
  ..b..b
`);

const EMPTY_IDX = 1;
const GIVEN_IDX = 0;

const GAME: GameState = {
  size: 6,
  level: 'hard',
  givens: GIVENS,
  values: createEmptyGrid(6).map((value, cellIdx) =>
    cellIdx === EMPTY_IDX ? 'green' : value,
  ),
  solved: false,
  confirmOpen: true,
  solvedDialogOpen: true,
  hint: { kind: 'wrongTile', cellIdx: EMPTY_IDX, text: 'This dot is wrong.' },
};

function createSaveData(overrides: Record<string, unknown> = {}): unknown {
  return JSON.parse(JSON.stringify({ ...createSave(GAME), ...overrides }));
}

describe('createSave', () => {
  it('stores the game fields without solution, dialog or hint', () => {
    expect(createSave(GAME)).toEqual({
      version: SAVE_VERSION,
      size: 6,
      level: 'hard',
      givens: GAME.givens,
      values: GAME.values,
    });
  });
});

describe('parseSave', () => {
  it('round-trips through JSON and resets transient fields', () => {
    expect(parseSave(createSaveData())).toEqual({
      ...GAME,
      confirmOpen: false,
      solvedDialogOpen: false,
      hint: null,
    });
  });

  it('marks a valid full board as solved', () => {
    const puzzle = generatePuzzle(6, 'easy', 1);
    const values = puzzle.solution.map((cell, cellIdx) =>
      puzzle.givens[cellIdx] === null ? cell : null,
    );
    const data = createSaveData({ givens: puzzle.givens, values });

    expect(parseSave(data)?.solved).toBe(true);
  });

  it.each([
    ['null', null],
    ['an array', []],
    ['a string', 'save'],
  ])('rejects %s', (_, data) => {
    expect(parseSave(data)).toBeNull();
  });

  it.each([
    ['version 1', { version: 1 }],
    ['another version', { version: 3 }],
    ['an unsupported size', { size: 7 }],
    ['an unknown level', { level: 'expert' }],
    ['givens of the wrong length', { givens: [null] }],
    ['values of the wrong length', { values: createEmptyGrid(8) }],
    ['an unknown cell value', { values: [1, ...createEmptyGrid(6).slice(1)] }],
  ])('rejects %s', (_, overrides) => {
    expect(parseSave(createSaveData(overrides))).toBeNull();
  });

  it('rejects a player value on a given cell', () => {
    const values = createEmptyGrid(6).map((value, cellIdx) =>
      cellIdx === GIVEN_IDX ? 'green' : value,
    );

    expect(parseSave(createSaveData({ values }))).toBeNull();
  });

  it('rejects givens that break a rule', () => {
    const givens = parseGrid('bbb' + '.'.repeat(33));

    expect(
      parseSave(createSaveData({ givens, values: createEmptyGrid(6) })),
    ).toBeNull();
  });
});

describe('settings', () => {
  it('round-trips through JSON', () => {
    const data: unknown = JSON.parse(
      JSON.stringify(createSettings(12, 'medium')),
    );

    expect(parseSettings(data)).toEqual({ size: 12, level: 'medium' });
  });

  it('stores the version', () => {
    expect(createSettings(6, 'easy').version).toBe(SETTINGS_VERSION);
  });

  it.each([
    ['null', null],
    ['another version', { version: 2, size: 6, level: 'easy' }],
    ['an unsupported size', { version: 1, size: 5, level: 'easy' }],
    ['an unknown level', { version: 1, size: 6, level: 'expert' }],
  ])('rejects %s', (_, data) => {
    expect(parseSettings(data)).toBeNull();
  });
});
