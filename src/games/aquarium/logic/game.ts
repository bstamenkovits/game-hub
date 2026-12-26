import {
  createEmptyMarks,
  getAquariums,
  getRowFromBottom,
  tapMark,
  type AquariumMark,
  type CellMark,
} from './aquariums';
import { getRowIdx, type Puzzle, type Size } from './board';
import { isBoardSolved } from './checks';
import { generatePuzzle, type Level } from './generate';
import { getHint, type Hint } from './hint';
import {
  TECHNIQUE_ORDER,
  createPuzzleGeometry,
  solveByLogic,
} from './logicSolver';

export interface GameState {
  readonly level: Level;
  readonly puzzle: Puzzle;
  /** Player marks, one per aquarium. */
  readonly marks: readonly AquariumMark[];
  /** What a tap places. Not saved. */
  readonly tapMode: CellMark;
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
  | { readonly type: 'pickTapMode'; readonly tapMode: CellMark }
  | { readonly type: 'tapCell'; readonly cellIdx: number }
  | { readonly type: 'requestHint' }
  | { readonly type: 'requestNewGame' }
  | { readonly type: 'confirmNewGame' }
  | { readonly type: 'cancelNewGame' }
  | { readonly type: 'closeSolvedDialog' };

export const DEFAULT_SIZE: Size = 6;
export const DEFAULT_LEVEL: Level = 'easy';
export const DEFAULT_TAP_MODE: CellMark = 'water';

export function createPickerState(size: Size, level: Level): AquariumState {
  return { screen: 'picker', size, level };
}

/** Creates a new game with no player marks. */
export function createGame(size: Size, level: Level, seed: number): GameState {
  const { puzzle, solution } = generatePuzzle(size, level, seed);
  return {
    level,
    puzzle,
    marks: createEmptyMarks(solution.length),
    tapMode: DEFAULT_TAP_MODE,
    solved: false,
    confirmOpen: false,
    solvedDialogOpen: false,
    hint: null,
  };
}

/** True when the board has any player mark. */
export function hasPlayerInput(game: GameState): boolean {
  return game.marks.some(
    ({ waterRowCount, dryRowCount }) => waterRowCount > 0 || dryRowCount > 0,
  );
}

function pickTapMode(game: GameState, tapMode: CellMark): GameState {
  return game.solved || tapMode === game.tapMode ? game : { ...game, tapMode };
}

function tapCell(game: GameState, cellIdx: number): GameState {
  const { puzzle, tapMode } = game;
  const aquariumIdx = puzzle.aquariumIdxs[cellIdx];
  if (game.solved || aquariumIdx === undefined) {
    return game;
  }
  const aquarium = getAquariums(puzzle)[aquariumIdx];
  if (aquarium === undefined) {
    return game;
  }
  const rowFromBottom = getRowFromBottom(
    aquarium,
    getRowIdx(cellIdx, puzzle.size),
  );
  const marks = game.marks.map((mark, markIdx) =>
    markIdx === aquariumIdx
      ? tapMark(aquarium, mark, rowFromBottom, tapMode)
      : mark,
  );
  const solved = isBoardSolved(puzzle, marks);
  return { ...game, marks, solved, solvedDialogOpen: solved, hint: null };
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
  const hint = getHint(game.puzzle, game.marks, solution);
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
    case 'pickTapMode':
      nextGame = pickTapMode(game, action.tapMode);
      break;
    case 'tapCell':
      nextGame = tapCell(game, action.cellIdx);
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
