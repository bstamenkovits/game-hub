import { createEmptyGrid, type Cell, type Grid, type Size } from './board';
import { isBoardSolved, mergeBoard } from './checks';
import { generatePuzzle, type Level } from './generate';
import { getHint, type Hint } from './hint';
import { TECHNIQUE_ORDER, solveByLogic } from './logicSolver';

export interface GameState {
  readonly size: Size;
  readonly level: Level;
  readonly givens: Grid;
  /** Player values. null on every given cell. */
  readonly values: Grid;
  readonly solved: boolean;
  readonly confirmOpen: boolean;
  /** True from the tap that solves the board until the player closes the solved dialog. Not saved. */
  readonly solvedDialogOpen: boolean;
  /** The shown hint. null when no hint shows. Not saved. */
  readonly hint: Hint | null;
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
  | { readonly type: 'requestHint' }
  | { readonly type: 'requestNewGame' }
  | { readonly type: 'confirmNewGame' }
  | { readonly type: 'cancelNewGame' }
  | { readonly type: 'closeSolvedDialog' };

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
    solved: false,
    confirmOpen: false,
    solvedDialogOpen: false,
    hint: null,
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
  const solved = isBoardSolved(mergeBoard(game.givens, values), game.size);
  return {
    ...game,
    values,
    solved,
    solvedDialogOpen: solved,
    hint: null,
  };
}

/** Shows a hint for the current board. The solution comes from the givens and is not stored. */
function requestHint(game: GameState): GameState {
  if (game.solved) {
    return game;
  }
  const solution = solveByLogic(game.givens, game.size, TECHNIQUE_ORDER);
  const hint = getHint(
    mergeBoard(game.givens, game.values),
    solution,
    game.size,
  );
  return hint === null ? game : { ...game, hint };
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
    case 'requestHint':
      nextGame = requestHint(game);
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
    case 'closeSolvedDialog':
      nextGame = game.solvedDialogOpen
        ? { ...game, solvedDialogOpen: false }
        : game;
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
