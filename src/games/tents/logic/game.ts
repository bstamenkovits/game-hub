import {
  createEmptyGrid,
  getCellIdxAtPoint,
  getCellIdxsOnPath,
  isFreeCell,
  isTree,
  type BoardPoint,
  type Cell,
  type Grid,
  type Puzzle,
  type Size,
} from './board';
import { isBoardSolved } from './checks';
import { generatePuzzle, type Level } from './generate';
import { getHint, type Hint } from './hint';
import { TECHNIQUE_ORDER, solveByLogic } from './logicSolver';

/** The current or the last press on the board. A new press replaces it. */
export interface Drag {
  readonly startPoint: BoardPoint;
  readonly startCellIdx: number;
  /** null while the pointer is outside the board. */
  readonly lastCellIdx: number | null;
  /** True when the start cell was free. Only then the drag marks grass. */
  readonly isMarking: boolean;
  /** True when the press is a drag, not a tap. */
  readonly hasMoved: boolean;
}

export interface GameState {
  readonly level: Level;
  readonly puzzle: Puzzle;
  /** Player marks. null on every tree. */
  readonly values: Grid;
  readonly solved: boolean;
  readonly confirmOpen: boolean;
  /** True from the tap that solves the board until the player closes the solved dialog. Not saved. */
  readonly solvedDialogOpen: boolean;
  /** The shown hint. null when no hint shows. Not saved. */
  readonly hint: Hint | null;
  /** null before the first press. Not saved. */
  readonly drag: Drag | null;
}

export type TentsState =
  | {
      readonly screen: 'picker';
      readonly size: Size;
      readonly level: Level;
    }
  | { readonly screen: 'game'; readonly game: GameState };

export type TentsAction =
  | { readonly type: 'pickSize'; readonly size: Size }
  | { readonly type: 'pickLevel'; readonly level: Level }
  | { readonly type: 'start'; readonly seed: number }
  | { readonly type: 'tapCell'; readonly cellIdx: number }
  | { readonly type: 'startDrag'; readonly point: BoardPoint }
  | { readonly type: 'dragTo'; readonly point: BoardPoint }
  | { readonly type: 'requestHint' }
  | { readonly type: 'requestNewGame' }
  | { readonly type: 'confirmNewGame' }
  | { readonly type: 'cancelNewGame' }
  | { readonly type: 'closeSolvedDialog' };

export const DEFAULT_SIZE: Size = 6;
export const DEFAULT_LEVEL: Level = 'easy';

/** A press is a tap until it is in another cell and this far from its start, in cell units. */
export const DRAG_THRESHOLD = 0.5;

export function createPickerState(size: Size, level: Level): TentsState {
  return { screen: 'picker', size, level };
}

/** Creates a new game with no player marks. */
export function createGame(size: Size, level: Level, seed: number): GameState {
  const { puzzle } = generatePuzzle(size, level, seed);
  return {
    level,
    puzzle,
    values: createEmptyGrid(size),
    solved: false,
    confirmOpen: false,
    solvedDialogOpen: false,
    hint: null,
    drag: null,
  };
}

/** True when the board has any player mark, a tent or grass. */
export function hasPlayerInput(game: GameState): boolean {
  return game.values.some((value) => value !== null);
}

function getNextCell(cell: Cell): Cell {
  if (cell === null) return 'grass';
  if (cell === 'grass') return 'tent';
  return null;
}

function tapCell(game: GameState, cellIdx: number): GameState {
  if (
    game.solved ||
    !Number.isInteger(cellIdx) ||
    cellIdx < 0 ||
    cellIdx >= game.values.length ||
    isTree(game.puzzle, cellIdx)
  ) {
    return game;
  }
  // A mouse sends a click when a drag ends on its start cell. That click is not a tap.
  if (game.drag?.hasMoved === true) {
    return { ...game, drag: null };
  }
  const values = game.values.map((value, valueIdx) =>
    valueIdx === cellIdx ? getNextCell(value) : value,
  );
  const solved = isBoardSolved(game.puzzle, values);
  return {
    ...game,
    values,
    solved,
    solvedDialogOpen: solved,
    hint: null,
  };
}

/** Starts a press on the board. Changes no marks: the press can still be a tap. */
function startDrag(game: GameState, point: BoardPoint): GameState {
  if (game.solved) {
    return game;
  }
  const cellIdx = getCellIdxAtPoint(point, game.puzzle.size);
  if (cellIdx === null) {
    return game.drag === null ? game : { ...game, drag: null };
  }
  return {
    ...game,
    drag: {
      startPoint: point,
      startCellIdx: cellIdx,
      lastCellIdx: cellIdx,
      isMarking: isFreeCell(game.puzzle, game.values, cellIdx),
      hasMoved: false,
    },
  };
}

/** Marks the free cells in `cellIdxs` as grass. Clears the hint when a cell changes. */
function markGrass(game: GameState, cellIdxs: readonly number[]): GameState {
  const freeIdxs = new Set(
    cellIdxs.filter((cellIdx) => isFreeCell(game.puzzle, game.values, cellIdx)),
  );
  if (freeIdxs.size === 0) {
    return game;
  }
  return {
    ...game,
    values: game.values.map((value, cellIdx) =>
      freeIdxs.has(cellIdx) ? 'grass' : value,
    ),
    hint: null,
  };
}

/** Moves the pointer of the current press. Marks grass from the last cell to the new cell. */
function dragTo(game: GameState, point: BoardPoint): GameState {
  const { drag } = game;
  if (game.solved || drag === null) {
    return game;
  }
  const { size } = game.puzzle;
  const cellIdx = getCellIdxAtPoint(point, size);
  if (cellIdx === drag.lastCellIdx) {
    return game;
  }
  const distance = Math.hypot(
    point.x - drag.startPoint.x,
    point.y - drag.startPoint.y,
  );
  if (!drag.hasMoved && distance <= DRAG_THRESHOLD) {
    return game;
  }

  const movedGame: GameState = {
    ...game,
    drag: { ...drag, lastCellIdx: cellIdx, hasMoved: true },
  };
  if (!drag.isMarking) {
    return movedGame;
  }
  if (cellIdx === null) {
    // The start cell also gets grass when the pointer goes directly off the board.
    return drag.hasMoved
      ? movedGame
      : markGrass(movedGame, [drag.startCellIdx]);
  }
  return markGrass(
    movedGame,
    getCellIdxsOnPath(drag.lastCellIdx ?? cellIdx, cellIdx, size),
  );
}

/** Shows a hint for the current board. The solution comes from the puzzle and is not stored. */
function requestHint(game: GameState): GameState {
  if (game.solved) {
    return game;
  }
  const solution = solveByLogic(game.puzzle, TECHNIQUE_ORDER);
  const hint = getHint(game.puzzle, game.values, solution);
  return hint === null ? game : { ...game, hint };
}

function reducePicker(
  state: TentsState & { screen: 'picker' },
  action: TentsAction,
): TentsState {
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
  state: TentsState & { screen: 'game' },
  action: TentsAction,
): TentsState {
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
    case 'startDrag':
      nextGame = startDrag(game, action.point);
      break;
    case 'dragTo':
      nextGame = dragTo(game, action.point);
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

/** Pure reducer for the Tents screen. Returns the same state object when nothing changes. */
export function reduceTents(
  state: TentsState,
  action: TentsAction,
): TentsState {
  return state.screen === 'picker'
    ? reducePicker(state, action)
    : reduceGame(state, action);
}
