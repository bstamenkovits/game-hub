import type { Dispatch } from 'react';
import { isFreeCell, isTree, type Mark } from '../logic/board';
import {
  findBlockedTreeIdxs,
  findTentBreakIdxs,
  getClueStates,
} from '../logic/checks';
import type { GameState, TentsAction } from '../logic/game';
import type { Hint } from '../logic/hint';
import { TentsCell } from './TentsCell';
import { TentsClue } from './TentsClue';

export interface TentsBoardProps {
  readonly game: GameState;
  readonly dispatch: Dispatch<TentsAction>;
}

/** The hint targets: each cell with the mark that the hint gives it, or null for a wrong mark. */
function getHintTargets(hint: Hint | null): ReadonlyMap<number, Mark | null> {
  switch (hint?.kind) {
    case 'step':
      return new Map(
        hint.step.marks.map(({ cellIdx, mark }) => [cellIdx, mark]),
      );
    case 'wrongMark':
      return new Map([[hint.cellIdx, null]]);
    case 'fallback':
      return new Map([[hint.cellIdx, 'tent']]);
    default:
      return new Map();
  }
}

export function TentsBoard({ game, dispatch }: TentsBoardProps) {
  const { puzzle, values, hint } = game;
  const { size, lineCounts } = puzzle;
  // Checked live on every render, so the marks follow every change.
  const ruleBreakIdxs = new Set([
    ...findTentBreakIdxs(puzzle, values),
    ...findBlockedTreeIdxs(puzzle, values),
  ]);
  const clueStates = getClueStates(puzzle, values);
  const hintTargets = getHintTargets(hint);
  const hintStep = hint?.kind === 'step' ? hint.step : null;
  const hintReasonIdxs = new Set(hintStep?.reasonIdxs);

  const clues = lineCounts.map((count, lineIdx) => (
    <TentsClue
      key={lineIdx}
      lineIdx={lineIdx}
      size={size}
      count={count}
      state={clueStates[lineIdx] ?? 'open'}
      isHintReason={hintStep?.lineIdx === lineIdx}
    />
  ));
  const tracks = `repeat(${String(size)}, 1fr)`;

  return (
    <div
      className="tents-board"
      role="group"
      aria-label="Tents and Trees board"
      data-solved={game.solved}
      style={{
        gridTemplateColumns: `1fr ${String(size)}fr`,
        gridTemplateRows: `1fr ${String(size)}fr`,
      }}
    >
      <div
        className="tents-clues tents-clues--columns"
        style={{ gridTemplateColumns: tracks }}
      >
        {clues.slice(size)}
      </div>
      <div
        className="tents-clues tents-clues--rows"
        style={{ gridTemplateRows: tracks }}
      >
        {clues.slice(0, size)}
      </div>
      <div
        className="tents-cells"
        style={{ gridTemplateColumns: tracks, gridTemplateRows: tracks }}
      >
        {values.map((value, cellIdx) => (
          <TentsCell
            key={cellIdx}
            cellIdx={cellIdx}
            size={size}
            hasTree={isTree(puzzle, cellIdx)}
            value={value}
            isRuleBreak={ruleBreakIdxs.has(cellIdx)}
            isHintTarget={hintTargets.has(cellIdx)}
            hintPreviewMark={
              isFreeCell(puzzle, values, cellIdx)
                ? (hintTargets.get(cellIdx) ?? null)
                : null
            }
            isHintReason={hintReasonIdxs.has(cellIdx)}
            isLocked={game.solved}
            dispatch={dispatch}
          />
        ))}
      </div>
    </div>
  );
}
