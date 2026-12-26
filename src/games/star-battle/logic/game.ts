import {
  createEmptyBoard,
  isStarCountAllowed,
  type Board,
  type Cell,
  type RegionMap,
  type Size,
  type StarCount,
} from './board';
import { isBoardSolved } from './checks';
import { getHint, type Hint } from './hint';
import type { GeneratedPuzzle, Level, PuzzleRequest } from './levels';
import { TECHNIQUE_ORDER, solveByLogic } from './logicSolver';

export interface GameState extends GeneratedPuzzle {
  /** The player's stars and marks. */
  readonly cells: Board;
  readonly solved: boolean;
  readonly confirmOpen: boolean;
  /** True from the tap that solves the board until the player closes the solved dialog. Not saved. */
  readonly solvedDialogOpen: boolean;
  /** The shown hint. null when no hint shows. Not saved. */
  readonly hint: Hint | null;
}

export interface PickerState extends PuzzleRequest {
  readonly screen: 'picker';
}

/** The worker generates a puzzle. The effects hook starts and cancels it. Not saved. */
export interface GeneratingState extends PuzzleRequest {
  readonly screen: 'generating';
  readonly seed: number;
  readonly failed: boolean;
}

export type StarBattleState =
  | PickerState
  | GeneratingState
  | { readonly screen: 'game'; readonly game: GameState };

/** 'mark' adds × to empty cells. 'erase' removes ×. */
export type PaintMode = 'mark' | 'erase';

export type StarBattleAction =
  | { readonly type: 'pickSize'; readonly size: Size }
  | { readonly type: 'pickStarCount'; readonly starCount: StarCount }
  | { readonly type: 'pickLevel'; readonly level: Level }
  | { readonly type: 'start'; readonly seed: number }
  | {
      readonly type: 'puzzleReady';
      readonly seed: number;
      readonly regions: RegionMap;
    }
  | { readonly type: 'generationFailed'; readonly seed: number }
  | { readonly type: 'cancelGeneration' }
  | { readonly type: 'tapCell'; readonly cellIdx: number }
  | {
      readonly type: 'paintCells';
      readonly cellIdxs: readonly number[];
      readonly mode: PaintMode;
    }
  | { readonly type: 'requestHint' }
  | { readonly type: 'requestNewGame' }
  | { readonly type: 'confirmNewGame' }
  | { readonly type: 'cancelNewGame' }
  | { readonly type: 'closeSolvedDialog' };

export const DEFAULT_REQUEST: PuzzleRequest = {
  size: 6,
  starCount: 1,
  level: 'easy',
};

export function createPickerState(request: PuzzleRequest): PickerState {
  const { size, starCount, level } = request;
  return { screen: 'picker', size, starCount, level };
}

/** Creates a new game with an empty board. */
export function createGame(puzzle: GeneratedPuzzle): GameState {
  const { size, starCount, level, regions } = puzzle;
  return {
    size,
    starCount,
    level,
    regions,
    cells: createEmptyBoard(size),
    solved: false,
    confirmOpen: false,
    solvedDialogOpen: false,
    hint: null,
  };
}

/** True when the board has any star or mark. */
export function hasPlayerInput(game: GameState): boolean {
  return game.cells.some((cell) => cell !== null);
}

function getNextCell(cell: Cell): Cell {
  if (cell === null) return 'mark';
  return cell === 'mark' ? 'star' : null;
}

function tapCell(game: GameState, cellIdx: number): GameState {
  if (game.solved || game.cells[cellIdx] === undefined) {
    return game;
  }
  const cells = game.cells.map((cell, otherIdx) =>
    otherIdx === cellIdx ? getNextCell(cell) : cell,
  );
  const solved = isBoardSolved(game, cells);
  return { ...game, cells, solved, solvedDialogOpen: solved, hint: null };
}

/** Adds or removes marks. Never changes a star, so it cannot solve the board. */
function paintCells(
  game: GameState,
  cellIdxs: readonly number[],
  mode: PaintMode,
): GameState {
  if (game.solved || game.confirmOpen) {
    return game;
  }
  const oldCell: Cell = mode === 'mark' ? null : 'mark';
  const newCell: Cell = mode === 'mark' ? 'mark' : null;
  const changedIdxs = new Set(
    cellIdxs.filter((cellIdx) => game.cells[cellIdx] === oldCell),
  );
  if (changedIdxs.size === 0) {
    return game;
  }
  const cells = game.cells.map((cell, cellIdx) =>
    changedIdxs.has(cellIdx) ? newCell : cell,
  );
  return { ...game, cells, hint: null };
}

/** Shows a hint for the current board. The solution comes from the regions and is not stored. */
function requestHint(game: GameState): GameState {
  if (game.solved) {
    return game;
  }
  const hint = getHint(game, game.cells, solveByLogic(game, TECHNIQUE_ORDER));
  return hint === null ? game : { ...game, hint };
}

function reducePicker(
  state: PickerState,
  action: StarBattleAction,
): StarBattleState {
  switch (action.type) {
    case 'pickSize':
      return action.size === state.size
        ? state
        : {
            ...state,
            size: action.size,
            starCount: isStarCountAllowed(action.size, state.starCount)
              ? state.starCount
              : 1,
          };
    case 'pickStarCount':
      return action.starCount === state.starCount ||
        !isStarCountAllowed(state.size, action.starCount)
        ? state
        : { ...state, starCount: action.starCount };
    case 'pickLevel':
      return action.level === state.level
        ? state
        : { ...state, level: action.level };
    case 'start':
      return {
        ...state,
        screen: 'generating',
        seed: action.seed,
        failed: false,
      };
    default:
      return state;
  }
}

/** Ignores a result with another seed: it belongs to a canceled generation. */
function reduceGenerating(
  state: GeneratingState,
  action: StarBattleAction,
): StarBattleState {
  switch (action.type) {
    case 'puzzleReady':
      return action.seed === state.seed && !state.failed
        ? {
            screen: 'game',
            game: createGame({ ...state, regions: action.regions }),
          }
        : state;
    case 'generationFailed':
      return action.seed === state.seed && !state.failed
        ? { ...state, failed: true }
        : state;
    case 'cancelGeneration':
      return createPickerState(state);
    default:
      return state;
  }
}

function reduceGame(
  state: StarBattleState & { screen: 'game' },
  action: StarBattleAction,
): StarBattleState {
  const { game } = state;
  let nextGame: GameState;

  switch (action.type) {
    case 'pickSize':
    case 'pickStarCount':
    case 'pickLevel':
    case 'start':
    case 'puzzleReady':
    case 'generationFailed':
    case 'cancelGeneration':
      return state;
    case 'tapCell':
      nextGame = tapCell(game, action.cellIdx);
      break;
    case 'paintCells':
      nextGame = paintCells(game, action.cellIdxs, action.mode);
      break;
    case 'requestHint':
      nextGame = requestHint(game);
      break;
    case 'requestNewGame':
      if (game.solved || !hasPlayerInput(game)) {
        return createPickerState(game);
      }
      nextGame = game.confirmOpen ? game : { ...game, confirmOpen: true };
      break;
    case 'confirmNewGame':
      return game.confirmOpen ? createPickerState(game) : state;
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

/** Pure reducer for the Star Battle screen. Returns the same state object when nothing changes. */
export function reduceStarBattle(
  state: StarBattleState,
  action: StarBattleAction,
): StarBattleState {
  switch (state.screen) {
    case 'picker':
      return reducePicker(state, action);
    case 'generating':
      return reduceGenerating(state, action);
    case 'game':
      return reduceGame(state, action);
  }
}
