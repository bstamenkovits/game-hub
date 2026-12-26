import { describe, expect, it } from 'vitest';
import { createEmptyCellMarks } from './aquariums';
import type { GameState } from './game';
import {
  SAVE_VERSION,
  SETTINGS_VERSION,
  createSave,
  createSettings,
  parseSave,
  parseSettings,
} from './save';

/** Three full-width aquariums of two rows. */
const AQUARIUM_IDXS = Array.from({ length: 36 }, (_, cellIdx) =>
  Math.floor(cellIdx / 12),
);

const GAME: GameState = {
  level: 'hard',
  puzzle: {
    size: 6,
    aquariumIdxs: AQUARIUM_IDXS,
    clues: [0, 0, 0, 6, 6, 6, 3, 3, 3, 3, 3, 3],
  },
  cellMarks: createEmptyCellMarks(6).with(0, 'dry').with(20, 'water'),
  stroke: { startMark: null, lastIdx: 0, isDrag: true, isPressed: true },
  solved: false,
  confirmOpen: true,
  solvedDialogOpen: true,
  hint: { kind: 'unavailable', text: 'No hint available.' },
};

function createSaveData(overrides: Record<string, unknown> = {}): unknown {
  return JSON.parse(JSON.stringify({ ...createSave(GAME), ...overrides }));
}

describe('createSave', () => {
  it('stores the puzzle and the marks, without dialogs or hint', () => {
    expect(createSave(GAME)).toEqual({
      version: SAVE_VERSION,
      size: 6,
      level: 'hard',
      aquariumIdxs: AQUARIUM_IDXS,
      clues: GAME.puzzle.clues,
      cellMarks: GAME.cellMarks,
    });
  });
});

describe('parseSave', () => {
  it('round-trips through JSON and resets the fields that are not saved', () => {
    expect(parseSave(createSaveData())).toEqual({
      ...GAME,
      stroke: null,
      confirmOpen: false,
      solvedDialogOpen: false,
      hint: null,
    });
  });

  it('marks a board with matching clues as solved', () => {
    const cellMarks = GAME.cellMarks.map((_, cellIdx) =>
      cellIdx >= 18 ? 'water' : null,
    );

    expect(parseSave(createSaveData({ cellMarks }))?.solved).toBe(true);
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
    ['aquariums of the wrong length', { aquariumIdxs: [0, 0] }],
    [
      'an aquarium index that is not a number',
      { aquariumIdxs: ['0', ...AQUARIUM_IDXS.slice(1)] },
    ],
    [
      'a gap in the aquarium indices',
      { aquariumIdxs: AQUARIUM_IDXS.map((idx) => (idx === 2 ? 3 : idx)) },
    ],
    ['an aquarium of one cell', { aquariumIdxs: AQUARIUM_IDXS.with(0, 3) }],
    [
      'an aquarium that is not connected',
      { aquariumIdxs: AQUARIUM_IDXS.with(0, 2) },
    ],
    ['clues of the wrong length', { clues: [1, 2] }],
    ['a clue above the size', { clues: GAME.puzzle.clues.with(0, 7) }],
    ['a clue below 0', { clues: GAME.puzzle.clues.with(0, -1) }],
    ['marks of the wrong length', { cellMarks: [null] }],
    ['an unknown mark', { cellMarks: GAME.cellMarks.map(() => 'fish') }],
  ])('rejects %s', (_, overrides) => {
    expect(parseSave(createSaveData(overrides))).toBeNull();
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
    ['an unsupported size', { version: 1, size: 14, level: 'easy' }],
    ['an unknown level', { version: 1, size: 6, level: 'expert' }],
  ])('rejects %s', (_, data) => {
    expect(parseSettings(data)).toBeNull();
  });
});
