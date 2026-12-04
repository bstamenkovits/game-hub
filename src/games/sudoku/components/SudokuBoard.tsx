import type { Dispatch } from 'react';
import { getBoxIdx, getColIdx, getRowIdx } from '../logic/board';
import { findConflicts, mergeBoard } from '../logic/checks';
import type { GameState, SudokuAction } from '../logic/game';
import { SudokuCell } from './SudokuCell';

export interface SudokuBoardProps {
  readonly game: GameState;
  readonly dispatch: Dispatch<SudokuAction>;
}

function isPeerOf(cellIdx: number, selectedIdx: number | null): boolean {
  if (selectedIdx === null || cellIdx === selectedIdx) {
    return false;
  }
  return (
    getRowIdx(cellIdx) === getRowIdx(selectedIdx) ||
    getColIdx(cellIdx) === getColIdx(selectedIdx) ||
    getBoxIdx(cellIdx) === getBoxIdx(selectedIdx)
  );
}

export function SudokuBoard({ game, dispatch }: SudokuBoardProps) {
  const board = mergeBoard(game.givens, game.values);
  const conflictIdxs = findConflicts(board);
  const selectedValue =
    game.selected === null ? 0 : (board[game.selected] ?? 0);

  return (
    <div
      className="sudoku-board"
      role="group"
      aria-label="Sudoku board"
      data-solved={game.solved}
    >
      {board.map((value, cellIdx) => (
        <SudokuCell
          key={cellIdx}
          cellIdx={cellIdx}
          value={value}
          isGiven={game.givens[cellIdx] !== 0}
          drafts={game.drafts[cellIdx] ?? []}
          isSelected={game.selected === cellIdx}
          isPeer={isPeerOf(cellIdx, game.selected)}
          isSameValue={selectedValue !== 0 && value === selectedValue}
          isConflict={conflictIdxs.has(cellIdx)}
          isWrong={game.checkMarks.includes(cellIdx)}
          dispatch={dispatch}
        />
      ))}
    </div>
  );
}
