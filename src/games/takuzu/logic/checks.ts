import { getLineIdxs, type Grid, type Size, type Tile } from './board';

/**
 * Board checks. A "board" is the merged grid: givens plus player values.
 * Build it with `mergeBoard`.
 *
 * The three rules:
 * 1. No three or more of the same tile next to each other in a row or column.
 * 2. No row or column has more than size / 2 of one tile.
 * 3. No two full rows are equal, and no two full columns are equal.
 */

const TILES: readonly Tile[] = ['blue', 'green'];

/** Merges givens and player values into one board. Throws if a player value is on a given cell. */
export function mergeBoard(givens: Grid, values: Grid): Grid {
  return givens.map((given, cellIdx) => {
    const value = values[cellIdx] ?? null;
    if (given !== null && value !== null) {
      throw new Error(`Player value on given cell ${String(cellIdx)}`);
    }
    return given ?? value;
  });
}

/** True when the board has no empty cell. */
export function isBoardFull(board: Grid): boolean {
  return board.every((cell) => cell !== null);
}

function addRunBreakIdxs(
  board: Grid,
  line: readonly number[],
  breakIdxs: Set<number>,
): void {
  let runStart = 0;
  for (let i = 1; i <= line.length; i++) {
    const startCell = board[line[runStart] ?? -1] ?? null;
    const cell = i < line.length ? (board[line[i] ?? -1] ?? null) : null;
    if (i < line.length && cell !== null && cell === startCell) {
      continue;
    }
    if (startCell !== null && i - runStart >= 3) {
      for (let j = runStart; j < i; j++) {
        breakIdxs.add(line[j] ?? -1);
      }
    }
    runStart = i;
  }
}

function addCountBreakIdxs(
  board: Grid,
  line: readonly number[],
  size: Size,
  breakIdxs: Set<number>,
): void {
  for (const tile of TILES) {
    const tileIdxs = line.filter((cellIdx) => board[cellIdx] === tile);
    if (tileIdxs.length > size / 2) {
      for (const cellIdx of tileIdxs) {
        breakIdxs.add(cellIdx);
      }
    }
  }
}

function isLineFull(board: Grid, line: readonly number[]): boolean {
  return line.every((cellIdx) => board[cellIdx] !== null);
}

function isLineEqual(
  board: Grid,
  firstLine: readonly number[],
  secondLine: readonly number[],
): boolean {
  return firstLine.every(
    (cellIdx, i) => board[cellIdx] === board[secondLine[i] ?? -1],
  );
}

function addDuplicateBreakIdxs(
  board: Grid,
  lines: readonly (readonly number[])[],
  breakIdxs: Set<number>,
): void {
  const fullLines = lines.filter((line) => isLineFull(board, line));
  for (let i = 0; i < fullLines.length; i++) {
    for (let j = i + 1; j < fullLines.length; j++) {
      const firstLine = fullLines[i] ?? [];
      const secondLine = fullLines[j] ?? [];
      if (isLineEqual(board, firstLine, secondLine)) {
        for (const cellIdx of [...firstLine, ...secondLine]) {
          breakIdxs.add(cellIdx);
        }
      }
    }
  }
}

/** Indices of the cells that break a rule, ascending. Empty cells never break a rule. */
export function findRuleBreakIdxs(board: Grid, size: Size): readonly number[] {
  const lineIdxs = getLineIdxs(size);
  const breakIdxs = new Set<number>();
  for (const line of lineIdxs) {
    addRunBreakIdxs(board, line, breakIdxs);
    addCountBreakIdxs(board, line, size, breakIdxs);
  }
  addDuplicateBreakIdxs(board, lineIdxs.slice(0, size), breakIdxs);
  addDuplicateBreakIdxs(board, lineIdxs.slice(size), breakIdxs);
  return [...breakIdxs].sort((left, right) => left - right);
}

/** True when the board is full and breaks no rule. */
export function isBoardSolved(board: Grid, size: Size): boolean {
  return isBoardFull(board) && findRuleBreakIdxs(board, size).length === 0;
}
