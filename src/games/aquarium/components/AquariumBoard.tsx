import type { CSSProperties, Dispatch } from 'react';
import {
  getAquariums,
  getCellMarks,
  getRowFromBottom,
  getWallSegments,
  type AquariumGrid,
} from '../logic/aquariums';
import { getLineIdxs, getRowIdx } from '../logic/board';
import { getClueStatus } from '../logic/checks';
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
  const { puzzle, marks, hint } = game;
  const { size, aquariumIdxs, clues } = puzzle;
  const lineIdxs = getLineIdxs(size);
  const aquariums = getAquariums(puzzle);
  const cellMarks = getCellMarks(puzzle, marks);
  const hintDeduction = hint?.kind === 'deduction' ? hint : null;
  const hintTargetIdxs = new Set(getHintTargetIdxs(hint));
  const hintReasonIdxs = new Set(
    hintDeduction === null ? [] : lineIdxs[hintDeduction.lineIdx],
  );

  // Checked live on every render, so the clue status follows every change.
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

  const isWaterSurface = (cellIdx: number, aquariumIdx: number): boolean => {
    const aquarium = aquariums[aquariumIdx];
    const mark = marks[aquariumIdx];
    return (
      aquarium !== undefined &&
      mark !== undefined &&
      getRowFromBottom(aquarium, getRowIdx(cellIdx, size)) ===
        mark.waterRowCount - 1
    );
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
              isWaterSurface={isWaterSurface(cellIdx, aquariumIdx)}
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
