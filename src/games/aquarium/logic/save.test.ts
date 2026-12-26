import { describe, expect, it } from 'vitest';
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
  marks: [
    { waterRowCount: 0, dryRowCount: 2 },
    { waterRowCount: 1, dryRowCount: 1 },
    { waterRowCount: 0, dryRowCount: 0 },
  ],
  tapMode: 'dry',
  solved: false,
  confirmOpen: true,
  solvedDialogOpen: true,
  hint: { kind: 'unavailable', text: 'No hint available.' },
};

function createSaveData(overrides: Record<string, unknown> = {}): unknown {
  return JSON.parse(JSON.stringify({ ...createSave(GAME), ...overrides }));
}

describe('createSave', () => {
  it('stores the puzzle and the marks, without mode, dialogs or hint', () => {
    expect(createSave(GAME)).toEqual({
      version: SAVE_VERSION,
      size: 6,
      level: 'hard',
      aquariumIdxs: AQUARIUM_IDXS,
      clues: GAME.puzzle.clues,
      marks: GAME.marks,
    });
  });
});

describe('parseSave', () => {
  it('round-trips through JSON and resets the fields that are not saved', () => {
    expect(parseSave(createSaveData())).toEqual({
      ...GAME,
      tapMode: 'water',
      confirmOpen: false,
      solvedDialogOpen: false,
      hint: null,
    });
  });

  it('marks a board with matching clues as solved', () => {
    const marks = GAME.marks.with(2, { waterRowCount: 2, dryRowCount: 0 });

    expect(parseSave(createSaveData({ marks }))?.solved).toBe(true);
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
    [
      'an aquarium of one cell',
      {
        aquariumIdxs: AQUARIUM_IDXS.with(0, 3),
        marks: [...GAME.marks, { waterRowCount: 0, dryRowCount: 0 }],
      },
    ],
    [
      'an aquarium that is not connected',
      { aquariumIdxs: AQUARIUM_IDXS.with(0, 2) },
    ],
    ['clues of the wrong length', { clues: [1, 2] }],
    ['a clue above the size', { clues: GAME.puzzle.clues.with(0, 7) }],
    ['a clue below 0', { clues: GAME.puzzle.clues.with(0, -1) }],
    ['marks of the wrong length', { marks: GAME.marks.slice(1) }],
    ['a mark that is not an object', { marks: GAME.marks.map(() => 1) }],
    [
      'more marked rows than the aquarium has',
      { marks: GAME.marks.with(0, { waterRowCount: 1, dryRowCount: 2 }) },
    ],
    [
      'a negative row count',
      { marks: GAME.marks.with(0, { waterRowCount: -1, dryRowCount: 0 }) },
    ],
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
