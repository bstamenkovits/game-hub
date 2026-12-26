import type { Dispatch } from 'react';
import { findRuleBreakIdxs, mergeBoard } from '../logic/checks';
import type { Grid, Tile } from '../logic/board';
import type { GameState, TakuzuAction } from '../logic/game';
import type { Hint } from '../logic/hint';
import { TakuzuCell } from './TakuzuCell';

export interface TakuzuBoardProps {
  readonly game: GameState;
  readonly dispatch: Dispatch<TakuzuAction>;
}

function getHintTargetIdx(hint: Hint | null): number | null {
  return hint === null || hint.kind === 'unavailable' ? null : hint.cellIdx;
}

/** The tile to preview in the hint target. Only for a hint that places a tile in an empty cell. */
function getHintPreviewTile(hint: Hint | null, board: Grid): Tile | null {
  if (hint?.kind !== 'deduction' && hint?.kind !== 'fallback') {
    return null;
  }
  return board[hint.cellIdx] === null ? hint.tile : null;
}

export function TakuzuBoard({ game, dispatch }: TakuzuBoardProps) {
  const board = mergeBoard(game.givens, game.values);
  // Checked live on every render, so the marks follow every change.
  const ruleBreakIdxs = new Set(findRuleBreakIdxs(board, game.size));
  const hintTargetIdx = getHintTargetIdx(game.hint);
  const hintPreviewTile = getHintPreviewTile(game.hint, board);
  const hintReasonIdxs = new Set(
    game.hint?.kind === 'deduction' ? game.hint.reasonIdxs : [],
  );
  return (
    <div
      className="takuzu-board"
      role="group"
      aria-label="Takuzu board"
      data-solved={game.solved}
      style={{
        gridTemplateColumns: `repeat(${String(game.size)}, 1fr)`,
        gridTemplateRows: `repeat(${String(game.size)}, 1fr)`,
      }}
    >
      {board.map((value, cellIdx) => (
        <TakuzuCell
          key={cellIdx}
          cellIdx={cellIdx}
          size={game.size}
          value={value}
          isGiven={game.givens[cellIdx] !== null}
          isRuleBreak={ruleBreakIdxs.has(cellIdx)}
          isHintTarget={cellIdx === hintTargetIdx}
          hintPreviewTile={cellIdx === hintTargetIdx ? hintPreviewTile : null}
          isHintReason={hintReasonIdxs.has(cellIdx)}
          isLocked={game.solved}
          dispatch={dispatch}
        />
      ))}
    </div>
  );
}
