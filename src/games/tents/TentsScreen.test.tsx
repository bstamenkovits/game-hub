import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createEmptyGrid,
  getAdjacentIdxs,
  getTouchingIdxs,
  type Cell,
  type Grid,
} from './logic/board';
import { createGame, type GameState } from './logic/game';
import { generatePuzzle } from './logic/generate';
import { getHint } from './logic/hint';
import { TECHNIQUE_ORDER, solveByLogic } from './logic/logicSolver';
import { SOLVED_MESSAGE } from './logic/messages';
import { createSave, createSettings, parseSave } from './logic/save';
import { SAVE_KEY, SETTINGS_KEY } from './storage';
import { TentsScreen } from './TentsScreen';

const SEED = 20241226;

/** The game that Start creates for 6x6 Easy with SEED. The logic is pure, so the screen creates the same one. */
const EASY_GAME = createGame(6, 'easy', SEED);
const { puzzle: PUZZLE } = EASY_GAME;
const { tents: SOLVED_TENTS } = generatePuzzle(6, 'easy', SEED);
const SOLUTION: Grid = solveByLogic(PUZZLE, TECHNIQUE_ORDER) ?? [];

const TREE_IDX = PUZZLE.treeIdxs[0] ?? -1;
const TENT_IDX = SOLVED_TENTS.indexOf('tent');
const GRASS_IDX = SOLUTION.indexOf('grass');
/** A cell without an adjacent tree. */
const NO_TREE_IDX = SOLUTION.findIndex(
  (value, cellIdx) =>
    value === 'grass' &&
    !getAdjacentIdxs(cellIdx, 6).some((idx) => PUZZLE.treeIdxs.includes(idx)),
);
/** A cell that touches the tent at TENT_IDX and has no tree. */
const TOUCHING_IDX =
  getTouchingIdxs(TENT_IDX, 6).find(
    (cellIdx) => !PUZZLE.treeIdxs.includes(cellIdx),
  ) ?? -1;
const ZERO_CLUE_IDX = PUZZLE.lineCounts.indexOf(0);

function getCellName(cellIdx: number, size = 6): RegExp {
  const row = Math.floor(cellIdx / size) + 1;
  const column = (cellIdx % size) + 1;
  return new RegExp(`^Row ${String(row)}, column ${String(column)},`);
}

function getCell(cellIdx: number): HTMLElement {
  return screen.getByRole('button', { name: getCellName(cellIdx) });
}

/** The clue of a line: rows 0 to 5, then columns 6 to 11. */
function getClue(lineIdx: number): HTMLElement {
  const name =
    lineIdx < 6
      ? `Row ${String(lineIdx + 1)}`
      : `Column ${String(lineIdx - 5)}`;
  return screen.getByRole('img', { name: new RegExp(`^${name}: `) });
}

function getStatus(): HTMLElement {
  return screen.getByRole('status');
}

function setCell(values: Grid, cellIdx: number, cell: Cell): Grid {
  return values.map((value, valueIdx) => (valueIdx === cellIdx ? cell : value));
}

function renderScreen() {
  return render(
    <MemoryRouter>
      <TentsScreen createSeed={() => SEED} />
    </MemoryRouter>,
  );
}

function writeSaveFor(values: Grid): void {
  window.localStorage.setItem(
    SAVE_KEY,
    JSON.stringify(createSave({ ...EASY_GAME, values })),
  );
}

function readSavedGame(): GameState | null {
  const text = window.localStorage.getItem(SAVE_KEY);
  return text === null ? null : parseSave(JSON.parse(text));
}

/** All tents of the solution, but with grass on TENT_IDX. One tap there solves the game. */
function writeAlmostSolvedSave(): void {
  writeSaveFor(setCell(SOLVED_TENTS, TENT_IDX, 'grass'));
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
});

describe('TentsScreen: picker', () => {
  it('shows title, sizes, levels, Start and Back to games, with 6x6 Easy selected', () => {
    renderScreen();

    expect(
      screen.getByRole('heading', { name: 'Tents and Trees' }),
    ).toBeInTheDocument();
    for (const label of ['6x6', '8x8', '10x10', '12x12']) {
      expect(screen.getByRole('button', { name: label })).toBeInTheDocument();
    }
    for (const label of ['Easy', 'Medium', 'Hard']) {
      expect(screen.getByRole('button', { name: label })).toBeInTheDocument();
    }
    for (const label of ['6x6', 'Easy']) {
      expect(screen.getByRole('button', { name: label })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    }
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
      screen.getByRole('heading', { name: 'Tents · 8x8 · Medium' }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^Row / })).toHaveLength(64);
    expect(screen.getAllByRole('img')).toHaveLength(16);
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

    for (const label of ['12x12', 'Hard']) {
      expect(screen.getByRole('button', { name: label })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    }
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

describe('TentsScreen: board', () => {
  it('shows the trees and the clues of the generated puzzle', async () => {
    const user = userEvent.setup();
    await startEasyGame(user);

    expect(screen.getAllByRole('button', { name: /, tree/ })).toHaveLength(
      PUZZLE.treeIdxs.length,
    );
    PUZZLE.lineCounts.forEach((count, lineIdx) => {
      expect(getClue(lineIdx)).toHaveTextContent(String(count));
    });
  });

  it('cycles a cell empty → grass → tent → empty', async () => {
    const user = userEvent.setup();
    await startEasyGame(user);

    expect(getCell(TENT_IDX)).toHaveAccessibleName(/, empty$/);
    await user.click(getCell(TENT_IDX));
    expect(getCell(TENT_IDX)).toHaveAccessibleName(/, grass$/);
    expect(getCell(TENT_IDX)).toHaveClass('tents-cell--grass');
    await user.click(getCell(TENT_IDX));
    expect(getCell(TENT_IDX)).toHaveAccessibleName(/, tent$/);
    expect(getCell(TENT_IDX).querySelector('svg')).toBeInTheDocument();
    await user.click(getCell(TENT_IDX));
    expect(getCell(TENT_IDX)).toHaveAccessibleName(/, empty$/);
    expect(getCell(TENT_IDX)).not.toHaveClass('tents-cell--grass');
  });

  it('does not change a tree', async () => {
    const user = userEvent.setup();
    await startEasyGame(user);

    await user.click(getCell(TREE_IDX));

    expect(getCell(TREE_IDX)).toHaveAccessibleName(/, tree$/);
    expect(readSavedGame()?.values).toEqual(createEmptyGrid(6));
  });
});

describe('TentsScreen: live rule check', () => {
  it('has no Check button', async () => {
    const user = userEvent.setup();
    await startEasyGame(user);

    expect(
      screen.queryByRole('button', { name: 'Check' }),
    ).not.toBeInTheDocument();
  });

  it('marks tents that touch and clears the marks when fixed', async () => {
    writeSaveFor(
      setCell(
        setCell(createEmptyGrid(6), TENT_IDX, 'tent'),
        TOUCHING_IDX,
        'grass',
      ),
    );
    const user = userEvent.setup();
    renderScreen();
    expect(
      screen.queryAllByRole('button', { name: /rule break/ }),
    ).toHaveLength(0);

    await user.click(getCell(TOUCHING_IDX));

    for (const cellIdx of [TENT_IDX, TOUCHING_IDX]) {
      expect(getCell(cellIdx)).toHaveAccessibleName(/, tent, rule break$/);
      expect(getCell(cellIdx)).toHaveClass('tents-cell--rule-break');
    }

    await user.click(getCell(TOUCHING_IDX));

    expect(
      screen.queryAllByRole('button', { name: /rule break/ }),
    ).toHaveLength(0);
  });

  it('marks a tent without a tree', () => {
    writeSaveFor(setCell(createEmptyGrid(6), NO_TREE_IDX, 'tent'));
    renderScreen();

    expect(getCell(NO_TREE_IDX)).toHaveAccessibleName(/, tent, rule break$/);
  });

  it('marks a tree and the clues when there is too much grass', () => {
    writeSaveFor(
      createEmptyGrid(6).map((_, cellIdx) =>
        PUZZLE.treeIdxs.includes(cellIdx) ? null : 'grass',
      ),
    );
    renderScreen();

    expect(getCell(TREE_IDX)).toHaveAccessibleName(/, tree, rule break$/);
    PUZZLE.lineCounts.forEach((count, lineIdx) => {
      expect(getClue(lineIdx)).toHaveClass(
        count === 0 ? 'tents-clue--complete' : 'tents-clue--error',
      );
    });
  });

  it('dims a clue with the correct number of tents, also 0', () => {
    writeSaveFor(SOLVED_TENTS.map((value, idx) => (idx < 6 ? value : null)));
    renderScreen();

    expect(getClue(0)).toHaveAccessibleName(/, complete$/);
    expect(getClue(0)).toHaveClass('tents-clue--complete');
    expect(getClue(ZERO_CLUE_IDX)).toHaveAccessibleName(/, complete$/);
  });

  it('marks only the clue, not the tents, when a line has too many tents', () => {
    // The tents of the solution break no tent rule. One clue less in row and column.
    const rowIdx = Math.floor(TENT_IDX / 6);
    const lineCounts = PUZZLE.lineCounts.map((count, lineIdx) => {
      if (lineIdx === rowIdx) return count - 1;
      return lineIdx === (rowIdx + 1) % 6 ? count + 1 : count;
    });
    window.localStorage.setItem(
      SAVE_KEY,
      JSON.stringify(
        createSave({
          ...EASY_GAME,
          puzzle: { ...PUZZLE, lineCounts },
          values: SOLVED_TENTS,
        }),
      ),
    );
    renderScreen();

    expect(getClue(rowIdx)).toHaveAccessibleName(/, error$/);
    expect(
      screen.queryAllByRole('button', { name: /rule break/ }),
    ).toHaveLength(0);
  });
});

describe('TentsScreen: win', () => {
  it('solves without grass, locks the board, clears the save and opens the dialog', async () => {
    writeAlmostSolvedSave();
    const user = userEvent.setup();
    renderScreen();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(getCell(TENT_IDX));

    expect(getCell(TENT_IDX)).toBeDisabled();
    expect(window.localStorage.getItem(SAVE_KEY)).toBeNull();
    expect(
      screen.getByRole('dialog', { name: SOLVED_MESSAGE }),
    ).toBeInTheDocument();
  });

  it('Close hides the solved dialog and keeps the locked board', async () => {
    writeAlmostSolvedSave();
    const user = userEvent.setup();
    renderScreen();
    await user.click(getCell(TENT_IDX));

    const dialog = screen.getByRole('dialog', { name: SOLVED_MESSAGE });
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(getCell(TENT_IDX)).toBeDisabled();
    expect(getCell(TENT_IDX)).toHaveAccessibleName(/, tent$/);
  });

  it('New game in the solved dialog goes to the picker', async () => {
    writeAlmostSolvedSave();
    const user = userEvent.setup();
    renderScreen();
    await user.click(getCell(TENT_IDX));

    const dialog = screen.getByRole('dialog', { name: SOLVED_MESSAGE });
    await user.click(within(dialog).getByRole('button', { name: 'New game' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument();
  });
});

describe('TentsScreen: new game', () => {
  it('goes straight to the picker without player input', async () => {
    const user = userEvent.setup();
    await startEasyGame(user);

    await user.click(screen.getByRole('button', { name: 'New game' }));

    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument();
  });

  it('asks before discarding a game with one grass mark', async () => {
    const user = userEvent.setup();
    await startEasyGame(user);
    await user.click(getCell(TENT_IDX));

    await user.click(screen.getByRole('button', { name: 'New game' }));
    expect(
      screen.getByRole('dialog', { name: 'Discard this game?' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(getCell(TENT_IDX)).toHaveAccessibleName(/, grass$/);

    await user.click(screen.getByRole('button', { name: 'New game' }));
    await user.click(screen.getByRole('button', { name: 'Discard' }));
    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument();
    expect(window.localStorage.getItem(SAVE_KEY)).toBeNull();
  });
});

describe('TentsScreen: save', () => {
  it('saves every change and resumes after a reload', async () => {
    const user = userEvent.setup();
    const { unmount } = renderScreen();
    await user.click(screen.getByRole('button', { name: 'Start' }));
    await user.click(getCell(TENT_IDX));

    expect(readSavedGame()?.values[TENT_IDX]).toBe('grass');

    unmount();
    renderScreen();

    expect(
      screen.getByRole('heading', { name: 'Tents · 6x6 · Easy' }),
    ).toBeInTheDocument();
    expect(getCell(TENT_IDX)).toHaveAccessibleName(/, grass$/);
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

    await user.click(getCell(TENT_IDX));

    expect(getCell(TENT_IDX)).toHaveAccessibleName(/, grass$/);
  });
});

describe('TentsScreen: hint', () => {
  function getHintButton(): HTMLElement {
    return screen.getByRole('button', { name: 'Hint' });
  }

  it('marks all cells of the step with a preview and does not change the board', async () => {
    const hint = getHint(PUZZLE, createEmptyGrid(6), SOLUTION);
    if (hint?.kind !== 'step') throw new Error('Expected a step hint');
    const user = userEvent.setup();
    await startEasyGame(user);

    await user.click(getHintButton());

    expect(getStatus()).toHaveTextContent(hint.text);
    expect(hint.step.marks.length).toBeGreaterThan(1);
    for (const { cellIdx, mark } of hint.step.marks) {
      expect(getCell(cellIdx)).toHaveClass('tents-cell--hint-target');
      expect(getCell(cellIdx)).toHaveAccessibleName(
        new RegExp(`, empty, hint: ${mark}$`),
      );
    }
    expect(readSavedGame()?.values).toEqual(createEmptyGrid(6));
  });

  it('marks the reason cells, the reason clue and a tent preview', async () => {
    // All grass is marked, so each step places tents.
    const values = SOLUTION.map((value) => (value === 'grass' ? value : null));
    const hint = getHint(PUZZLE, values, SOLUTION);
    if (hint?.kind !== 'step') throw new Error('Expected a step hint');
    writeSaveFor(values);
    const user = userEvent.setup();
    renderScreen();

    await user.click(getHintButton());

    const targetIdx = hint.step.marks[0]?.cellIdx ?? -1;
    expect(getCell(targetIdx)).toHaveClass('tents-cell--tent-preview');
    expect(getCell(targetIdx)).toHaveAccessibleName(/, empty, hint: tent$/);
    expect(getClue(hint.step.lineIdx ?? -1)).toHaveAccessibleName(
      /, hint reason$/,
    );
  });

  it('marks the tent that explains the grass around it', async () => {
    const values = setCell(
      SOLUTION.map((value, cellIdx) =>
        value === 'grass' &&
        !getAdjacentIdxs(cellIdx, 6).some((idx) =>
          PUZZLE.treeIdxs.includes(idx),
        )
          ? value
          : null,
      ),
      TENT_IDX,
      'tent',
    );
    writeSaveFor(values);
    const user = userEvent.setup();
    renderScreen();

    await user.click(getHintButton());

    expect(getCell(TENT_IDX)).toHaveAccessibleName(/, tent, hint reason$/);
    expect(getCell(TENT_IDX)).toHaveClass('tents-cell--hint-reason');
  });

  it('frames a wrong mark, without a preview', async () => {
    writeSaveFor(setCell(createEmptyGrid(6), TENT_IDX, 'grass'));
    const user = userEvent.setup();
    renderScreen();

    await user.click(getHintButton());

    expect(getStatus()).toHaveTextContent('This grass mark is wrong.');
    expect(getCell(TENT_IDX)).toHaveAccessibleName(/, grass, hint$/);
    expect(getCell(TENT_IDX)).toHaveClass('tents-cell--hint-target');
  });

  it('clears the hint when a cell changes', async () => {
    const user = userEvent.setup();
    await startEasyGame(user);
    await user.click(getHintButton());

    await user.click(getCell(GRASS_IDX));

    expect(getStatus()).toHaveTextContent('');
    expect(screen.queryAllByRole('button', { name: /hint/ })).toHaveLength(0);
  });

  it('is disabled when the game is solved', async () => {
    writeAlmostSolvedSave();
    const user = userEvent.setup();
    renderScreen();

    await user.click(getCell(TENT_IDX));

    expect(getHintButton()).toBeDisabled();
  });
});

describe('TentsScreen: drag', () => {
  /** jsdom has no layout. Each cell of the 6x6 board gets 10 x 10 px. */
  const CELL_PX = 10;

  function getCellsElement(): HTMLElement {
    const element = getCell(0).parentElement;
    if (element === null) throw new Error('Expected the cells container');
    return element;
  }

  function getPointer(cellIdx: number) {
    return {
      clientX: ((cellIdx % 6) + 0.5) * CELL_PX,
      clientY: (Math.floor(cellIdx / 6) + 0.5) * CELL_PX,
      isPrimary: true,
      buttons: 1,
    };
  }

  function getGrassIdxs(): readonly number[] {
    return (readSavedGame()?.values ?? []).flatMap((value, cellIdx) =>
      value === 'grass' ? [cellIdx] : [],
    );
  }

  /** The cells of the first row without a tree. */
  const FREE_ROW_IDXS = [0, 1, 2, 3, 4, 5].filter(
    (cellIdx) => !PUZZLE.treeIdxs.includes(cellIdx),
  );
  const [START_IDX = -1] = FREE_ROW_IDXS;

  beforeEach(() => {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, 6 * CELL_PX, 6 * CELL_PX),
    );
    writeSaveFor(createEmptyGrid(6));
    renderScreen();
  });

  it('marks the crossed cells as grass and leaves the trees', () => {
    // Touch capture: the move events have the start cell as target.
    fireEvent.pointerDown(getCell(START_IDX), getPointer(START_IDX));
    fireEvent.pointerMove(getCell(START_IDX), getPointer(5));

    expect(getGrassIdxs()).toEqual(FREE_ROW_IDXS);
  });

  it('a tap still cycles the cell', () => {
    fireEvent.pointerDown(getCell(START_IDX), getPointer(START_IDX));
    fireEvent.pointerUp(getCell(START_IDX), getPointer(START_IDX));
    fireEvent.click(getCell(START_IDX));

    expect(getGrassIdxs()).toEqual([START_IDX]);
  });

  it('ignores a move without a pressed button and a second finger', () => {
    fireEvent.pointerDown(getCell(START_IDX), getPointer(START_IDX));
    fireEvent.pointerMove(getCell(START_IDX), { ...getPointer(5), buttons: 0 });
    fireEvent.pointerMove(getCell(START_IDX), {
      ...getPointer(5),
      isPrimary: false,
    });

    expect(getGrassIdxs()).toEqual([]);
  });

  it('a press between the cells does not continue the last tap', () => {
    fireEvent.pointerDown(getCell(START_IDX), getPointer(START_IDX));
    fireEvent.click(getCell(START_IDX));
    // The container is the target, as for a press on the line between two cells.
    fireEvent.pointerDown(getCellsElement(), getPointer(TREE_IDX));
    fireEvent.pointerMove(getCellsElement(), getPointer(35));

    expect(getGrassIdxs()).toEqual([START_IDX]);
  });
});

describe('test data', () => {
  it('finds the cells the tests need', () => {
    expect(TREE_IDX).toBeGreaterThanOrEqual(0);
    expect(TENT_IDX).toBeGreaterThanOrEqual(0);
    expect(GRASS_IDX).toBeGreaterThanOrEqual(0);
    expect(NO_TREE_IDX).toBeGreaterThanOrEqual(0);
    expect(TOUCHING_IDX).toBeGreaterThanOrEqual(0);
    expect(ZERO_CLUE_IDX).toBeGreaterThanOrEqual(0);
  });
});
