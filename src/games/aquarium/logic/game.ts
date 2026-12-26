import {
  createEmptyCellMarks,
  type CellMark,
  type CellMarks,
} from './aquariums';
import { getPathIdxs, type Puzzle, type Size } from './board';
import { isBoardSolved } from './checks';
import { generatePuzzle, type Level } from './generate';
import { getHint, type Hint } from './hint';
import {
  TECHNIQUE_ORDER,
  createPuzzleGeometry,
  solveByLogic,
} from './logicSolver';

/** A press on the board. It becomes a drag when it reaches another cell. */
export interface Stroke {
  /** The mark of the first cell before the press. A drag changes only cells with this mark. */
  readonly startMark: CellMark | null;
  /** The last cell that the press reached. */
  readonly lastIdx: number;
  /** True after the press reached another cell. The click that can follow is then not a tap. */
  readonly isDrag: boolean;
  /** False after the release. */
  readonly isPressed: boolean;
}

export interface GameState {
  readonly level: Level;
  readonly puzzle: Puzzle;
  /** Player marks. */
  readonly cellMarks: CellMarks;
  /** The current or the last press. Not saved. */
  readonly stroke: Stroke | null;
  readonly solved: boolean;
  readonly confirmOpen: boolean;
  /** True from the tap that solves the board until the player closes the solved dialog. Not saved. */
  readonly solvedDialogOpen: boolean;
  /** The shown hint. null when no hint shows. Not saved. */
  readonly hint: Hint | null;
}

export type AquariumState =
  | {
      readonly screen: 'picker';
      readonly size: Size;
      readonly level: Level;
    }
  | { readonly screen: 'game'; readonly game: GameState };

export type AquariumAction =
  | { readonly type: 'pickSize'; readonly size: Size }
  | { readonly type: 'pickLevel'; readonly level: Level }
  | { readonly type: 'start'; readonly seed: number }
  | { readonly type: 'tapCell'; readonly cellIdx: number }
  | { readonly type: 'startStroke'; readonly cellIdx: number }
  | { readonly type: 'extendStroke'; readonly cellIdx: number }
  | { readonly type: 'endStroke' }
  | { readonly type: 'requestHint' }
  | { readonly type: 'requestNewGame' }
  | { readonly type: 'confirmNewGame' }
  | { readonly type: 'cancelNewGame' }
  | { readonly type: 'closeSolvedDialog' };

export const DEFAULT_SIZE: Size = 6;
export const DEFAULT_LEVEL: Level = 'easy';

export function createPickerState(size: Size, level: Level): AquariumState {
  return { screen: 'picker', size, level };
}

/** Creates a new game with no player marks. */
export function createGame(size: Size, level: Level, seed: number): GameState {
  const { puzzle } = generatePuzzle(size, level, seed);
  return {
    level,
    puzzle,
    cellMarks: createEmptyCellMarks(size),
    stroke: null,
    solved: false,
    confirmOpen: false,
    solvedDialogOpen: false,
    hint: null,
  };
}

/** True when the board has any player mark. */
export function hasPlayerInput(game: GameState): boolean {
  return game.cellMarks.some((cellMark) => cellMark !== null);
}

function getNextCellMark(cellMark: CellMark | null): CellMark | null {
  if (cellMark === null) return 'dry';
  return cellMark === 'dry' ? 'water' : null;
}

/** Gives the next mark to the cells of `cellIdxs` that have `startMark`. Checks for a win. */
function changeCells(
  game: GameState,
  cellIdxs: readonly number[],
  startMark: CellMark | null,
): GameState {
  const changedIdxs = new Set(
    cellIdxs.filter((cellIdx) => game.cellMarks[cellIdx] === startMark),
  );
  if (changedIdxs.size === 0) {
    return game;
  }
  const nextMark = getNextCellMark(startMark);
  const cellMarks = game.cellMarks.map((cellMark, cellIdx) =>
    changedIdxs.has(cellIdx) ? nextMark : cellMark,
  );
  const solved = isBoardSolved(game.puzzle, cellMarks);
  return { ...game, cellMarks, solved, solvedDialogOpen: solved, hint: null };
}

/** Cycles one cell: empty, cross, water, empty. No other cell changes. */
function tapCell(game: GameState, cellIdx: number): GameState {
  const cellMark = game.cellMarks[cellIdx];
  if (game.solved || cellMark === undefined) {
    return game;
  }
  // The browser can send a click after a short drag. The drag already changed the cells.
  if (game.stroke?.isDrag === true) {
    return { ...game, stroke: null };
  }
  return changeCells(game, [cellIdx], cellMark);
}

/** Remembers the pressed cell. The board does not change until the drag or the click. */
function startStroke(game: GameState, cellIdx: number): GameState {
  const startMark = game.cellMarks[cellIdx];
  if (game.solved || startMark === undefined) {
    return game;
  }
  return {
    ...game,
    stroke: { startMark, lastIdx: cellIdx, isDrag: false, isPressed: true },
  };
}

/**
 * Drags to a cell. Changes the cells on the path from the last cell, because a fast drag
 * skips cells. The first step also changes the pressed cell.
 */
function extendStroke(game: GameState, cellIdx: number): GameState {
  const { stroke } = game;
  if (
    game.solved ||
    stroke?.isPressed !== true ||
    stroke.lastIdx === cellIdx ||
    game.cellMarks[cellIdx] === undefined
  ) {
    return game;
  }
  const pathIdxs = getPathIdxs(stroke.lastIdx, cellIdx, game.puzzle.size);
  return {
    ...changeCells(game, pathIdxs, stroke.startMark),
    stroke: { ...stroke, lastIdx: cellIdx, isDrag: true },
  };
}

function endStroke(game: GameState): GameState {
  return game.stroke?.isPressed === true
    ? { ...game, stroke: { ...game.stroke, isPressed: false } }
    : game;
}

/** Shows a hint for the current marks. The solution comes from the puzzle and is not stored. */
function requestHint(game: GameState): GameState {
  if (game.solved) {
    return game;
  }
  const solution = solveByLogic(
    createPuzzleGeometry(game.puzzle),
    TECHNIQUE_ORDER,
  );
  const hint = getHint(game.puzzle, game.cellMarks, solution);
  return hint === null ? game : { ...game, hint };
}

function reducePicker(
  state: AquariumState & { screen: 'picker' },
  action: AquariumAction,
): AquariumState {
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
  state: AquariumState & { screen: 'game' },
  action: AquariumAction,
): AquariumState {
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
    case 'startStroke':
      nextGame = startStroke(game, action.cellIdx);
      break;
    case 'extendStroke':
      nextGame = extendStroke(game, action.cellIdx);
      break;
    case 'endStroke':
      nextGame = endStroke(game);
      break;
    case 'requestHint':
      nextGame = requestHint(game);
      break;
    case 'requestNewGame':
      if (game.solved || !hasPlayerInput(game)) {
        return createPickerState(game.puzzle.size, game.level);
      }
      nextGame = game.confirmOpen ? game : { ...game, confirmOpen: true };
      break;
    case 'confirmNewGame':
      return game.confirmOpen
        ? createPickerState(game.puzzle.size, game.level)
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

/** Pure reducer for the Aquarium screen. Returns the same state object when nothing changes. */
export function reduceAquarium(
  state: AquariumState,
  action: AquariumAction,
): AquariumState {
  return state.screen === 'picker'
    ? reducePicker(state, action)
    : reduceGame(state, action);
}
