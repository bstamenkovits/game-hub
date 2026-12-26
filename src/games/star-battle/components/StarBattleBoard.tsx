import type { PointerEvent } from 'react';
import { getColIdx, type Cell } from '../logic/board';
import { findRuleBreakIdxs } from '../logic/checks';
import type { GameState } from '../logic/game';
import type { Hint } from '../logic/hint';
import { getRegionColorIdxs } from '../logic/regionColors';
import { StarBattleCell } from './StarBattleCell';

/** Input handlers of the board. The effects hook creates them, because a drag needs a ref. */
export interface BoardInput {
  readonly onPointerDown: (event: PointerEvent<HTMLDivElement>) => void;
  readonly onPointerMove: (event: PointerEvent<HTMLDivElement>) => void;
  readonly onPointerUp: (event: PointerEvent<HTMLDivElement>) => void;
  readonly onPointerCancel: (event: PointerEvent<HTMLDivElement>) => void;
  readonly onCellClick: (cellIdx: number, clickCount: number) => void;
}

export interface StarBattleBoardProps {
  readonly game: GameState;
  readonly input: BoardInput;
}

function getHintTargetIdxs(hint: Hint | null): readonly number[] {
  if (hint === null || hint.kind === 'unavailable') return [];
  return hint.kind === 'step' ? hint.cellIdxs : [hint.cellIdx];
}

/** What the hint puts in its target cells. null when the hint only points to a wrong cell. */
function getHintPreview(hint: Hint | null): Cell {
  if (hint?.kind === 'step') return hint.value;
  return hint?.kind === 'fallback' ? 'star' : null;
}

export function StarBattleBoard({ game, input }: StarBattleBoardProps) {
  const { size, regions, cells, hint } = game;
  const colorIdxs = getRegionColorIdxs(regions, size);
  // Checked live on every render, so the marks follow every change.
  const ruleBreakIdxs = new Set(findRuleBreakIdxs(game, cells));
  const hintTargetIdxs = new Set(getHintTargetIdxs(hint));
  const hintPreview = getHintPreview(hint);
  const hintReasonIdxs = new Set(hint?.kind === 'step' ? hint.reasonIdxs : []);
  return (
    <div
      className="star-battle-board"
      role="group"
      aria-label="Star Battle board"
      data-solved={game.solved}
      style={{
        gridTemplateColumns: `repeat(${String(size)}, 1fr)`,
        gridTemplateRows: `repeat(${String(size)}, 1fr)`,
      }}
      onPointerDown={input.onPointerDown}
      onPointerMove={input.onPointerMove}
      onPointerUp={input.onPointerUp}
      onPointerCancel={input.onPointerCancel}
    >
      {cells.map((value, cellIdx) => {
        const regionIdx = regions[cellIdx] ?? 0;
        const belowRegionIdx = regions[cellIdx + size];
        const isHintTarget = hintTargetIdxs.has(cellIdx);
        return (
          <StarBattleCell
            key={cellIdx}
            cellIdx={cellIdx}
            size={size}
            value={value}
            regionIdx={regionIdx}
            colorIdx={colorIdxs[regionIdx] ?? 0}
            hasRightEdge={
              getColIdx(cellIdx, size) < size - 1 &&
              regions[cellIdx + 1] !== regionIdx
            }
            hasBottomEdge={
              belowRegionIdx !== undefined && belowRegionIdx !== regionIdx
            }
            isRuleBreak={ruleBreakIdxs.has(cellIdx)}
            isHintTarget={isHintTarget}
            hintPreview={isHintTarget && value === null ? hintPreview : null}
            isHintReason={hintReasonIdxs.has(cellIdx)}
            isLocked={game.solved}
            onCellClick={input.onCellClick}
          />
        );
      })}
    </div>
  );
}
