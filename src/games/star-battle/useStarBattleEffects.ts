import { useEffect, useRef, type Dispatch, type PointerEvent } from 'react';
import type { BoardInput } from './components/StarBattleBoard';
import { getCellIdxFromPoint, getCellIdxsBetween } from './logic/drag';
import type {
  PaintMode,
  StarBattleAction,
  StarBattleState,
} from './logic/game';
import type { StartGeneration } from './startGeneration';
import { clearSave, writeSave, writeSettings } from './storage';

/** The pointer that is down on the board. */
interface Drag {
  readonly pointerId: number;
  readonly startIdx: number;
  /** null when the start cell is a star: the drag changes nothing. */
  readonly mode: PaintMode | null;
  /** The last cell under the pointer. null while the pointer is outside the board. */
  lastIdx: number | null;
  /** True after the pointer enters a second cell. */
  hasMoved: boolean;
}

/** The mode comes from the start cell: an empty cell marks, a mark erases, a star does nothing. */
function getPaintMode(
  state: StarBattleState,
  cellIdx: number,
): PaintMode | null {
  const cell = state.screen === 'game' ? state.game.cells[cellIdx] : undefined;
  if (cell === null) return 'mark';
  return cell === 'mark' ? 'erase' : null;
}

function findPointerCell(
  event: PointerEvent<HTMLDivElement>,
  state: StarBattleState,
): number | null {
  return state.screen === 'game'
    ? getCellIdxFromPoint(
        { x: event.clientX, y: event.clientY },
        event.currentTarget.getBoundingClientRect(),
        state.game.size,
      )
    : null;
}

/**
 * All side effects of the Star Battle screen: the save, the settings, the puzzle generation and
 * the drag. Returns the input handlers of the board.
 */
export function useStarBattleEffects(
  state: StarBattleState,
  dispatch: Dispatch<StarBattleAction>,
  startGeneration: StartGeneration,
): BoardInput {
  // Save on every change. Delete the save on the picker, while generating and when solved.
  useEffect(() => {
    if (state.screen === 'game' && !state.game.solved) {
      writeSave(state.game);
    } else {
      clearSave();
    }
  }, [state]);

  const game = state.screen === 'game' ? state.game : null;
  const gameSize = game?.size;
  const gameStarCount = game?.starCount;
  const gameLevel = game?.level;

  // Remember the choices of the started game for the picker default.
  useEffect(() => {
    if (
      gameSize !== undefined &&
      gameStarCount !== undefined &&
      gameLevel !== undefined
    ) {
      writeSettings({
        size: gameSize,
        starCount: gameStarCount,
        level: gameLevel,
      });
    }
  }, [gameSize, gameStarCount, gameLevel]);

  const generation =
    state.screen === 'generating' && !state.failed ? state : null;

  // Generate while the loading view shows. The cleanup stops the worker.
  useEffect(() => {
    if (generation === null) return undefined;
    const { size, starCount, level, seed } = generation;
    return startGeneration(
      { request: { size, starCount, level }, seed },
      {
        onReady: (regions) => {
          dispatch({ type: 'puzzleReady', seed, regions });
        },
        onError: () => {
          dispatch({ type: 'generationFailed', seed });
        },
      },
    );
  }, [generation, dispatch, startGeneration]);

  const dragRef = useRef<Drag | null>(null);
  /** True after a drag: the browser can still send a click for it. */
  const ignoresClickRef = useRef(false);

  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (drag?.pointerId !== event.pointerId) return;
    ignoresClickRef.current = drag.hasMoved;
    dragRef.current = null;
  };

  return {
    onPointerDown: (event) => {
      if (!event.isPrimary || event.button !== 0) return;
      ignoresClickRef.current = false;
      const startIdx = findPointerCell(event, state);
      dragRef.current =
        startIdx === null
          ? null
          : {
              pointerId: event.pointerId,
              startIdx,
              mode: getPaintMode(state, startIdx),
              lastIdx: startIdx,
              hasMoved: false,
            };
    },
    onPointerMove: (event) => {
      const drag = dragRef.current;
      if (drag?.pointerId !== event.pointerId) return;
      if (event.buttons === 0) {
        // The mouse button went up outside the board.
        endDrag(event);
        return;
      }
      const cellIdx = findPointerCell(event, state);
      const { lastIdx } = drag;
      drag.lastIdx = cellIdx;
      if (cellIdx === null || cellIdx === lastIdx || state.screen !== 'game') {
        return;
      }
      if (!drag.hasMoved && cellIdx === drag.startIdx) return;
      const crossedIdxs =
        lastIdx === null
          ? [cellIdx]
          : getCellIdxsBetween(lastIdx, cellIdx, state.game.size);
      const cellIdxs = drag.hasMoved
        ? crossedIdxs
        : [drag.startIdx, ...crossedIdxs];
      drag.hasMoved = true;
      if (drag.mode !== null) {
        dispatch({ type: 'paintCells', cellIdxs, mode: drag.mode });
      }
    },
    onPointerUp: endDrag,
    onPointerCancel: endDrag,
    onCellClick: (cellIdx, clickCount) => {
      const isIgnored = ignoresClickRef.current && clickCount > 0;
      ignoresClickRef.current = false;
      if (!isIgnored) {
        dispatch({ type: 'tapCell', cellIdx });
      }
    },
  };
}
