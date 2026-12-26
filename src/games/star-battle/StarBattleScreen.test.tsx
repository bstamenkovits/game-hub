import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Board, Cell } from './logic/board';
import { createGame } from './logic/game';
import {
  GENERATING_MESSAGE,
  GENERATION_FAILED_MESSAGE,
  SOLVED_MESSAGE,
} from './logic/messages';
import { getFixture } from './logic/puzzleFixtures';
import { createSave, createSettings, parseSave } from './logic/save';
import { StarBattleScreen } from './StarBattleScreen';
import type { GenerationCallbacks, StartGeneration } from './startGeneration';
import { SAVE_KEY, SETTINGS_KEY } from './storage';

const SEED = 20261226;
const { puzzle: PUZZLE, solution: SOLUTION } = getFixture(6, 1, 'easy');
const STAR_IDXS = SOLUTION.flatMap((cell, cellIdx) =>
  cell === 'star' ? [cellIdx] : [],
);
const LAST_STAR_IDX = STAR_IDXS.at(-1) ?? -1;

/** The solution without the last star. */
const ALMOST_SOLVED: Board = SOLUTION.map((cell, cellIdx) =>
  cellIdx === LAST_STAR_IDX ? null : cell,
);

/** Cell side in pixels for the drag tests. */
const CELL_SIDE = 50;

function createCells(entries: Readonly<Record<number, Cell>>): Board {
  return SOLUTION.map((_, cellIdx) => entries[cellIdx] ?? null);
}

function saveGame(cells: Board): void {
  window.localStorage.setItem(
    SAVE_KEY,
    JSON.stringify(createSave({ ...createGame(PUZZLE), cells })),
  );
}

function readSavedCells(): Board | undefined {
  return parseSave(JSON.parse(window.localStorage.getItem(SAVE_KEY) ?? 'null'))
    ?.cells;
}

/** Records each generation. The test sends the result. */
function createFakeGeneration() {
  const cancel = vi.fn();
  const calls: GenerationCallbacks[] = [];
  const startGeneration = vi.fn<StartGeneration>((_, callbacks) => {
    calls.push(callbacks);
    return cancel;
  });
  return {
    startGeneration,
    cancel,
    sendPuzzle: () => {
      act(() => {
        calls.at(-1)?.onReady(PUZZLE.regions);
      });
    },
    sendError: () => {
      act(() => {
        calls.at(-1)?.onError();
      });
    },
  };
}

function renderScreen() {
  const generation = createFakeGeneration();
  const view = render(
    <MemoryRouter>
      <StarBattleScreen
        createSeed={() => SEED}
        startGeneration={generation.startGeneration}
      />
    </MemoryRouter>,
  );
  return { ...generation, ...view, user: userEvent.setup() };
}

function getCell(cellIdx: number): HTMLElement {
  const rowNumber = Math.floor(cellIdx / 6) + 1;
  const colNumber = (cellIdx % 6) + 1;
  return screen.getByRole('button', {
    name: new RegExp(`^Row ${String(rowNumber)}, column ${String(colNumber)},`),
  });
}

function getBoard(): HTMLElement {
  return screen.getByRole('group', { name: 'Star Battle board' });
}

function getButton(name: string): HTMLElement {
  return screen.getByRole('button', { name });
}

beforeEach(() => {
  window.localStorage.clear();
});

describe('picker', () => {
  it('starts with 6x6, 1 star, Easy', () => {
    renderScreen();

    for (const name of ['6x6', '1 star', 'Easy']) {
      expect(getButton(name)).toHaveAttribute('aria-pressed', 'true');
    }
    expect(getButton('2 stars')).toBeDisabled();
  });

  it('allows 2 stars for 10x10 and resets it for 8x8', async () => {
    const { user } = renderScreen();
    await user.click(getButton('10x10'));
    await user.click(getButton('2 stars'));
    expect(getButton('2 stars')).toHaveAttribute('aria-pressed', 'true');

    await user.click(getButton('8x8'));
    expect(getButton('1 star')).toHaveAttribute('aria-pressed', 'true');
    expect(getButton('2 stars')).toBeDisabled();
  });

  it('starts with the choices of the last started game', () => {
    window.localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify(createSettings({ size: 12, starCount: 2, level: 'hard' })),
    );
    renderScreen();

    for (const name of ['12x12', '2 stars', 'Hard']) {
      expect(getButton(name)).toHaveAttribute('aria-pressed', 'true');
    }
  });
});

describe('generation', () => {
  it('shows the loading view, then the board', async () => {
    const { user, startGeneration, sendPuzzle } = renderScreen();
    await user.click(getButton('Start'));

    expect(screen.getByRole('status')).toHaveTextContent(GENERATING_MESSAGE);
    expect(startGeneration).toHaveBeenCalledTimes(1);
    expect(startGeneration.mock.calls[0]?.[0]).toEqual({
      request: { size: 6, starCount: 1, level: 'easy' },
      seed: SEED,
    });

    sendPuzzle();
    expect(within(getBoard()).getAllByRole('button')).toHaveLength(36);
    expect(screen.getByRole('heading')).toHaveTextContent(
      '6x6 · 1 star · Easy',
    );
    expect(window.localStorage.getItem(SETTINGS_KEY)).not.toBeNull();
  });

  it('cancels, and ignores a late result', async () => {
    const { user, cancel, sendPuzzle } = renderScreen();
    await user.click(getButton('Start'));
    await user.click(getButton('Cancel'));

    expect(cancel).toHaveBeenCalledTimes(1);
    expect(getButton('Start')).toBeInTheDocument();
    sendPuzzle();
    expect(getButton('Start')).toBeInTheDocument();
    expect(window.localStorage.getItem(SETTINGS_KEY)).toBeNull();
  });

  it('shows an error and goes back to the picker', async () => {
    const { user, sendError } = renderScreen();
    await user.click(getButton('Start'));
    sendError();

    expect(screen.getByRole('alert')).toHaveTextContent(
      GENERATION_FAILED_MESSAGE,
    );
    await user.click(getButton('Back'));
    expect(getButton('Start')).toBeInTheDocument();
  });

  it('stops the generation when the screen closes', async () => {
    const { user, cancel, unmount } = renderScreen();
    await user.click(getButton('Start'));
    unmount();

    expect(cancel).toHaveBeenCalledTimes(1);
  });
});

describe('tap', () => {
  it('cycles empty, mark, star, empty and saves each change', async () => {
    saveGame(createCells({}));
    const { user } = renderScreen();

    expect(getCell(0)).toHaveAccessibleName('Row 1, column 1, region 3, empty');
    await user.click(getCell(0));
    expect(getCell(0)).toHaveAccessibleName('Row 1, column 1, region 3, mark');
    expect(readSavedCells()?.[0]).toBe('mark');
    await user.click(getCell(0));
    expect(getCell(0)).toHaveAccessibleName('Row 1, column 1, region 3, star');
    await user.click(getCell(0));
    expect(getCell(0)).toHaveAccessibleName('Row 1, column 1, region 3, empty');
  });

  it('works with the keyboard', async () => {
    saveGame(createCells({}));
    const { user } = renderScreen();
    getCell(0).focus();
    await user.keyboard('{Enter}');

    expect(getCell(0)).toHaveAccessibleName(/mark$/);
  });
});

describe('drag', () => {
  interface PointerInit {
    readonly pointerId?: number;
    readonly isPrimary?: boolean;
    readonly buttons?: number;
  }

  /** Coordinates of the cell center. */
  function getCenter(cellIdx: number) {
    return {
      clientX: (cellIdx % 6) * CELL_SIDE + CELL_SIDE / 2,
      clientY: Math.floor(cellIdx / 6) * CELL_SIDE + CELL_SIDE / 2,
    };
  }

  function createPointer(point: object, init: PointerInit = {}) {
    return { pointerId: 1, isPrimary: true, buttons: 1, ...point, ...init };
  }

  function pressCell(cellIdx: number, init?: PointerInit): void {
    fireEvent.pointerDown(
      getCell(cellIdx),
      createPointer(getCenter(cellIdx), init),
    );
  }

  function moveTo(cellIdx: number, init?: PointerInit): void {
    fireEvent.pointerMove(getBoard(), createPointer(getCenter(cellIdx), init));
  }

  function moveOutside(): void {
    fireEvent.pointerMove(
      getBoard(),
      createPointer({ clientX: -20, clientY: 25 }),
    );
  }

  function release(init?: PointerInit): void {
    fireEvent.pointerUp(getBoard(), createPointer({}, { buttons: 0, ...init }));
  }

  function renderWithCells(cells: Board) {
    saveGame(cells);
    const view = renderScreen();
    // jsdom has no layout.
    vi.spyOn(getBoard(), 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, 6 * CELL_SIDE, 6 * CELL_SIDE),
    );
    return view;
  }

  it('marks empty cells, also the skipped ones, and keeps stars and marks', () => {
    renderWithCells(createCells({ 2: 'star', 3: 'mark' }));
    pressCell(0);
    moveTo(5);
    release();

    expect(readSavedCells()).toEqual(
      createCells({
        0: 'mark',
        1: 'mark',
        2: 'star',
        3: 'mark',
        4: 'mark',
        5: 'mark',
      }),
    );
  });

  it('erases marks when it starts on a mark', () => {
    renderWithCells(createCells({ 0: 'mark', 1: 'star', 2: 'mark' }));
    pressCell(0);
    moveTo(1);
    moveTo(3);
    release();

    expect(readSavedCells()).toEqual(createCells({ 1: 'star' }));
  });

  it('changes nothing when it starts on a star', () => {
    const cells = createCells({ 0: 'star', 2: 'mark' });
    renderWithCells(cells);
    pressCell(0);
    moveTo(3);
    release();
    fireEvent.click(getCell(0), { detail: 1 });

    expect(readSavedCells()).toEqual(cells);
  });

  it('changes nothing while the pointer stays in the start cell', () => {
    renderWithCells(createCells({}));
    pressCell(0);
    moveTo(0);

    expect(readSavedCells()).toEqual(createCells({}));
  });

  it('ignores the click after a drag, but not the next tap', () => {
    renderWithCells(createCells({}));
    pressCell(0);
    moveTo(1);
    moveTo(0);
    release();
    fireEvent.click(getCell(0), { detail: 1 });
    expect(readSavedCells()?.[0]).toBe('mark');

    pressCell(0);
    release();
    fireEvent.click(getCell(0), { detail: 1 });
    expect(readSavedCells()?.[0]).toBe('star');
  });

  it('does not ignore a keyboard click after a drag', () => {
    renderWithCells(createCells({}));
    pressCell(0);
    moveTo(1);
    release();
    fireEvent.click(getCell(5), { detail: 0 });

    expect(readSavedCells()?.[5]).toBe('mark');
  });

  it('does not fill the cells between the exit and the entry', () => {
    renderWithCells(createCells({}));
    pressCell(0);
    moveTo(1);
    moveOutside();
    moveTo(24);
    release();

    expect(readSavedCells()).toEqual(
      createCells({ 0: 'mark', 1: 'mark', 24: 'mark' }),
    );
  });

  it('stops on pointercancel', () => {
    renderWithCells(createCells({}));
    pressCell(0);
    fireEvent.pointerCancel(getBoard(), createPointer({}));
    moveTo(3);

    expect(readSavedCells()).toEqual(createCells({}));
  });

  it('stops when the mouse button went up outside the board', () => {
    renderWithCells(createCells({}));
    pressCell(0);
    moveTo(1);
    moveTo(2, { buttons: 0 });
    moveTo(3);

    expect(readSavedCells()).toEqual(createCells({ 0: 'mark', 1: 'mark' }));
  });

  it('ignores a second pointer', () => {
    renderWithCells(createCells({}));
    pressCell(0);
    pressCell(30, { pointerId: 2, isPrimary: false });
    moveTo(32, { pointerId: 2, isPrimary: false });
    release({ pointerId: 2, isPrimary: false });
    moveTo(1);

    expect(readSavedCells()).toEqual(createCells({ 0: 'mark', 1: 'mark' }));
  });
});

describe('rule check', () => {
  it('marks only the stars that break a rule', () => {
    saveGame(createCells({ 0: 'star', 5: 'star', 20: 'star', 3: 'mark' }));
    renderScreen();

    expect(getCell(0)).toHaveAccessibleName(/rule break/);
    expect(getCell(5)).toHaveAccessibleName(/rule break/);
    expect(getCell(20)).not.toHaveAccessibleName(/rule break/);
    expect(getCell(3)).not.toHaveAccessibleName(/rule break/);
  });
});

describe('solved', () => {
  it('opens the dialog on the last star, deletes the save and locks the board', async () => {
    saveGame(ALMOST_SOLVED);
    const { user } = renderScreen();
    await user.click(getCell(LAST_STAR_IDX));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await user.click(getCell(LAST_STAR_IDX));

    expect(
      screen.getByRole('dialog', { name: SOLVED_MESSAGE }),
    ).toBeInTheDocument();
    expect(window.localStorage.getItem(SAVE_KEY)).toBeNull();
    await user.click(getButton('Close'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(getCell(0)).toBeDisabled();
    expect(getButton('Hint')).toBeDisabled();
  });

  it('goes to the picker from the dialog', async () => {
    saveGame(ALMOST_SOLVED);
    const { user } = renderScreen();
    await user.dblClick(getCell(LAST_STAR_IDX));
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'New game',
      }),
    );

    expect(getButton('Start')).toBeInTheDocument();
  });
});

describe('new game', () => {
  it('goes to the picker at once for an empty board', async () => {
    saveGame(createCells({}));
    const { user } = renderScreen();
    await user.click(getButton('New game'));

    expect(getButton('Start')).toBeInTheDocument();
  });

  it('asks first when the board has only a mark', async () => {
    saveGame(createCells({ 0: 'mark' }));
    const { user } = renderScreen();
    await user.click(getButton('New game'));
    const dialog = screen.getByRole('dialog', { name: 'Discard this game?' });
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(getCell(0)).toHaveAccessibleName(/mark$/);

    await user.click(getButton('New game'));
    await user.click(getButton('Discard'));
    expect(getButton('Start')).toBeInTheDocument();
    expect(window.localStorage.getItem(SAVE_KEY)).toBeNull();
  });
});

describe('save', () => {
  it('shows the picker for an invalid save', () => {
    window.localStorage.setItem(SAVE_KEY, '{broken');
    renderScreen();

    expect(getButton('Start')).toBeInTheDocument();
  });

  it('continues the game after a reload', async () => {
    saveGame(createCells({}));
    const { user, unmount } = renderScreen();
    await user.click(getCell(7));
    unmount();
    renderScreen();

    expect(getCell(7)).toHaveAccessibleName(/mark$/);
  });
});

describe('hint', () => {
  it('shows a wrong star, without a preview', async () => {
    saveGame(createCells({ 0: 'star' }));
    const { user } = renderScreen();
    await user.click(getButton('Hint'));

    expect(screen.getByRole('status')).toHaveTextContent('This star is wrong.');
    expect(getCell(0)).toHaveAccessibleName(
      'Row 1, column 1, region 3, star, hint',
    );
  });

  it('shows the target and reason cells, and clears them on a tap', async () => {
    saveGame(createCells({}));
    const { user } = renderScreen();
    await user.click(getButton('Hint'));

    expect(screen.getByRole('status')).not.toBeEmptyDOMElement();
    const targets = screen.getAllByRole('button', {
      name: /hint: (star|mark)/,
    });
    expect(targets.length).toBeGreaterThan(0);
    expect(readSavedCells()).toEqual(createCells({}));

    await user.click(getCell(0));
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(screen.queryByRole('button', { name: /hint/ })).toBeNull();
  });
});
