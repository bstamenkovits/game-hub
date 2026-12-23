import type { Cell, Digit, Grid } from './board';
import {
  findWrongCells,
  isBoardCorrect,
  isBoardFull,
  mergeBoard,
} from './checks';
import { generatePuzzle, type Level } from './generate';
import { FUN_MESSAGES, NOT_CORRECT_MESSAGE, SOLVED_MESSAGE } from './messages';
import { getRandomInt } from './rng';

const CELL_COUNT = 81;

export type Mode = 'edit' | 'draft';

/** `id` changes on every check, so a repeated message restarts its hide timer. */
export interface Message {
  readonly text: string;
  readonly id: number;
}

export interface GameState {
  readonly level: Level;
  readonly givens: Grid;
  readonly solution: Grid;
  /** User values. 0 on every given cell. */
  readonly values: Grid;
  /** Draft digits per cell, ascending. */
  readonly drafts: readonly (readonly Digit[])[];
  readonly mode: Mode;
  readonly selected: number | null;
  /** Indices of cells marked wrong by the last check, ascending. */
  readonly checkMarks: readonly number[];
  readonly solved: boolean;
  readonly message: Message | null;
  readonly confirmOpen: boolean;
  readonly rng: number;
}

export type SudokuState =
  | { readonly screen: 'picker' }
  | { readonly screen: 'game'; readonly game: GameState };

export type SudokuAction =
  | { readonly type: 'pickLevel'; readonly level: Level; readonly seed: number }
  | { readonly type: 'select'; readonly cellIdx: number }
  | { readonly type: 'digit'; readonly digit: Digit }
  | { readonly type: 'erase' }
  | { readonly type: 'toggleMode' }
  | { readonly type: 'check' }
  | { readonly type: 'hideMessage' }
  | { readonly type: 'requestNewGame' }
  | { readonly type: 'confirmNewGame' }
  | { readonly type: 'cancelNewGame' };

export const PICKER_STATE: SudokuState = { screen: 'picker' };

/** Creates a new game: Edit mode, no cell selected. */
export function createGame(level: Level, seed: number): GameState {
  const puzzle = generatePuzzle(level, seed);
  return {
    level,
    givens: puzzle.givens,
    solution: puzzle.solution,
    values: new Array<Cell>(CELL_COUNT).fill(0),
    drafts: new Array<readonly Digit[]>(CELL_COUNT).fill([]),
    mode: 'edit',
    selected: null,
    checkMarks: [],
    solved: false,
    message: null,
    confirmOpen: false,
    rng: puzzle.rngState,
  };
}

/** True when the board has any user value or draft. */
export function hasUserInput(game: GameState): boolean {
  return (
    game.values.some((value) => value !== 0) ||
    game.drafts.some((cellDrafts) => cellDrafts.length > 0)
  );
}

function replaceElement<T>(items: readonly T[], itemIdx: number, item: T): T[] {
  return items.map((current, currentIdx) =>
    currentIdx === itemIdx ? item : current,
  );
}

function removeCheckMark(
  checkMarks: readonly number[],
  cellIdx: number,
): readonly number[] {
  return checkMarks.includes(cellIdx)
    ? checkMarks.filter((markIdx) => markIdx !== cellIdx)
    : checkMarks;
}

function toggleDraft(
  cellDrafts: readonly Digit[],
  digit: Digit,
): readonly Digit[] {
  return cellDrafts.includes(digit)
    ? cellDrafts.filter((draft) => draft !== digit)
    : [...cellDrafts, digit].sort((left, right) => left - right);
}

function createNextMessage(game: GameState, text: string): Message {
  return { text, id: (game.message?.id ?? 0) + 1 };
}

/**
 * Returns the selected cell when the user can change it:
 * a cell is selected, the board is not solved, and the cell is not a given.
 */
function getEditableCellIdx(game: GameState): number | null {
  if (game.solved || game.selected === null) {
    return null;
  }
  return game.givens[game.selected] === 0 ? game.selected : null;
}

function selectCell(game: GameState, cellIdx: number): GameState {
  if (!Number.isInteger(cellIdx) || cellIdx < 0 || cellIdx >= CELL_COUNT) {
    return game;
  }
  return game.selected === cellIdx ? game : { ...game, selected: cellIdx };
}

function enterDigit(game: GameState, digit: Digit): GameState {
  const cellIdx = getEditableCellIdx(game);
  if (cellIdx === null) {
    return game;
  }
  const value = game.values[cellIdx] ?? 0;

  if (game.mode === 'draft') {
    if (value !== 0) {
      return game;
    }
    const cellDrafts = game.drafts[cellIdx] ?? [];
    return {
      ...game,
      drafts: replaceElement(
        game.drafts,
        cellIdx,
        toggleDraft(cellDrafts, digit),
      ),
    };
  }

  const nextValue: Cell = value === digit ? 0 : digit;
  return {
    ...game,
    values: replaceElement(game.values, cellIdx, nextValue),
    checkMarks: removeCheckMark(game.checkMarks, cellIdx),
  };
}

function eraseCell(game: GameState): GameState {
  const cellIdx = getEditableCellIdx(game);
  if (cellIdx === null) {
    return game;
  }
  if ((game.values[cellIdx] ?? 0) !== 0) {
    return {
      ...game,
      values: replaceElement<Cell>(game.values, cellIdx, 0),
      checkMarks: removeCheckMark(game.checkMarks, cellIdx),
    };
  }
  if ((game.drafts[cellIdx] ?? []).length > 0) {
    return { ...game, drafts: replaceElement(game.drafts, cellIdx, []) };
  }
  return game;
}

function checkBoard(game: GameState): GameState {
  if (game.solved) {
    return game;
  }
  const board = mergeBoard(game.givens, game.values);
  const wrongIdxs = [...findWrongCells(board, game.solution)].sort(
    (left, right) => left - right,
  );

  if (isBoardFull(board)) {
    if (isBoardCorrect(board, game.solution)) {
      return {
        ...game,
        solved: true,
        checkMarks: [],
        message: createNextMessage(game, SOLVED_MESSAGE),
      };
    }
    return {
      ...game,
      checkMarks: wrongIdxs,
      message: createNextMessage(game, NOT_CORRECT_MESSAGE),
    };
  }

  if (wrongIdxs.length > 0) {
    return { ...game, checkMarks: wrongIdxs, message: null };
  }

  const messagePick = getRandomInt(game.rng, FUN_MESSAGES.length);
  return {
    ...game,
    checkMarks: [],
    message: createNextMessage(game, FUN_MESSAGES[messagePick.value] ?? ''),
    rng: messagePick.state,
  };
}

function reduceGame(
  state: SudokuState & { screen: 'game' },
  action: SudokuAction,
): SudokuState {
  const { game } = state;
  let nextGame: GameState;

  switch (action.type) {
    case 'pickLevel':
      return state;
    case 'select':
      nextGame = selectCell(game, action.cellIdx);
      break;
    case 'digit':
      nextGame = enterDigit(game, action.digit);
      break;
    case 'erase':
      nextGame = eraseCell(game);
      break;
    case 'toggleMode':
      nextGame = { ...game, mode: game.mode === 'edit' ? 'draft' : 'edit' };
      break;
    case 'check':
      nextGame = checkBoard(game);
      break;
    case 'hideMessage':
      nextGame = game.message === null ? game : { ...game, message: null };
      break;
    case 'requestNewGame':
      if (game.solved || !hasUserInput(game)) {
        return PICKER_STATE;
      }
      nextGame = game.confirmOpen ? game : { ...game, confirmOpen: true };
      break;
    case 'confirmNewGame':
      return game.confirmOpen ? PICKER_STATE : state;
    case 'cancelNewGame':
      nextGame = game.confirmOpen ? { ...game, confirmOpen: false } : game;
      break;
  }

  return nextGame === game ? state : { screen: 'game', game: nextGame };
}

/** Pure reducer for the Sudoku screen. Returns the same state object when nothing changes. */
export function reduceSudoku(
  state: SudokuState,
  action: SudokuAction,
): SudokuState {
  if (state.screen === 'picker') {
    return action.type === 'pickLevel'
      ? { screen: 'game', game: createGame(action.level, action.seed) }
      : state;
  }
  return reduceGame(state, action);
}
