import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import type { Theme } from '../../theme/theme';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Cell, Digit } from './logic/board';
import { getRowIdx } from './logic/board';
import { createGame, type GameState } from './logic/game';
import { FUN_MESSAGES } from './logic/messages';
import { createSave, parseSave } from './logic/save';
import { SudokuScreen } from './SudokuScreen';
import { SAVE_KEY } from './storage';
import { MESSAGE_HIDE_MS } from './useSudokuEffects';

const SEED = 20241204;

/** The game that "Easy" creates with SEED. The logic is pure, so the screen creates the same one. */
const EASY_GAME = createGame('easy', SEED);

const EMPTY_IDXS = EASY_GAME.givens.flatMap((given, cellIdx) =>
  given === 0 ? [cellIdx] : [],
);

/** First empty cell that has a given in its row. */
const EMPTY_IDX =
  EMPTY_IDXS.find((cellIdx) =>
    EASY_GAME.givens.some(
      (given, otherIdx) =>
        given !== 0 && getRowIdx(otherIdx) === getRowIdx(cellIdx),
    ),
  ) ?? -1;

const CORRECT_DIGIT = EASY_GAME.solution[EMPTY_IDX] as Digit;
const WRONG_DIGIT = ((CORRECT_DIGIT % 9) + 1) as Digit;
const OTHER_WRONG_DIGIT = ((WRONG_DIGIT % 9) + 1) as Digit;

/** Index and digit of a given in the same row as EMPTY_IDX. */
const ROW_GIVEN_IDX = EASY_GAME.givens.findIndex(
  (given, cellIdx) =>
    given !== 0 && getRowIdx(cellIdx) === getRowIdx(EMPTY_IDX),
);
const ROW_GIVEN_DIGIT = EASY_GAME.givens[ROW_GIVEN_IDX] as Digit;

function getCellName(cellIdx: number): RegExp {
  const row = Math.floor(cellIdx / 9) + 1;
  const column = (cellIdx % 9) + 1;
  return new RegExp(`^Row ${String(row)}, column ${String(column)},`);
}

function getCell(cellIdx: number): HTMLElement {
  return screen.getByRole('button', { name: getCellName(cellIdx) });
}

function getStatus(): HTMLElement {
  return screen.getByRole('status');
}

function renderScreen(theme: Theme = 'dark') {
  return render(
    <MemoryRouter>
      <SudokuScreen theme={theme} createSeed={() => SEED} />
    </MemoryRouter>,
  );
}

function writeSaveFor(game: GameState): void {
  window.localStorage.setItem(SAVE_KEY, JSON.stringify(createSave(game)));
}

function readSavedGame(): GameState | null {
  const text = window.localStorage.getItem(SAVE_KEY);
  return text === null ? null : parseSave(JSON.parse(text));
}

/** EASY_GAME with every empty cell filled from the solution, except `exceptIdx`. */
function createAlmostSolvedGame(exceptIdx: number): GameState {
  return {
    ...EASY_GAME,
    values: EASY_GAME.solution.map<Cell>((digit, cellIdx) =>
      EASY_GAME.givens[cellIdx] === 0 && cellIdx !== exceptIdx ? digit : 0,
    ),
  };
}

async function startEasyGame(
  user: ReturnType<typeof userEvent.setup>,
  theme: Theme = 'dark',
) {
  renderScreen(theme);
  await user.click(screen.getByRole('button', { name: 'Easy' }));
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('SudokuScreen: level picker', () => {
  it('shows the levels and a Back to games link when there is no save', () => {
    renderScreen();

    expect(screen.getByRole('button', { name: 'Easy' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Medium' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hard' })).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Back to games' }),
    ).toBeInTheDocument();
  });

  it('shows the board with the givens of the picked level', async () => {
    const user = userEvent.setup();
    await startEasyGame(user);

    const givenCells = screen.getAllByRole('button', { name: /, given/ });
    expect(givenCells).toHaveLength(40);
    expect(
      screen.getByRole('link', { name: 'Back to games' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Sudoku · Easy' }),
    ).toBeInTheDocument();
  });
});

describe('SudokuScreen: input', () => {
  it('selects a cell and highlights its peers', async () => {
    const user = userEvent.setup();
    await startEasyGame(user);

    await user.click(getCell(EMPTY_IDX));

    expect(getCell(EMPTY_IDX)).toHaveAttribute('aria-pressed', 'true');
    expect(getCell(ROW_GIVEN_IDX)).toHaveClass('sudoku-cell--peer');
  });

  it('highlights cells with the same placed value', async () => {
    const user = userEvent.setup();
    await startEasyGame(user);

    await user.click(getCell(ROW_GIVEN_IDX));

    const sameValueIdxs = EASY_GAME.givens.flatMap((given, cellIdx) =>
      given === ROW_GIVEN_DIGIT ? [cellIdx] : [],
    );
    for (const cellIdx of sameValueIdxs) {
      expect(getCell(cellIdx)).toHaveClass('sudoku-cell--same-value');
    }
  });

  it('sets a value in Edit mode and clears it with the same digit', async () => {
    const user = userEvent.setup();
    await startEasyGame(user);

    await user.click(getCell(EMPTY_IDX));
    await user.click(
      screen.getByRole('button', { name: String(CORRECT_DIGIT) }),
    );
    expect(getCell(EMPTY_IDX).getAttribute('aria-label')).toMatch(
      new RegExp(`, ${String(CORRECT_DIGIT)}$`),
    );

    await user.click(
      screen.getByRole('button', { name: String(CORRECT_DIGIT) }),
    );
    expect(getCell(EMPTY_IDX).getAttribute('aria-label')).toMatch(/, empty$/);
  });

  it('toggles drafts, hides them under a value, and shows them again', async () => {
    const user = userEvent.setup();
    await startEasyGame(user);

    await user.click(getCell(EMPTY_IDX));
    await user.click(screen.getByRole('button', { name: 'Draft mode' }));
    await user.click(screen.getByRole('button', { name: '1' }));
    await user.click(screen.getByRole('button', { name: '9' }));
    expect(getCell(EMPTY_IDX).getAttribute('aria-label')).toMatch(
      /, empty, drafts 1 9$/,
    );

    await user.click(screen.getByRole('button', { name: '1' }));
    expect(getCell(EMPTY_IDX).getAttribute('aria-label')).toMatch(
      /, empty, drafts 9$/,
    );

    await user.click(screen.getByRole('button', { name: 'Draft mode' }));
    await user.click(screen.getByRole('button', { name: '5' }));
    expect(getCell(EMPTY_IDX).getAttribute('aria-label')).not.toMatch(/drafts/);
    expect(getCell(EMPTY_IDX)).toHaveTextContent(/^5$/);

    await user.click(screen.getByRole('button', { name: '5' }));
    expect(getCell(EMPTY_IDX).getAttribute('aria-label')).toMatch(
      /, empty, drafts 9$/,
    );
  });

  it('shows the Draft mode toggle as active only in Draft mode', async () => {
    const user = userEvent.setup();
    await startEasyGame(user);
    const draftToggle = screen.getByRole('button', { name: 'Draft mode' });

    expect(draftToggle).toHaveAttribute('aria-pressed', 'false');
    expect(draftToggle).not.toHaveClass('sudoku-round-button--active');

    await user.click(draftToggle);
    expect(draftToggle).toHaveAttribute('aria-pressed', 'true');
    expect(draftToggle).toHaveClass('sudoku-round-button--active');

    await user.click(draftToggle);
    expect(draftToggle).toHaveAttribute('aria-pressed', 'false');
    expect(draftToggle).not.toHaveClass('sudoku-round-button--active');
  });

  it('places the header buttons above the board and the round controls above the number pad', async () => {
    const user = userEvent.setup();
    await startEasyGame(user);
    const backLink = screen.getByRole('link', { name: 'Back to games' });
    const newGameButton = screen.getByRole('button', { name: 'New game' });
    const firstCell = getCell(0);
    const draftToggle = screen.getByRole('button', { name: 'Draft mode' });
    const eraseButton = screen.getByRole('button', { name: 'Erase' });
    const checkButton = screen.getByRole('button', { name: 'Check' });
    const numberPad = screen.getByRole('group', { name: 'Numbers' });

    const isBefore = (first: Node, second: Node) =>
      (first.compareDocumentPosition(second) &
        Node.DOCUMENT_POSITION_FOLLOWING) !==
      0;
    expect(isBefore(backLink, newGameButton)).toBe(true);
    expect(isBefore(newGameButton, firstCell)).toBe(true);
    expect(isBefore(firstCell, draftToggle)).toBe(true);
    expect(isBefore(draftToggle, eraseButton)).toBe(true);
    expect(isBefore(eraseButton, checkButton)).toBe(true);
    expect(isBefore(checkButton, numberPad)).toBe(true);
  });

  it('erases the value first, then the drafts', async () => {
    const user = userEvent.setup();
    await startEasyGame(user);

    await user.click(getCell(EMPTY_IDX));
    await user.click(screen.getByRole('button', { name: 'Draft mode' }));
    await user.click(screen.getByRole('button', { name: '3' }));
    await user.click(screen.getByRole('button', { name: 'Draft mode' }));
    await user.click(screen.getByRole('button', { name: '7' }));

    await user.click(screen.getByRole('button', { name: 'Erase' }));
    expect(getCell(EMPTY_IDX).getAttribute('aria-label')).toMatch(
      /, empty, drafts 3$/,
    );

    await user.click(screen.getByRole('button', { name: 'Erase' }));
    expect(getCell(EMPTY_IDX).getAttribute('aria-label')).toMatch(/, empty$/);
  });

  it('does not change a given cell', async () => {
    const user = userEvent.setup();
    await startEasyGame(user);

    await user.click(getCell(ROW_GIVEN_IDX));
    await user.click(screen.getByRole('button', { name: String(WRONG_DIGIT) }));
    await user.click(screen.getByRole('button', { name: 'Erase' }));

    expect(getCell(ROW_GIVEN_IDX)).toHaveTextContent(String(ROW_GIVEN_DIGIT));
  });

  it('highlights a conflict with a given live', async () => {
    const user = userEvent.setup();
    await startEasyGame(user);

    await user.click(getCell(EMPTY_IDX));
    await user.click(
      screen.getByRole('button', { name: String(ROW_GIVEN_DIGIT) }),
    );
    expect(getCell(EMPTY_IDX).getAttribute('aria-label')).toMatch(/conflict/);
    expect(getCell(ROW_GIVEN_IDX).getAttribute('aria-label')).toMatch(
      /conflict/,
    );
    expect(getCell(EMPTY_IDX)).toHaveClass('sudoku-cell--conflict');
    expect(getStatus()).toHaveTextContent('');

    await user.click(screen.getByRole('button', { name: 'Erase' }));
    expect(getCell(ROW_GIVEN_IDX).getAttribute('aria-label')).not.toMatch(
      /conflict/,
    );
  });
});

describe('SudokuScreen: light theme', () => {
  it('uses the minimal Draft mode, Erase and Check buttons', async () => {
    const user = userEvent.setup();
    await startEasyGame(user, 'light');

    const draftToggle = screen.getByRole('button', { name: 'Draft mode' });
    await user.click(getCell(EMPTY_IDX));
    await user.click(draftToggle);
    await user.click(screen.getByRole('button', { name: '3' }));

    expect(draftToggle).toHaveAttribute('aria-pressed', 'true');
    expect(draftToggle).toHaveClass('sudoku-round-button--active');
    expect(getCell(EMPTY_IDX).getAttribute('aria-label')).toMatch(
      /, empty, drafts 3$/,
    );

    await user.click(screen.getByRole('button', { name: 'Erase' }));
    expect(getCell(EMPTY_IDX).getAttribute('aria-label')).toMatch(/, empty$/);
    expect(screen.getByRole('button', { name: 'Check' })).toBeEnabled();
  });

  it('shows the eraser icon in the light theme and the trashcan icon in the dark theme', async () => {
    const user = userEvent.setup();
    const { unmount } = renderScreen('light');
    await user.click(screen.getByRole('button', { name: 'Easy' }));
    const lightIconPaths = screen
      .getByRole('button', { name: 'Erase' })
      .querySelectorAll('path');
    unmount();

    renderScreen('dark');
    const darkIconPaths = screen
      .getByRole('button', { name: 'Erase' })
      .querySelectorAll('path');

    expect(lightIconPaths).toHaveLength(2);
    expect(darkIconPaths).toHaveLength(5);
  });
});

describe('SudokuScreen: check', () => {
  it('marks a wrong cell and clears the mark when the value changes', async () => {
    const user = userEvent.setup();
    await startEasyGame(user);

    await user.click(getCell(EMPTY_IDX));
    await user.click(screen.getByRole('button', { name: String(WRONG_DIGIT) }));
    await user.click(screen.getByRole('button', { name: 'Check' }));
    expect(getCell(EMPTY_IDX).getAttribute('aria-label')).toMatch(/, wrong$/);
    expect(getCell(EMPTY_IDX)).toHaveClass('sudoku-cell--wrong');

    await user.click(
      screen.getByRole('button', { name: String(OTHER_WRONG_DIGIT) }),
    );
    expect(getCell(EMPTY_IDX).getAttribute('aria-label')).not.toMatch(/wrong/);
  });

  it('clears the mark when the value is erased', async () => {
    const user = userEvent.setup();
    await startEasyGame(user);

    await user.click(getCell(EMPTY_IDX));
    await user.click(screen.getByRole('button', { name: String(WRONG_DIGIT) }));
    await user.click(screen.getByRole('button', { name: 'Check' }));
    await user.click(screen.getByRole('button', { name: 'Erase' }));

    expect(getCell(EMPTY_IDX).getAttribute('aria-label')).not.toMatch(/wrong/);
  });

  it('shows a fun message when no cell is wrong', async () => {
    const user = userEvent.setup();
    await startEasyGame(user);

    await user.click(getCell(EMPTY_IDX));
    await user.click(
      screen.getByRole('button', { name: String(CORRECT_DIGIT) }),
    );
    await user.click(screen.getByRole('button', { name: 'Check' }));

    expect(FUN_MESSAGES).toContain(getStatus().textContent);
  });

  it('shows Not correct and marks the wrong cell on a full, wrong board', async () => {
    writeSaveFor(createAlmostSolvedGame(EMPTY_IDX));
    const user = userEvent.setup();
    renderScreen();

    await user.click(getCell(EMPTY_IDX));
    await user.click(screen.getByRole('button', { name: String(WRONG_DIGIT) }));
    await user.click(screen.getByRole('button', { name: 'Check' }));

    expect(getStatus()).toHaveTextContent('Not correct');
    expect(getCell(EMPTY_IDX).getAttribute('aria-label')).toMatch(/wrong/);
  });

  it('solves the game, locks the board and clears the save', async () => {
    writeSaveFor(createAlmostSolvedGame(EMPTY_IDX));
    const user = userEvent.setup();
    renderScreen();

    await user.click(getCell(EMPTY_IDX));
    await user.click(
      screen.getByRole('button', { name: String(CORRECT_DIGIT) }),
    );
    await user.click(screen.getByRole('button', { name: 'Check' }));

    expect(getStatus()).toHaveTextContent('Solved');
    expect(screen.getByRole('button', { name: '1' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Erase' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Check' })).toBeDisabled();
    expect(window.localStorage.getItem(SAVE_KEY)).toBeNull();
  });
});

describe('SudokuScreen: message timer', () => {
  beforeEach(() => {
    // Testing Library waits on setTimeout(0) between steps and does not detect
    // Vitest fake timers. shouldAdvanceTime lets those waits finish.
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  function setupUser() {
    return userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  }

  it('hides a message after 5 s', async () => {
    const user = setupUser();
    await startEasyGame(user);

    await user.click(screen.getByRole('button', { name: 'Check' }));
    expect(getStatus().textContent).not.toBe('');

    act(() => {
      vi.advanceTimersByTime(MESSAGE_HIDE_MS - 100);
    });
    expect(getStatus().textContent).not.toBe('');

    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(getStatus()).toHaveTextContent('');
  });

  it('restarts the 5 s timer when the same message shows again', async () => {
    writeSaveFor(createAlmostSolvedGame(EMPTY_IDX));
    const user = setupUser();
    renderScreen();

    await user.click(getCell(EMPTY_IDX));
    await user.click(screen.getByRole('button', { name: String(WRONG_DIGIT) }));
    await user.click(screen.getByRole('button', { name: 'Check' }));
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    await user.click(screen.getByRole('button', { name: 'Check' }));
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(getStatus()).toHaveTextContent('Not correct');

    act(() => {
      vi.advanceTimersByTime(MESSAGE_HIDE_MS - 3000);
    });
    expect(getStatus()).toHaveTextContent('');
  });

  it('keeps the Solved message', async () => {
    writeSaveFor(createAlmostSolvedGame(EMPTY_IDX));
    const user = setupUser();
    renderScreen();

    await user.click(getCell(EMPTY_IDX));
    await user.click(
      screen.getByRole('button', { name: String(CORRECT_DIGIT) }),
    );
    await user.click(screen.getByRole('button', { name: 'Check' }));
    act(() => {
      vi.advanceTimersByTime(MESSAGE_HIDE_MS * 2);
    });

    expect(getStatus()).toHaveTextContent('Solved');
  });
});

describe('SudokuScreen: new game', () => {
  it('asks to discard when the board has input, and cancel keeps the game', async () => {
    const user = userEvent.setup();
    await startEasyGame(user);
    await user.click(getCell(EMPTY_IDX));
    await user.click(
      screen.getByRole('button', { name: String(CORRECT_DIGIT) }),
    );

    await user.click(screen.getByRole('button', { name: 'New game' }));
    const dialog = screen.getByRole('dialog', { name: 'Discard this game?' });
    expect(dialog).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(getCell(EMPTY_IDX)).toHaveTextContent(String(CORRECT_DIGIT));
  });

  it('goes to the picker on Discard', async () => {
    const user = userEvent.setup();
    await startEasyGame(user);
    await user.click(getCell(EMPTY_IDX));
    await user.click(
      screen.getByRole('button', { name: String(CORRECT_DIGIT) }),
    );

    await user.click(screen.getByRole('button', { name: 'New game' }));
    await user.click(screen.getByRole('button', { name: 'Discard' }));

    expect(screen.getByRole('button', { name: 'Easy' })).toBeInTheDocument();
    expect(window.localStorage.getItem(SAVE_KEY)).toBeNull();
  });

  it('goes to the picker without a dialog when there is no input, also after a remount', async () => {
    const user = userEvent.setup();
    const { unmount } = renderScreen();
    await user.click(screen.getByRole('button', { name: 'Easy' }));

    await user.click(screen.getByRole('button', { name: 'New game' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Easy' })).toBeInTheDocument();

    unmount();
    renderScreen();
    expect(screen.getByRole('button', { name: 'Easy' })).toBeInTheDocument();
  });
});

describe('SudokuScreen: save', () => {
  it('writes the save on every change', async () => {
    const user = userEvent.setup();
    await startEasyGame(user);
    expect(readSavedGame()?.givens).toEqual(EASY_GAME.givens);

    await user.click(getCell(EMPTY_IDX));
    await user.click(
      screen.getByRole('button', { name: String(CORRECT_DIGIT) }),
    );

    expect(readSavedGame()?.values[EMPTY_IDX]).toBe(CORRECT_DIGIT);
  });

  it('resumes from a valid save', () => {
    const values = EASY_GAME.values.map((value, cellIdx) =>
      cellIdx === EMPTY_IDX ? CORRECT_DIGIT : value,
    );
    writeSaveFor({ ...EASY_GAME, values });

    renderScreen();

    expect(screen.queryByRole('button', { name: 'Easy' })).toBeNull();
    expect(getCell(EMPTY_IDX)).toHaveTextContent(String(CORRECT_DIGIT));
  });

  it('discards an invalid save and shows the picker', () => {
    window.localStorage.setItem(SAVE_KEY, 'not json');

    renderScreen();

    expect(screen.getByRole('button', { name: 'Easy' })).toBeInTheDocument();
    expect(window.localStorage.getItem(SAVE_KEY)).toBeNull();
  });

  it('discards a save with another version', () => {
    window.localStorage.setItem(
      SAVE_KEY,
      JSON.stringify({ ...createSave(EASY_GAME), version: 999 }),
    );

    renderScreen();

    expect(screen.getByRole('button', { name: 'Easy' })).toBeInTheDocument();
    expect(window.localStorage.getItem(SAVE_KEY)).toBeNull();
  });

  it('keeps working when storage throws on write', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    const user = userEvent.setup();
    await startEasyGame(user);

    await user.click(getCell(EMPTY_IDX));
    await user.click(
      screen.getByRole('button', { name: String(CORRECT_DIGIT) }),
    );

    expect(getCell(EMPTY_IDX)).toHaveTextContent(String(CORRECT_DIGIT));
  });
});
