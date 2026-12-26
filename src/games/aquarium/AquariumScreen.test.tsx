import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AquariumScreen } from './AquariumScreen';
import { createEmptyCellMarks, type CellMarks } from './logic/aquariums';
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
const EMPTY_MARKS = createEmptyCellMarks(6);
/** The solution, except for a cross in the first cell of row 4. One tap there solves it. */
const ALMOST_SOLVED_MARKS: CellMarks = EMPTY_MARKS.map((_, cellIdx) => {
  if (cellIdx === 18) return 'dry';
  return cellIdx > 18 ? 'water' : null;
});

function createTestGame(cellMarks: CellMarks): GameState {
  return { ...createGame(6, 'easy', SEED), puzzle: PUZZLE, cellMarks };
}

function writeSaveWith(cellMarks: CellMarks): void {
  window.localStorage.setItem(
    SAVE_KEY,
    JSON.stringify(createSave(createTestGame(cellMarks))),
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

/** Shows the hand-made board with `cellMarks`. */
function renderBoard(cellMarks: CellMarks = EMPTY_MARKS): User {
  writeSaveWith(cellMarks);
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
  it('cycles one cell: empty, X, water, empty', async () => {
    const user = renderBoard();
    const names = ['X', 'water', 'empty'];

    for (const name of names) {
      await user.click(getCell(3, 2));

      expect(getCell(3, 2)).toHaveAccessibleName(
        `Row 3, column 2, aquarium 2, ${name}`,
      );
      // No other cell changes.
      expect(
        screen.getAllByRole('button', { name: /^Row .*, empty$/ }),
      ).toHaveLength(name === 'empty' ? 36 : 35);
    }
  });

  it('has no mode switch', () => {
    renderBoard();

    expect(
      screen.queryByRole('button', { name: 'Water' }),
    ).not.toBeInTheDocument();
  });
});

describe('AquariumScreen: drag', () => {
  /** jsdom has no layout, so the board gets a fixed size: 60 x 60 px, 10 px per cell. */
  function mockBoardRect(): HTMLElement {
    const board = screen.getByRole('group', { name: 'Aquarium board' });
    vi.spyOn(board, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, 60, 60),
    );
    return board;
  }

  const PRESSED = { isPrimary: true, button: 0, buttons: 1 };

  it('places crosses in all cells of the drag', () => {
    renderBoard();
    mockBoardRect();
    const startCell = getCell(1, 1);

    // A touch sends all its events to the cell where it started.
    fireEvent.pointerDown(startCell, { ...PRESSED, clientX: 5, clientY: 5 });
    fireEvent.pointerMove(startCell, { ...PRESSED, clientX: 35, clientY: 5 });
    fireEvent.pointerUp(startCell, { isPrimary: true });
    fireEvent.click(startCell);

    for (const column of [1, 2, 3, 4]) {
      expect(getCell(1, column)).toHaveAccessibleName(/, X$/);
    }
    expect(getCell(1, 5)).toHaveAccessibleName(/, empty$/);
  });

  it('ignores a position outside the board, a second finger and a hover', () => {
    renderBoard();
    mockBoardRect();
    const startCell = getCell(1, 1);
    const target = { clientX: 35, clientY: 5 };

    fireEvent.pointerDown(startCell, PRESSED);
    fireEvent.pointerMove(startCell, { ...PRESSED, clientX: 70, clientY: 5 });
    fireEvent.pointerMove(startCell, {
      ...PRESSED,
      ...target,
      isPrimary: false,
    });
    fireEvent.pointerMove(startCell, { ...PRESSED, ...target, buttons: 0 });

    expect(
      screen.getAllByRole('button', { name: /^Row .*, empty$/ }),
    ).toHaveLength(36);
  });
});

describe('AquariumScreen: conflicts', () => {
  it('marks a cross at or below water, and clears the mark when it is fixed', async () => {
    const user = renderBoard(EMPTY_MARKS.with(12, 'water'));
    expect(screen.queryByRole('button', { name: /conflict/ })).toBeNull();

    // Row 4 is below the water in row 3.
    await user.click(getCell(4, 6));
    expect(getCell(4, 6)).toHaveAccessibleName(/, X, conflict$/);
    expect(getCell(4, 6)).toHaveClass('aquarium-cell--conflict');

    await user.click(getCell(4, 6));
    expect(screen.queryByRole('button', { name: /conflict/ })).toBeNull();
  });
});

describe('AquariumScreen: clue status', () => {
  it('dims a clue when the water count is equal to it', async () => {
    const user = renderBoard(ALMOST_SOLVED_MARKS.with(18, null).with(35, null));
    expect(getClue('Row 1')).toHaveAccessibleName('Row 1 clue 0, complete');
    expect(getClue('Row 4')).toHaveAccessibleName('Row 4 clue 6');

    await user.dblClick(getCell(4));

    expect(getClue('Row 4')).toHaveAccessibleName('Row 4 clue 6, complete');
    expect(getClue('Row 4')).toHaveClass('aquarium-clue--complete');
  });

  it('marks too much water, and clears the mark when it is fixed', async () => {
    const user = renderBoard();

    await user.dblClick(getCell(2));
    expect(getClue('Row 2')).toHaveAccessibleName('Row 2 clue 0, error');
    expect(getClue('Row 2')).toHaveClass('aquarium-clue--error');

    await user.click(getCell(2));
    expect(getClue('Row 2')).toHaveAccessibleName('Row 2 clue 0, complete');
  });

  it('marks too many crosses', async () => {
    const user = renderBoard();

    await user.click(getCell(5));

    expect(getClue('Row 5')).toHaveAccessibleName('Row 5 clue 6, error');
  });
});

describe('AquariumScreen: win', () => {
  it('solves without crosses, opens the dialog, locks the board and clears the save', async () => {
    await solveBoard();

    expect(
      screen.getByRole('dialog', { name: SOLVED_MESSAGE }),
    ).toBeInTheDocument();
    expect(getCell(1)).toBeDisabled();
    expect(getButton('Hint')).toBeDisabled();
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
    expect(getColumnMarks()[2]).toBe('X');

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
    expect(marksBefore[5]).toBe('X');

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

    expect(getColumnMarks()[5]).toBe('X');
  });
});

describe('AquariumScreen: hint', () => {
  it('shows the text, the targets with a preview, and the reason line', async () => {
    const user = renderBoard();

    await user.click(getButton('Hint'));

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
    const cellMarks = EMPTY_MARKS.map((_, cellIdx) =>
      cellIdx < 3 ? 'water' : null,
    );
    window.localStorage.setItem(
      SAVE_KEY,
      JSON.stringify(createSave({ ...createTestGame(cellMarks), puzzle })),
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

  it('shows a settling hint without a reason line', async () => {
    const user = renderBoard(EMPTY_MARKS.with(24, 'water'));

    await user.click(getButton('Hint'));

    expect(getStatus()).toHaveTextContent(
      'Water settles in an aquarium. So these cells are water.',
    );
    expect(getCell(5, 2)).toHaveAccessibleName(/, empty, hint: water$/);
    expect(getCell(6, 1)).toHaveAccessibleName(/, empty, hint: water$/);
    expect(document.querySelector('.aquarium-clue--hint-reason')).toBeNull();
  });

  it('frames a wrong cell, without a preview', async () => {
    const user = renderBoard();
    await user.dblClick(getCell(2));

    await user.click(getButton('Hint'));

    expect(getStatus()).toHaveTextContent('This water is wrong.');
    expect(getCell(2)).toHaveAccessibleName(/, water, hint$/);
    expect(document.querySelector('.aquarium-mark--preview')).toBeNull();
  });

  it('clears the hint on a tap', async () => {
    const user = renderBoard();
    await user.click(getButton('Hint'));
    expect(getStatus()).not.toHaveTextContent(/^$/);

    await user.click(getCell(1));

    expect(getStatus()).toHaveTextContent(/^$/);
    expect(document.querySelector('.aquarium-cell--hint-target')).toBeNull();
  });
});
