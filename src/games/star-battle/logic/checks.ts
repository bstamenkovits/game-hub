import { getTouchingIdxs, getUnitIdxs, type Board, type Puzzle } from './board';

/**
 * Board checks. Only stars can break a rule. Marks are player notes and are ignored.
 *
 * The two rules:
 * 1. Stars do not touch, also not diagonally.
 * 2. No row, column or region has more than `starCount` stars.
 */

/** Indices of the stars that break a rule, ascending. */
export function findRuleBreakIdxs(
  puzzle: Puzzle,
  board: Board,
): readonly number[] {
  const { size, starCount, regions } = puzzle;
  const breakIdxs = new Set<number>();
  board.forEach((cell, cellIdx) => {
    if (
      cell === 'star' &&
      getTouchingIdxs(cellIdx, size).some(
        (touchingIdx) => board[touchingIdx] === 'star',
      )
    ) {
      breakIdxs.add(cellIdx);
    }
  });
  for (const unitIdxs of getUnitIdxs(size, regions)) {
    const starIdxs = unitIdxs.filter((cellIdx) => board[cellIdx] === 'star');
    if (starIdxs.length > starCount) {
      for (const starIdx of starIdxs) {
        breakIdxs.add(starIdx);
      }
    }
  }
  return [...breakIdxs].sort((left, right) => left - right);
}

/** True when all stars are on the board and no star breaks a rule. */
export function isBoardSolved(puzzle: Puzzle, board: Board): boolean {
  const placedCount = board.filter((cell) => cell === 'star').length;
  return (
    placedCount === puzzle.size * puzzle.starCount &&
    findRuleBreakIdxs(puzzle, board).length === 0
  );
}
