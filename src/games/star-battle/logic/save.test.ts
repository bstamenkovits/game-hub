import { describe, expect, it } from 'vitest';
import { createEmptyBoard, type Cell } from './board';
import { createGame, type GameState } from './game';
import { getFixture } from './puzzleFixtures';
import {
  SAVE_VERSION,
  SETTINGS_VERSION,
  createSave,
  createSettings,
  parseSave,
  parseSettings,
} from './save';

const { puzzle: PUZZLE, solution: SOLUTION } = getFixture(10, 2, 'hard');

const CELLS = createEmptyBoard(10).map((_, cellIdx): Cell => {
  if (cellIdx === 0) return 'mark';
  return cellIdx === 1 ? 'star' : null;
});

const GAME: GameState = {
  ...createGame(PUZZLE),
  cells: CELLS,
  confirmOpen: true,
  solvedDialogOpen: true,
  hint: { kind: 'wrongCell', cellIdx: 1, text: 'This star is wrong.' },
};

function createSaveData(overrides: Record<string, unknown> = {}): unknown {
  return JSON.parse(JSON.stringify({ ...createSave(GAME), ...overrides }));
}

describe('createSave', () => {
  it('stores the game fields without dialogs or hint', () => {
    expect(createSave(GAME)).toEqual({
      version: SAVE_VERSION,
      size: 10,
      starCount: 2,
      level: 'hard',
      regions: PUZZLE.regions,
      cells: CELLS,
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

  it('marks a board with all stars as solved', () => {
    expect(parseSave(createSaveData({ cells: SOLUTION }))?.solved).toBe(true);
  });

  it.each([
    ['null', null],
    ['an array', []],
    ['a string', 'save'],
  ])('rejects %s', (_, data) => {
    expect(parseSave(data)).toBeNull();
  });

  it.each([
    ['another version', { version: 2 }],
    ['an unsupported size', { size: 7 }],
    ['an unsupported star count', { starCount: 3 }],
    ['an unknown level', { level: 'expert' }],
    ['regions that are not an array', { regions: 'abc' }],
    ['regions of the wrong length', { regions: [0] }],
    ['an unknown region index', { regions: [10, ...PUZZLE.regions.slice(1)] }],
    [
      'a region index that is a string',
      { regions: ['0', ...PUZZLE.regions.slice(1)] },
    ],
    [
      'a region in two parts',
      { regions: [PUZZLE.regions[99], ...PUZZLE.regions.slice(1)] },
    ],
    ['cells of the wrong length', { cells: createEmptyBoard(8) }],
    ['an unknown cell value', { cells: [1, ...CELLS.slice(1)] }],
  ])('rejects %s', (_, overrides) => {
    expect(parseSave(createSaveData(overrides))).toBeNull();
  });

  it('rejects 2 stars for a size that does not allow it', () => {
    const { puzzle } = getFixture(6, 1, 'easy');
    const save = createSave(createGame(puzzle));

    expect(parseSave(save)).not.toBeNull();
    expect(parseSave({ ...save, starCount: 2 })).toBeNull();
  });
});

describe('settings', () => {
  const REQUEST = { size: 12, starCount: 2, level: 'medium' } as const;

  it('round-trips through JSON', () => {
    const data: unknown = JSON.parse(JSON.stringify(createSettings(REQUEST)));

    expect(parseSettings(data)).toEqual(REQUEST);
  });

  it.each([
    ['null', null],
    ['another version', { ...REQUEST, version: 2 }],
    ['an unsupported size', { ...REQUEST, version: 1, size: 5 }],
    ['2 stars for 8x8', { ...REQUEST, version: 1, size: 8 }],
    ['an unknown level', { ...REQUEST, version: 1, level: 'expert' }],
  ])('rejects %s', (_, data) => {
    expect(SETTINGS_VERSION).toBe(1);
    expect(parseSettings(data)).toBeNull();
  });
});
