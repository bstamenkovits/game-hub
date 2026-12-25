import type { Dispatch } from 'react';
import { mergeBoard } from '../logic/checks';
import type { GameState, TakuzuAction } from '../logic/game';
import { TakuzuCell } from './TakuzuCell';

export interface TakuzuBoardProps {
  readonly game: GameState;
  readonly dispatch: Dispatch<TakuzuAction>;
}

export function TakuzuBoard({ game, dispatch }: TakuzuBoardProps) {
  const board = mergeBoard(game.givens, game.values);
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
          isRuleBreak={game.checkMarks.includes(cellIdx)}
          isLocked={game.solved}
          dispatch={dispatch}
        />
      ))}
    </div>
  );
}
