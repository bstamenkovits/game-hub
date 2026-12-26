import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AquariumScreen } from './AquariumScreen';
import { createEmptyMarks, type AquariumMark } from './logic/aquariums';
import type { Puzzle } from './logic/board';
import { createGame, type GameState } from './logic/game';
import { generatePuzzle } from './logic/generate';
import { SOLVED_MESSAGE } from './logic/messages';
import { createSave, createSettings, parseSave } from './logic/save';
import { SAVE_KEY, SETTINGS_KEY } from './storage';

const SEED = 20261226;

type User = ReturnType<typeof userEvent.setup>;

/**
 * Hand-made board, loaded from a save. Aquariums 1, 2 and 3 are full-width blocks of two rows.
 * Water in the solution: none, the lower row, both rows.
 */
const PUZZLE: Puzzle = {
  size: 6,
  aquariumIdxs: Array.from({ length: 36 }, (_, cellIdx) =>
    Math.floor(cellIdx / 12),
  ),
  clues: [0, 0, 0, 6, 6, 6, 3, 3, 3, 3, 3, 3],
};
const EMPTY_MARKS = createEmptyMarks(3);
/** The solution, except that aquarium 2 is empty. A tap on row 4 solves it. */
const ALMOST_SOLVED_MARKS = EMPTY_MARKS.with(2, {
  waterRowCount: 2,
  dryRowCount: 0,
});

function createTestGame(marks: readonly AquariumMark[]): GameState {
  return { ...createGame(6, 'easy', SEED), puzzle: PUZZLE, marks };
}

function writeSaveWith(marks: readonly AquariumMark[]): void {
  window.localStorage.setItem(
    SAVE_KEY,
    JSON.stringify(createSave(createTestGame(marks))),
  );
}

function readSavedGame(): GameState | null {
  const text = window.localStorage.getItem(SAVE_KEY);
  return text === null ? null : parseSave(JSON.parse(text));
}

/** Rows and columns count from 1. */
function getCell(row: number, column = 1): HTMLElement {
  return screen.getByRole('button', {
    name: new RegExp(`^Row ${String(row)}, column ${String(column)},`),
  });
}

/** The marks in column 1, from top to bottom. */
function getColumnMarks(): (string | undefined)[] {
  return [1, 2, 3, 4, 5, 6].map(
    (row) => getCell(row).getAttribute('aria-label')?.split(', ')[3],
  );
}

function getClue(lineTitle: string): HTMLElement {
  return screen.getByRole('img', { name: new RegExp(`^${lineTitle} clue`) });
}

function getButton(name: string): HTMLElement {
  return screen.getByRole('button', { name });
}

function getStatus(): HTMLElement {
  return screen.getByRole('status');
}

function renderScreen() {
  return render(
    <MemoryRouter>
      <AquariumScreen createSeed={() => SEED} />
    </MemoryRouter>,
  );
}

/** Shows the hand-made board with `marks`. */
function renderBoard(marks: readonly AquariumMark[] = EMPTY_MARKS): User {
  writeSaveWith(marks);
  renderScreen();
  return userEvent.setup();
}

async function solveBoard(): Promise<User> {
  const user = renderBoard(ALMOST_SOLVED_MARKS);
  await user.click(getCell(4));
  return user;
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('AquariumScreen: picker', () => {
  it('shows sizes, levels, Start and Back to games, with 6x6 Easy selected', () => {
    renderScreen();

    for (const label of ['6x6', '8x8', '10x10', '12x12']) {
      expect(getButton(label)).toBeInTheDocument();
    }
    expect(
      screen.queryByRole('button', { name: '14x14' }),
    ).not.toBeInTheDocument();
    for (const label of ['Easy', 'Medium', 'Hard']) {
      expect(getButton(label)).toBeInTheDocument();
    }
    expect(getButton('6x6')).toHaveAttribute('aria-pressed', 'true');
    expect(getButton('Easy')).toHaveAttribute('aria-pressed', 'true');
    expect(getButton('Start')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Back to games' }),
    ).toBeInTheDocument();
  });

  it('starts the picked size and level and remembers them', async () => {
    const user = userEvent.setup();
    renderScreen();

    await user.click(getButton('8x8'));
    await user.click(getButton('Medium'));
    await user.click(getButton('Start'));

    expect(
      screen.getByRole('heading', { name: 'Aquarium · 8x8 · Medium' }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^Row / })).toHaveLength(64);
    expect(
      JSON.parse(window.localStorage.getItem(SETTINGS_KEY) ?? 'null'),
    ).toEqual(createSettings(8, 'medium'));
  });

  it('defaults to the last started size and level', () => {
    window.localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify(createSettings(12, 'hard')),
    );
    renderScreen();

    expect(getButton('12x12')).toHaveAttribute('aria-pressed', 'true');
    expect(getButton('Hard')).toHaveAttribute('aria-pressed', 'true');
  });
});

describe('AquariumScreen: board', () => {
  it('shows the clues and the aquariums of the generated puzzle', async () => {
    const { puzzle } = generatePuzzle(6, 'easy', SEED);
    const user = userEvent.setup();
    renderScreen();
    await user.click(getButton('Start'));

    const clueTexts = ['Column', 'Row'].flatMap((direction) =>
      screen
        .getAllByRole('img', { name: new RegExp(`^${direction} \\d+ clue`) })
        .map((clue) => Number(clue.textContent)),
    );
    expect(clueTexts).toEqual([
      ...puzzle.clues.slice(6),
      ...puzzle.clues.slice(0, 6),
    ]);
    screen
      .getAllByRole('button', { name: /^Row / })
      .forEach((cell, cellIdx) => {
        const aquariumNumber = (puzzle.aquariumIdxs[cellIdx] ?? -1) + 1;
        expect(cell).toHaveAccessibleName(
          new RegExp(`, aquarium ${String(aquariumNumber)}, empty$`),
        );
      });
  });

  it('draws the walls between the aquariums', () => {
    renderBoard();

    const path = document.querySelector('.aquarium-walls path');
    // Two walls of 6 cells: below row 2 and below row 4.
    expect(path?.getAttribute('d')?.match(/M/g)).toHaveLength(12);
    expect(path?.getAttribute('d')).toMatch(/^M0 2L1 2/);
  });
});

describe('AquariumScreen: taps', () => {
  it('starts in water mode', () => {
    renderBoard();

    expect(getButton('Water')).toHaveAttribute('aria-pressed', 'true');
    expect(getButton('X')).toHaveAttribute('aria-pressed', 'false');
  });

  it('water fills the row and the lower rows of the aquarium', async () => {
    const user = renderBoard();

    await user.click(getCell(3, 5));
    expect(getColumnMarks()).toEqual([
      'empty',
      'empty',
      'water',
      'water',
      'empty',
      'empty',
    ]);

    // A second tap clears this row and keeps the lower row.
    await user.click(getCell(3, 2));
    expect(getColumnMarks()[2]).toBe('empty');
    expect(getColumnMarks()[3]).toBe('water');
  });

  it('X marks the row and the higher rows, without water', async () => {
    const user = renderBoard();

    await user.click(getButton('X'));
    await user.click(getCell(5));
    expect(getColumnMarks()).toEqual([
      'empty',
      'empty',
      'empty',
      'empty',
      'X',
      'empty',
    ]);

    await user.click(getCell(6));
    expect(getColumnMarks().slice(4)).toEqual(['X', 'X']);

    // A tap on the upper X row clears the lower X row too.
    await user.click(getCell(5));
    expect(getColumnMarks().slice(4)).toEqual(['empty', 'empty']);
  });

  it('replaces the other mark', async () => {
    const user = renderBoard();
    await user.click(getCell(1));

    await user.click(getButton('X'));
    await user.click(getCell(1));
    expect(getColumnMarks().slice(0, 2)).toEqual(['X', 'water']);

    await user.click(getButton('Water'));
    await user.click(getCell(1));
    expect(getColumnMarks().slice(0, 2)).toEqual(['water', 'water']);
  });

  it('shows the wave only on the top water row', async () => {
    const user = renderBoard();

    await user.click(getCell(3));

    expect(getCell(3).querySelector('.aquarium-wave')).toBeInTheDocument();
    expect(getCell(4).querySelector('.aquarium-wave')).toBeNull();
  });
});

describe('AquariumScreen: clue status', () => {
  it('dims a clue when the water count is equal to it', async () => {
    const user = renderBoard();
    expect(getClue('Row 1')).toHaveAccessibleName('Row 1 clue 0, complete');
    expect(getClue('Row 4')).toHaveAccessibleName('Row 4 clue 6');

    await user.click(getCell(4));

    expect(getClue('Row 4')).toHaveAccessibleName('Row 4 clue 6, complete');
    expect(getClue('Row 4')).toHaveClass('aquarium-clue--complete');
  });

  it('marks too much water, and clears the mark when it is fixed', async () => {
    const user = renderBoard();

    await user.click(getCell(2));
    expect(getClue('Row 2')).toHaveAccessibleName('Row 2 clue 0, error');
    expect(getClue('Row 2')).toHaveClass('aquarium-clue--error');

    await user.click(getCell(2));
    expect(getClue('Row 2')).toHaveAccessibleName('Row 2 clue 0, complete');
  });

  it('marks too many X', async () => {
    const user = renderBoard();

    await user.click(getButton('X'));
    await user.click(getCell(5));

    expect(getClue('Row 5')).toHaveAccessibleName('Row 5 clue 6, error');
  });
});

describe('AquariumScreen: win', () => {
  it('solves without X, opens the dialog, locks the board and clears the save', async () => {
    await solveBoard();

    expect(
      screen.getByRole('dialog', { name: SOLVED_MESSAGE }),
    ).toBeInTheDocument();
    expect(getCell(1)).toBeDisabled();
    expect(getButton('Hint')).toBeDisabled();
    expect(getButton('Water')).toBeDisabled();
    expect(getButton('X')).toBeDisabled();
    expect(window.localStorage.getItem(SAVE_KEY)).toBeNull();
  });

  it('Close hides the dialog and keeps the locked board', async () => {
    const user = await solveBoard();

    await user.click(getButton('Close'));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(getCell(4)).toBeDisabled();
    expect(getColumnMarks()[3]).toBe('water');
  });

  it('New game in the dialog goes to the picker', async () => {
    const user = await solveBoard();

    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'New game',
      }),
    );

    expect(getButton('Start')).toBeInTheDocument();
  });
});

describe('AquariumScreen: new game', () => {
  it('goes straight to the picker without player input', async () => {
    const user = renderBoard();

    await user.click(getButton('X'));
    await user.click(getButton('New game'));

    expect(getButton('Start')).toBeInTheDocument();
  });

  it('asks before it discards a game with player input', async () => {
    const user = renderBoard();
    await user.click(getCell(3));

    await user.click(getButton('New game'));
    expect(
      screen.getByRole('dialog', { name: 'Discard this game?' }),
    ).toBeInTheDocument();

    await user.click(getButton('Cancel'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(getColumnMarks()[2]).toBe('water');

    await user.click(getButton('New game'));
    await user.click(getButton('Discard'));
    expect(getButton('Start')).toBeInTheDocument();
    expect(window.localStorage.getItem(SAVE_KEY)).toBeNull();
  });
});

describe('AquariumScreen: save', () => {
  it('saves every change and resumes after a reload', async () => {
    const user = userEvent.setup();
    const { unmount } = renderScreen();
    await user.click(getButton('Start'));
    await user.click(getCell(6));
    const savedGame = readSavedGame();
    const marksBefore = getColumnMarks();

    expect(savedGame?.puzzle).toEqual(generatePuzzle(6, 'easy', SEED).puzzle);
    expect(marksBefore[5]).toBe('water');

    unmount();
    renderScreen();

    expect(
      screen.getByRole('heading', { name: 'Aquarium · 6x6 · Easy' }),
    ).toBeInTheDocument();
    expect(getColumnMarks()).toEqual(marksBefore);
  });

  it('ignores a broken save and shows the picker', () => {
    window.localStorage.setItem(SAVE_KEY, '{not json');
    renderScreen();

    expect(getButton('Start')).toBeInTheDocument();
  });

  it('keeps working when storage is full', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    const user = userEvent.setup();
    renderScreen();
    await user.click(getButton('Start'));

    await user.click(getCell(6));

    expect(getColumnMarks()[5]).toBe('water');
  });
});

describe('AquariumScreen: hint', () => {
  it('shows the text, the targets with a preview, and the reason line', async () => {
    const user = renderBoard();

    await user.click(getButton('Hint'));

    // Row 1 has clue 0. X in row 1 changes only row 1 of aquarium 1.
    expect(getStatus()).toHaveTextContent(
      'Row 1 already has its 0 water cells. So these cells are X.',
    );
    for (const column of [1, 2, 3, 4, 5, 6]) {
      const target = getCell(1, column);
      expect(target).toHaveClass('aquarium-cell--hint-target');
      expect(target).toHaveAccessibleName(/empty, hint: X, hint reason$/);
      expect(target.querySelector('.aquarium-mark--preview')).toHaveClass(
        'aquarium-mark--dry',
      );
    }
    expect(getCell(2)).not.toHaveClass('aquarium-cell--hint-target');
    expect(getClue('Row 1')).toHaveClass('aquarium-clue--hint-reason');
    expect(getClue('Row 2')).not.toHaveClass('aquarium-clue--hint-reason');
  });

  it('marks only the cells without water in the reason line', async () => {
    // Left and right half: aquariums of 1, 2 and 3 rows. Row 1 has its water at the left.
    const puzzle: Puzzle = {
      size: 6,
      aquariumIdxs: ['000333', '111444', '111444', '222555', '222555', '222555']
        .join('')
        .split('')
        .map(Number),
      clues: [3, 3, 3, 3, 3, 3, 1, 1, 1, 5, 5, 5],
    };
    const marks = createEmptyMarks(6).with(0, {
      waterRowCount: 1,
      dryRowCount: 0,
    });
    window.localStorage.setItem(
      SAVE_KEY,
      JSON.stringify(createSave({ ...createTestGame(marks), puzzle })),
    );
    renderScreen();

    await userEvent.setup().click(getButton('Hint'));

    expect(getStatus()).toHaveTextContent(
      'Row 1 already has its 3 water cells. So these cells are X.',
    );
    expect(getCell(1, 3)).toHaveAccessibleName(/, water$/);
    expect(getCell(1, 3)).not.toHaveClass('aquarium-cell--hint-reason');
    expect(getCell(1, 4)).toHaveClass('aquarium-cell--hint-reason');
  });

  it('frames the lowest wrong water row, without a preview', async () => {
    const user = renderBoard();
    await user.click(getCell(1));

    await user.click(getButton('Hint'));

    expect(getStatus()).toHaveTextContent('This water is wrong.');
    expect(getCell(2)).toHaveAccessibleName(/, water, hint$/);
    expect(getCell(1)).not.toHaveClass('aquarium-cell--hint-target');
    expect(document.querySelector('.aquarium-mark--preview')).toBeNull();

    // One tap there removes all wrong water.
    await user.click(getCell(2));
    expect(getColumnMarks().slice(0, 2)).toEqual(['empty', 'empty']);
  });

  it('keeps the hint on a mode change and clears it on a tap', async () => {
    const user = renderBoard();
    await user.click(getButton('Hint'));

    await user.click(getButton('X'));
    expect(getStatus()).not.toHaveTextContent(/^$/);

    await user.click(getCell(1));
    expect(getStatus()).toHaveTextContent(/^$/);
    expect(document.querySelector('.aquarium-cell--hint-target')).toBeNull();
  });
});
