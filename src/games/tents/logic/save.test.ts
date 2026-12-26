import { describe, expect, it } from 'vitest';
import { createEmptyGrid } from './board';
import { createGame, type GameState } from './game';
import { generatePuzzle } from './generate';
import {
  SAVE_VERSION,
  SETTINGS_VERSION,
  createSave,
  createSettings,
  parseSave,
  parseSettings,
} from './save';

const { puzzle: PUZZLE, tents: SOLVED_TENTS } = generatePuzzle(6, 'easy', 1);
const TREE_IDX = PUZZLE.treeIdxs[0] ?? -1;
const TENT_IDX = SOLVED_TENTS.indexOf('tent');

const GAME: GameState = {
  ...createGame(6, 'easy', 1),
  values: createEmptyGrid(6).map((value, cellIdx) =>
    cellIdx === TENT_IDX ? 'grass' : value,
  ),
  confirmOpen: true,
  solvedDialogOpen: true,
  hint: { kind: 'unavailable', text: 'No hint available.' },
};

function createSaveData(overrides: Record<string, unknown> = {}): unknown {
  return JSON.parse(JSON.stringify({ ...createSave(GAME), ...overrides }));
}

/** The clues with `delta` added to the line `addIdx` and removed from the line `removeIdx`. */
function moveCount(addIdx: number, removeIdx: number, delta = 1): number[] {
  return PUZZLE.lineCounts.map((count, lineIdx) => {
    if (lineIdx === addIdx) return count + delta;
    return lineIdx === removeIdx ? count - delta : count;
  });
}

describe('createSave', () => {
  it('stores the game fields without solution, dialogs or hint', () => {
    expect(createSave(GAME)).toEqual({
      version: SAVE_VERSION,
      size: 6,
      level: 'easy',
      treeIdxs: PUZZLE.treeIdxs,
      lineCounts: PUZZLE.lineCounts,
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

  it('marks a solved board as solved', () => {
    expect(parseSave(createSaveData({ values: SOLVED_TENTS }))?.solved).toBe(
      true,
    );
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
    ['an unsupported size', { size: 14 }],
    ['an unknown level', { level: 'expert' }],
    ['values of the wrong length', { values: createEmptyGrid(8) }],
    ['an unknown cell value', { values: [1, ...createEmptyGrid(6).slice(1)] }],
    ['missing trees', { treeIdxs: undefined }],
    ['too few trees', { treeIdxs: PUZZLE.treeIdxs.slice(1) }],
    [
      'trees that are not ascending',
      { treeIdxs: [...PUZZLE.treeIdxs].reverse() },
    ],
    ['a tree that is there twice', { treeIdxs: [0, 0, 1, 2, 3, 4, 5] }],
    ['a tree outside the board', { treeIdxs: [0, 1, 2, 3, 4, 5, 36] }],
    [
      'a tree index that is not an integer',
      { treeIdxs: [0.5, 1, 2, 3, 4, 5, 6] },
    ],
    ['too few clues', { lineCounts: PUZZLE.lineCounts.slice(1) }],
    ['a negative clue', { lineCounts: moveCount(0, 1, 9) }],
    [
      'a clue that is not a number',
      { lineCounts: PUZZLE.lineCounts.map(String) },
    ],
    [
      'row sums that differ from the tree count',
      { lineCounts: moveCount(0, 6) },
    ],
    [
      'column sums that differ from the tree count',
      { lineCounts: moveCount(6, -1) },
    ],
  ])('rejects %s', (_, overrides) => {
    expect(parseSave(createSaveData(overrides))).toBeNull();
  });

  it('rejects a mark on a tree', () => {
    const values = createEmptyGrid(6).map((value, cellIdx) =>
      cellIdx === TREE_IDX ? 'grass' : value,
    );

    expect(parseSave(createSaveData({ values }))).toBeNull();
  });
});

describe('settings', () => {
  it('round-trips through JSON', () => {
    const data: unknown = JSON.parse(
      JSON.stringify(createSettings(12, 'medium')),
    );

    expect(parseSettings(data)).toEqual({ size: 12, level: 'medium' });
  });

  it.each([
    ['null', null],
    [
      'another version',
      { version: SETTINGS_VERSION + 1, size: 6, level: 'easy' },
    ],
    ['an unsupported size', { version: 1, size: 14, level: 'easy' }],
    ['an unknown level', { version: 1, size: 6, level: 'expert' }],
  ])('rejects %s', (_, data) => {
    expect(parseSettings(data)).toBeNull();
  });
});
