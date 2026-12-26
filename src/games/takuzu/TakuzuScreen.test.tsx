import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Cell, Grid, Tile } from './logic/board';
import { findRuleBreakIdxs } from './logic/checks';
import { createGame, type GameState } from './logic/game';
import { generatePuzzle } from './logic/generate';
import { getHint } from './logic/hint';
import { SOLVED_MESSAGE } from './logic/messages';
import { createSave, createSettings, parseSave } from './logic/save';
import { SAVE_KEY, SETTINGS_KEY } from './storage';
import { TakuzuScreen } from './TakuzuScreen';

const SEED = 20241225;

/** The game that Start creates for 6x6 Easy with SEED. The logic is pure, so the screen creates the same one. */
const EASY_GAME = createGame(6, 'easy', SEED);
const SOLUTION: Grid = generatePuzzle(6, 'easy', SEED).solution;

const EMPTY_IDXS = EASY_GAME.givens.flatMap((given, cellIdx) =>
  given === null ? [cellIdx] : [],
);
const EMPTY_IDX = EMPTY_IDXS[0] ?? -1;
const GIVEN_IDX = EASY_GAME.givens.findIndex((given) => given !== null);

const CORRECT_TILE: Tile = SOLUTION[EMPTY_IDX] ?? 'blue';

function getOtherTile(tile: Tile): Tile {
  return tile === 'blue' ? 'green' : 'blue';
}

/** First empty cell where the wrong tile alone breaks no rule on the starting board. */
const QUIET_WRONG_IDX =
  EMPTY_IDXS.find((cellIdx) => {
    const board = EASY_GAME.givens.map((given, otherIdx) =>
      otherIdx === cellIdx ? getOtherTile(SOLUTION[cellIdx] ?? 'blue') : given,
    );
    return findRuleBreakIdxs(board, 6).length === 0;
  }) ?? -1;
const QUIET_WRONG_TILE: Tile = getOtherTile(
  SOLUTION[QUIET_WRONG_IDX] ?? 'blue',
);

/** The hint for the starting board. The logic is pure, so the screen shows the same one. */
const START_HINT = getHint(EASY_GAME.givens, SOLUTION, 6);
const START_DEDUCTION = START_HINT?.kind === 'deduction' ? START_HINT : null;
const TILE_LABELS = { blue: 'ring', green: 'dot' } as const;

/** First empty cell whose solution is green, so one tap (blue) is wrong. */
const GREEN_IDX =
  EMPTY_IDXS.find((cellIdx) => SOLUTION[cellIdx] === 'green') ?? -1;

function getCellName(cellIdx: number, size = 6): RegExp {
  const row = Math.floor(cellIdx / size) + 1;
  const column = (cellIdx % size) + 1;
  return new RegExp(`^Row ${String(row)}, column ${String(column)},`);
}

function getCell(cellIdx: number): HTMLElement {
  return screen.getByRole('button', { name: getCellName(cellIdx) });
}

function getStatus(): HTMLElement {
  return screen.getByRole('status');
}

function renderScreen() {
  return render(
    <MemoryRouter>
      <TakuzuScreen createSeed={() => SEED} />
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
    values: SOLUTION.map<Cell>((tile, cellIdx) =>
      EASY_GAME.givens[cellIdx] === null && cellIdx !== exceptIdx ? tile : null,
    ),
  };
}

/** Number of taps that turn an empty cell into `tile`. */
function getTapCount(tile: Tile): number {
  return tile === 'blue' ? 1 : 2;
}

async function tapCell(
  user: ReturnType<typeof userEvent.setup>,
  cellIdx: number,
  count: number,
) {
  for (let i = 0; i < count; i++) {
    await user.click(getCell(cellIdx));
  }
}

async function startEasyGame(user: ReturnType<typeof userEvent.setup>) {
  renderScreen();
  await user.click(screen.getByRole('button', { name: 'Start' }));
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('TakuzuScreen: picker', () => {
  it('shows sizes, levels, Start and Back to games, with 6x6 Easy selected', () => {
    renderScreen();

    for (const label of ['6x6', '8x8', '10x10', '12x12', '14x14']) {
      expect(screen.getByRole('button', { name: label })).toBeInTheDocument();
    }
    for (const label of ['Easy', 'Medium', 'Hard']) {
      expect(screen.getByRole('button', { name: label })).toBeInTheDocument();
    }
    expect(screen.getByRole('button', { name: '6x6' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Easy' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Back to games' }),
    ).toBeInTheDocument();
  });

  it('starts the picked size and level and remembers them', async () => {
    const user = userEvent.setup();
    renderScreen();

    await user.click(screen.getByRole('button', { name: '8x8' }));
    await user.click(screen.getByRole('button', { name: 'Medium' }));
    await user.click(screen.getByRole('button', { name: 'Start' }));

    expect(
      screen.getByRole('heading', { name: 'Takuzu · 8x8 · Medium' }),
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

    expect(screen.getByRole('button', { name: '12x12' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Hard' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('ignores invalid settings', () => {
    window.localStorage.setItem(SETTINGS_KEY, '{"version":1,"size":7}');
    renderScreen();

    expect(screen.getByRole('button', { name: '6x6' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
});

describe('TakuzuScreen: board', () => {
  it('shows the givens of the generated puzzle', async () => {
    const user = userEvent.setup();
    await startEasyGame(user);

    const givenCount = EASY_GAME.givens.filter(
      (given) => given !== null,
    ).length;
    expect(screen.getAllByRole('button', { name: /, given/ })).toHaveLength(
      givenCount,
    );
    expect(
      screen.getByRole('heading', { name: 'Takuzu · 6x6 · Easy' }),
    ).toBeInTheDocument();
  });

  it('cycles a cell empty → ring → dot → empty', async () => {
    const user = userEvent.setup();
    await startEasyGame(user);

    // A live rule break can add ", rule break" after the value.
    expect(getCell(EMPTY_IDX)).toHaveAccessibleName(/, empty(,|$)/);
    await user.click(getCell(EMPTY_IDX));
    expect(getCell(EMPTY_IDX)).toHaveAccessibleName(/, ring(,|$)/);
    await user.click(getCell(EMPTY_IDX));
    expect(getCell(EMPTY_IDX)).toHaveAccessibleName(/, dot(,|$)/);
    await user.click(getCell(EMPTY_IDX));
    expect(getCell(EMPTY_IDX)).toHaveAccessibleName(/, empty(,|$)/);
  });

  it('does not change a given', async () => {
    const user = userEvent.setup();
    await startEasyGame(user);
    const nameBefore = getCell(GIVEN_IDX).getAttribute('aria-label');

    await user.click(getCell(GIVEN_IDX));

    expect(getCell(GIVEN_IDX)).toHaveAttribute('aria-label', nameBefore);
  });

  it('marks given cells, not player cells, as given', async () => {
    const user = userEvent.setup();
    await startEasyGame(user);
    await user.click(getCell(EMPTY_IDX));

    expect(getCell(GIVEN_IDX)).toHaveClass('takuzu-cell--given');
    expect(getCell(EMPTY_IDX)).not.toHaveClass('takuzu-cell--given');
    expect(getCell(EMPTY_IDX).querySelector('.takuzu-tile')).toHaveClass(
      'takuzu-tile--blue',
    );
  });
});

describe('TakuzuScreen: live rule check', () => {
  it('has no Check button', async () => {
    const user = userEvent.setup();
    await startEasyGame(user);

    expect(
      screen.queryByRole('button', { name: 'Check' }),
    ).not.toBeInTheDocument();
  });

  it('marks rule breaks on load, with no message', () => {
    // Fill every empty cell with blue: rows get too many blue.
    const values = EASY_GAME.givens.map<Cell>((given) =>
      given === null ? 'blue' : null,
    );
    writeSaveFor({ ...EASY_GAME, values });
    renderScreen();

    expect(
      screen.getAllByRole('button', { name: /rule break/ }).length,
    ).toBeGreaterThan(0);
    expect(getCell(EMPTY_IDX)).toHaveAccessibleName(/rule break/);
    expect(getStatus()).toHaveTextContent('');
  });

  it('marks a rule break right after a tap and clears it when fixed', async () => {
    // Every empty cell solved except GREEN_IDX.
    writeSaveFor(createAlmostSolvedGame(GREEN_IDX));
    const user = userEvent.setup();
    renderScreen();
    expect(
      screen.queryAllByRole('button', { name: /rule break/ }),
    ).toHaveLength(0);

    // One tap gives blue where green belongs: its row has too many blue.
    await user.click(getCell(GREEN_IDX));

    expect(getCell(GREEN_IDX)).toHaveAccessibleName(/rule break/);
    expect(getCell(GREEN_IDX)).toHaveClass('takuzu-cell--rule-break');

    // Second tap gives green: the mark goes away.
    await user.click(getCell(GREEN_IDX));

    expect(
      screen.queryAllByRole('button', { name: /rule break/ }),
    ).toHaveLength(0);
  });

  it('does not mark a wrong tile that breaks no rule', async () => {
    const user = userEvent.setup();
    await startEasyGame(user);

    await tapCell(user, QUIET_WRONG_IDX, getTapCount(QUIET_WRONG_TILE));

    expect(
      screen.queryAllByRole('button', { name: /rule break/ }),
    ).toHaveLength(0);
    expect(getStatus()).toHaveTextContent('');
  });
});

describe('TakuzuScreen: win', () => {
  it('solves automatically, locks the board and clears the save', async () => {
    writeSaveFor(createAlmostSolvedGame(EMPTY_IDX));
    const user = userEvent.setup();
    renderScreen();

    await tapCell(user, EMPTY_IDX, getTapCount(CORRECT_TILE));

    expect(getCell(EMPTY_IDX)).toBeDisabled();
    expect(window.localStorage.getItem(SAVE_KEY)).toBeNull();
  });

  it('shows the solved dialog instead of a status message', async () => {
    writeSaveFor(createAlmostSolvedGame(EMPTY_IDX));
    const user = userEvent.setup();
    renderScreen();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await tapCell(user, EMPTY_IDX, getTapCount(CORRECT_TILE));

    expect(
      screen.getByRole('dialog', { name: SOLVED_MESSAGE }),
    ).toBeInTheDocument();
    expect(getStatus()).toHaveTextContent('');
  });

  it('Close hides the solved dialog and keeps the locked board', async () => {
    writeSaveFor(createAlmostSolvedGame(EMPTY_IDX));
    const user = userEvent.setup();
    renderScreen();
    await tapCell(user, EMPTY_IDX, getTapCount(CORRECT_TILE));

    const dialog = screen.getByRole('dialog', { name: SOLVED_MESSAGE });
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(getCell(EMPTY_IDX)).toBeDisabled();
    expect(getCell(EMPTY_IDX)).toHaveAccessibleName(
      new RegExp(TILE_LABELS[CORRECT_TILE]),
    );
  });

  it('New game in the solved dialog goes to the picker', async () => {
    writeSaveFor(createAlmostSolvedGame(EMPTY_IDX));
    const user = userEvent.setup();
    renderScreen();
    await tapCell(user, EMPTY_IDX, getTapCount(CORRECT_TILE));

    const dialog = screen.getByRole('dialog', { name: SOLVED_MESSAGE });
    await user.click(within(dialog).getByRole('button', { name: 'New game' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument();
  });

  it('shows no message for a full board with a rule break', async () => {
    writeSaveFor(createAlmostSolvedGame(GREEN_IDX));
    const user = userEvent.setup();
    renderScreen();

    // One tap gives blue where green belongs: the full board breaks a rule.
    await user.click(getCell(GREEN_IDX));

    expect(getStatus()).toHaveTextContent('');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(getCell(GREEN_IDX)).toBeEnabled();
    expect(getCell(GREEN_IDX)).toHaveAccessibleName(/rule break/);
  });
});

describe('TakuzuScreen: new game', () => {
  it('goes straight to the picker without player input', async () => {
    const user = userEvent.setup();
    await startEasyGame(user);

    await user.click(screen.getByRole('button', { name: 'New game' }));

    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument();
  });

  it('asks before discarding a game with player input', async () => {
    const user = userEvent.setup();
    await startEasyGame(user);
    await user.click(getCell(EMPTY_IDX));

    await user.click(screen.getByRole('button', { name: 'New game' }));
    expect(
      screen.getByRole('dialog', { name: 'Discard this game?' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(getCell(EMPTY_IDX)).toHaveAccessibleName(/, ring$/);

    await user.click(screen.getByRole('button', { name: 'New game' }));
    await user.click(screen.getByRole('button', { name: 'Discard' }));
    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument();
    expect(window.localStorage.getItem(SAVE_KEY)).toBeNull();
  });
});

describe('TakuzuScreen: save', () => {
  it('saves every change and resumes after a reload', async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <MemoryRouter>
        <TakuzuScreen createSeed={() => SEED} />
      </MemoryRouter>,
    );
    await user.click(screen.getByRole('button', { name: 'Start' }));
    await user.click(getCell(EMPTY_IDX));

    expect(readSavedGame()?.values[EMPTY_IDX]).toBe('blue');

    unmount();
    renderScreen();

    expect(
      screen.getByRole('heading', { name: 'Takuzu · 6x6 · Easy' }),
    ).toBeInTheDocument();
    expect(getCell(EMPTY_IDX)).toHaveAccessibleName(/, ring$/);
  });

  it('ignores a broken save and shows the picker', () => {
    window.localStorage.setItem(SAVE_KEY, '{not json');
    renderScreen();

    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument();
  });

  it('keeps working when storage is full', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    const user = userEvent.setup();
    await startEasyGame(user);

    await user.click(getCell(EMPTY_IDX));

    expect(getCell(EMPTY_IDX)).toHaveAccessibleName(/, ring$/);
  });
});

describe('TakuzuScreen: hint', () => {
  function getHintButton(): HTMLElement {
    return screen.getByRole('button', { name: 'Hint' });
  }

  it('shows the Hint button below the board', async () => {
    const user = userEvent.setup();
    await startEasyGame(user);
    const board = screen.getByRole('group', { name: 'Takuzu board' });

    expect(getHintButton()).toBeEnabled();
    expect(
      board.compareDocumentPosition(getHintButton()) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('shows the text, the target with a preview, and the reason cells', async () => {
    const user = userEvent.setup();
    await startEasyGame(user);
    const deduction = START_DEDUCTION;
    if (deduction === null) throw new Error('Expected a deduction hint');

    await user.click(getHintButton());

    expect(getStatus()).toHaveTextContent(deduction.text);
    const target = getCell(deduction.cellIdx);
    expect(target).toHaveClass('takuzu-cell--hint-target');
    expect(target).toHaveAccessibleName(
      new RegExp(`empty, hint: ${TILE_LABELS[deduction.tile]}$`),
    );
    expect(target.querySelector('.takuzu-tile--preview')).toHaveClass(
      `takuzu-tile--${deduction.tile}`,
    );
    for (const reasonIdx of deduction.reasonIdxs) {
      expect(getCell(reasonIdx)).toHaveClass('takuzu-cell--hint-reason');
      expect(getCell(reasonIdx)).toHaveAccessibleName(/hint reason$/);
    }
  });

  it('does not change the board', async () => {
    const user = userEvent.setup();
    await startEasyGame(user);

    await user.click(getHintButton());

    expect(readSavedGame()?.values).toEqual(EASY_GAME.values);
  });

  it('frames a wrong tile, without a preview', async () => {
    const user = userEvent.setup();
    await startEasyGame(user);
    await tapCell(user, QUIET_WRONG_IDX, getTapCount(QUIET_WRONG_TILE));

    await user.click(getHintButton());

    const target = getCell(QUIET_WRONG_IDX);
    expect(getStatus()).toHaveTextContent(
      `This ${TILE_LABELS[QUIET_WRONG_TILE]} is wrong.`,
    );
    expect(target).toHaveClass('takuzu-cell--hint-target');
    expect(target).toHaveAccessibleName(/, hint$/);
    expect(target.querySelector('.takuzu-tile--preview')).toBeNull();
  });

  it('clears the hint when a cell changes', async () => {
    const user = userEvent.setup();
    await startEasyGame(user);
    await user.click(getHintButton());

    await user.click(getCell(EMPTY_IDX));

    expect(getStatus()).toHaveTextContent('');
    expect(
      document.querySelector('.takuzu-cell--hint-target'),
    ).not.toBeInTheDocument();
  });

  it('is disabled when the game is solved', async () => {
    writeSaveFor(createAlmostSolvedGame(EMPTY_IDX));
    const user = userEvent.setup();
    renderScreen();

    await tapCell(user, EMPTY_IDX, getTapCount(CORRECT_TILE));

    expect(getHintButton()).toBeDisabled();
  });
});

describe('test data', () => {
  it('finds the cells the tests need', () => {
    expect(EMPTY_IDX).toBeGreaterThanOrEqual(0);
    expect(GIVEN_IDX).toBeGreaterThanOrEqual(0);
    expect(QUIET_WRONG_IDX).toBeGreaterThanOrEqual(0);
    expect(GREEN_IDX).toBeGreaterThanOrEqual(0);
    expect(START_DEDUCTION).not.toBeNull();
  });
});
