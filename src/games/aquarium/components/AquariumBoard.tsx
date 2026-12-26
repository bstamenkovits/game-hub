import type { CSSProperties, Dispatch, PointerEvent } from 'react';
import { getWallSegments, type AquariumGrid } from '../logic/aquariums';
import { getLineIdxs, type Size } from '../logic/board';
import { findConflictIdxs, getClueStatus } from '../logic/checks';
import type { AquariumAction, GameState } from '../logic/game';
import type { Hint } from '../logic/hint';
import { AquariumCell } from './AquariumCell';
import { AquariumClue } from './AquariumClue';

export interface AquariumBoardProps {
  readonly game: GameState;
  readonly dispatch: Dispatch<AquariumAction>;
}

function getHintTargetIdxs(hint: Hint | null): readonly number[] {
  return hint === null || hint.kind === 'unavailable' ? [] : hint.targetIdxs;
}

/**
 * The cell under the pointer, or null outside the board. Uses the position, because a touch
 * sends all its events to the cell where it started.
 */
function getPointerCellIdx(
  event: PointerEvent<HTMLElement>,
  size: Size,
): number | null {
  const rect = event.currentTarget.getBoundingClientRect();
  const colIdx = Math.floor(((event.clientX - rect.left) / rect.width) * size);
  const rowIdx = Math.floor(((event.clientY - rect.top) / rect.height) * size);
  return colIdx >= 0 && colIdx < size && rowIdx >= 0 && rowIdx < size
    ? rowIdx * size + colIdx
    : null;
}

function createWallPath(grid: AquariumGrid): string {
  return getWallSegments(grid)
    .map(
      ({ startX, startY, endX, endY }) =>
        `M${String(startX)} ${String(startY)}L${String(endX)} ${String(endY)}`,
    )
    .join('');
}

/** The cells with the column clues above and the row clues at the left. */
export function AquariumBoard({ game, dispatch }: AquariumBoardProps) {
  const { puzzle, cellMarks, hint } = game;
  const { size, aquariumIdxs, clues } = puzzle;
  const lineIdxs = getLineIdxs(size);
  const hintDeduction = hint?.kind === 'deduction' ? hint : null;
  const hintTargetIdxs = new Set(getHintTargetIdxs(hint));
  const hintReasonIdxs = new Set(lineIdxs[hintDeduction?.lineIdx ?? -1] ?? []);

  // Checked live on every render, so the conflicts and the clue status follow every change.
  const conflictIdxs = new Set(findConflictIdxs(puzzle, cellMarks));
  const clueElements = lineIdxs.map((line, lineIdx) => {
    const clue = clues[lineIdx] ?? 0;
    return (
      <AquariumClue
        key={lineIdx}
        lineTitle={
          lineIdx < size
            ? `Row ${String(lineIdx + 1)}`
            : `Column ${String(lineIdx - size + 1)}`
        }
        clue={clue}
        status={getClueStatus(cellMarks, line, clue)}
        isHintReason={lineIdx === hintDeduction?.lineIdx}
      />
    );
  });

  const handlePointerMove = (event: PointerEvent<HTMLElement>): void => {
    if (!event.isPrimary || event.buttons === 0) return;
    const cellIdx = getPointerCellIdx(event, size);
    if (cellIdx !== null) {
      dispatch({ type: 'extendStroke', cellIdx });
    }
  };
  const handlePointerEnd = (event: PointerEvent<HTMLElement>): void => {
    if (event.isPrimary) {
      dispatch({ type: 'endStroke' });
    }
  };

  // The CSS reads the size for the grid tracks and the clue font size.
  const frameStyle: CSSProperties & Record<'--aquarium-size', number> = {
    '--aquarium-size': size,
  };
  return (
    <div className="aquarium-frame" style={frameStyle}>
      <div className="aquarium-column-clues">{clueElements.slice(size)}</div>
      <div className="aquarium-row-clues">{clueElements.slice(0, size)}</div>
      <div
        className="aquarium-board"
        role="group"
        aria-label="Aquarium board"
        data-solved={game.solved}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      >
        {aquariumIdxs.map((aquariumIdx, cellIdx) => {
          const cellMark = cellMarks[cellIdx] ?? null;
          const isHintTarget = hintTargetIdxs.has(cellIdx);
          return (
            <AquariumCell
              key={cellIdx}
              cellIdx={cellIdx}
              size={size}
              aquariumIdx={aquariumIdx}
              cellMark={cellMark}
              isConflict={conflictIdxs.has(cellIdx)}
              isHintTarget={isHintTarget}
              hintPreviewMark={
                isHintTarget && cellMark === null
                  ? (hintDeduction?.cellMark ?? null)
                  : null
              }
              isHintReason={cellMark !== 'water' && hintReasonIdxs.has(cellIdx)}
              isLocked={game.solved}
              dispatch={dispatch}
            />
          );
        })}
        <svg
          className="aquarium-walls"
          viewBox={`0 0 ${String(size)} ${String(size)}`}
          preserveAspectRatio="none"
          aria-hidden="true"
          focusable="false"
        >
          <path d={createWallPath(puzzle)} />
        </svg>
      </div>
    </div>
  );
}
