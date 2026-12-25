import { createEmptyGrid, type Cell, type Grid, type Size } from './board';
import { findRuleBreakIdxs, isBoardSolved, mergeBoard } from './checks';
import { generatePuzzle, type Level } from './generate';
import { FUN_MESSAGES, SOLVED_MESSAGE } from './messages';
import { getRandomInt } from './rng';

/** `id` changes on every new message, so a repeated message restarts its hide timer. */
export interface Message {
  readonly text: string;
  readonly id: number;
}

export interface GameState {
  readonly size: Size;
  readonly level: Level;
  readonly givens: Grid;
  /** Player values. null on every given cell. */
  readonly values: Grid;
  /** Indices of cells marked by the last check, ascending. */
  readonly checkMarks: readonly number[];
  readonly solved: boolean;
  readonly message: Message | null;
  readonly confirmOpen: boolean;
  readonly rng: number;
}

export type TakuzuState =
  | {
      readonly screen: 'picker';
      readonly size: Size;
      readonly level: Level;
    }
  | { readonly screen: 'game'; readonly game: GameState };

export type TakuzuAction =
  | { readonly type: 'pickSize'; readonly size: Size }
  | { readonly type: 'pickLevel'; readonly level: Level }
  | { readonly type: 'start'; readonly seed: number }
  | { readonly type: 'tapCell'; readonly cellIdx: number }
  | { readonly type: 'check' }
  | { readonly type: 'hideMessage' }
  | { readonly type: 'requestNewGame' }
  | { readonly type: 'confirmNewGame' }
  | { readonly type: 'cancelNewGame' };

export const DEFAULT_SIZE: Size = 6;
export const DEFAULT_LEVEL: Level = 'easy';

export function createPickerState(size: Size, level: Level): TakuzuState {
  return { screen: 'picker', size, level };
}

/** Creates a new game with no player values. */
export function createGame(size: Size, level: Level, seed: number): GameState {
  const puzzle = generatePuzzle(size, level, seed);
  return {
    size,
    level,
    givens: puzzle.givens,
    values: createEmptyGrid(size),
    checkMarks: [],
    solved: false,
    message: null,
    confirmOpen: false,
    rng: puzzle.rngState,
  };
}

/** True when the board has any player value. */
export function hasPlayerInput(game: GameState): boolean {
  return game.values.some((value) => value !== null);
}

function getNextCell(cell: Cell): Cell {
  if (cell === null) return 'blue';
  if (cell === 'blue') return 'green';
  return null;
}

function createNextMessage(game: GameState, text: string): Message {
  return { text, id: (game.message?.id ?? 0) + 1 };
}

function solveGame(game: GameState): GameState {
  return {
    ...game,
    solved: true,
    checkMarks: [],
    message: createNextMessage(game, SOLVED_MESSAGE),
  };
}

function tapCell(game: GameState, cellIdx: number): GameState {
  if (
    game.solved ||
    !Number.isInteger(cellIdx) ||
    cellIdx < 0 ||
    cellIdx >= game.givens.length ||
    game.givens[cellIdx] !== null
  ) {
    return game;
  }
  const values = game.values.map((value, valueIdx) =>
    valueIdx === cellIdx ? getNextCell(value) : value,
  );
  const nextGame: GameState = {
    ...game,
    values,
    checkMarks: game.checkMarks.includes(cellIdx)
      ? game.checkMarks.filter((markIdx) => markIdx !== cellIdx)
      : game.checkMarks,
  };
  return isBoardSolved(mergeBoard(game.givens, values), game.size)
    ? solveGame(nextGame)
    : nextGame;
}

function checkBoard(game: GameState): GameState {
  if (game.solved) {
    return game;
  }
  const board = mergeBoard(game.givens, game.values);
  if (isBoardSolved(board, game.size)) {
    return solveGame(game);
  }
  const breakIdxs = findRuleBreakIdxs(board, game.size);
  if (breakIdxs.length > 0) {
    return { ...game, checkMarks: breakIdxs, message: null };
  }
  const messagePick = getRandomInt(game.rng, FUN_MESSAGES.length);
  return {
    ...game,
    checkMarks: [],
    message: createNextMessage(game, FUN_MESSAGES[messagePick.value] ?? ''),
    rng: messagePick.state,
  };
}

function reducePicker(
  state: TakuzuState & { screen: 'picker' },
  action: TakuzuAction,
): TakuzuState {
  switch (action.type) {
    case 'pickSize':
      return action.size === state.size
        ? state
        : { ...state, size: action.size };
    case 'pickLevel':
      return action.level === state.level
        ? state
        : { ...state, level: action.level };
    case 'start':
      return {
        screen: 'game',
        game: createGame(state.size, state.level, action.seed),
      };
    default:
      return state;
  }
}

function reduceGame(
  state: TakuzuState & { screen: 'game' },
  action: TakuzuAction,
): TakuzuState {
  const { game } = state;
  let nextGame: GameState;

  switch (action.type) {
    case 'pickSize':
    case 'pickLevel':
    case 'start':
      return state;
    case 'tapCell':
      nextGame = tapCell(game, action.cellIdx);
      break;
    case 'check':
      nextGame = checkBoard(game);
      break;
    case 'hideMessage':
      nextGame = game.message === null ? game : { ...game, message: null };
      break;
    case 'requestNewGame':
      if (game.solved || !hasPlayerInput(game)) {
        return createPickerState(game.size, game.level);
      }
      nextGame = game.confirmOpen ? game : { ...game, confirmOpen: true };
      break;
    case 'confirmNewGame':
      return game.confirmOpen
        ? createPickerState(game.size, game.level)
        : state;
    case 'cancelNewGame':
      nextGame = game.confirmOpen ? { ...game, confirmOpen: false } : game;
      break;
  }

  return nextGame === game ? state : { screen: 'game', game: nextGame };
}

/** Pure reducer for the Takuzu screen. Returns the same state object when nothing changes. */
export function reduceTakuzu(
  state: TakuzuState,
  action: TakuzuAction,
): TakuzuState {
  return state.screen === 'picker'
    ? reducePicker(state, action)
    : reduceGame(state, action);
}
