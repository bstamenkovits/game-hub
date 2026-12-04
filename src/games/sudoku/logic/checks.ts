import { getPeerIdxs, type Cell, type Grid } from './board';

/**
 * Board checks. A "board" is the merged grid: givens plus user values.
 * Build it with `mergeBoard`.
 */

/** Merges givens and user values into one board. Throws if a user value is on a given cell. */
export function mergeBoard(givens: Grid, values: Grid): Grid {
  return givens.map((given, cellIdx) => {
    const value = values[cellIdx] ?? 0;
    if (given !== 0 && value !== 0) {
      throw new Error(`User value on given cell ${String(cellIdx)}`);
    }
    return given !== 0 ? given : value;
  });
}

/** True when `value` equals the solution at `cellIdx`. An empty value (0) is never correct. */
export function isCellCorrect(
  solution: Grid,
  cellIdx: number,
  value: Cell,
): boolean {
  return value !== 0 && solution[cellIdx] === value;
}

/** True when the board has no empty cell. */
export function isBoardFull(board: Grid): boolean {
  return board.every((cell) => cell !== 0);
}

/** True when every cell of the board equals the solution. */
export function isBoardCorrect(board: Grid, solution: Grid): boolean {
  return (
    board.length === solution.length &&
    board.every((cell, cellIdx) => isCellCorrect(solution, cellIdx, cell))
  );
}

/** Indices of filled cells whose value repeats in their row, column or box. */
export function findConflicts(board: Grid): ReadonlySet<number> {
  const conflictIdxs = new Set<number>();
  board.forEach((cell, cellIdx) => {
    if (
      cell !== 0 &&
      getPeerIdxs(cellIdx).some((peerIdx) => board[peerIdx] === cell)
    ) {
      conflictIdxs.add(cellIdx);
    }
  });
  return conflictIdxs;
}

/** Indices of filled cells whose value differs from the solution. Empty cells are never wrong. */
export function findWrongCells(
  board: Grid,
  solution: Grid,
): ReadonlySet<number> {
  const wrongIdxs = new Set<number>();
  board.forEach((cell, cellIdx) => {
    if (cell !== 0 && !isCellCorrect(solution, cellIdx, cell)) {
      wrongIdxs.add(cellIdx);
    }
  });
  return wrongIdxs;
}
