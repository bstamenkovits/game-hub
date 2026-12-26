import {
  getAquariums,
  type AquariumGrid,
  type CellMark,
  type CellMarks,
} from './aquariums';
import { getLineIdxs, getRowIdx, type Puzzle } from './board';

/**
 * - open: the line can still reach its clue.
 * - complete: the line has exactly its clue count of water. This does not mean that the
 *   correct cells have water.
 * - error: the line has too much water, or too many X to reach its clue.
 */
export type ClueStatus = 'open' | 'complete' | 'error';

function countLineMark(
  cellMarks: CellMarks,
  line: readonly number[],
  mark: CellMark,
): number {
  return line.filter((cellIdx) => cellMarks[cellIdx] === mark).length;
}

/** Number of water cells in a line. */
export function countLineWater(
  cellMarks: CellMarks,
  line: readonly number[],
): number {
  return countLineMark(cellMarks, line, 'water');
}

export function getClueStatus(
  cellMarks: CellMarks,
  line: readonly number[],
  clue: number,
): ClueStatus {
  const waterCount = countLineWater(cellMarks, line);
  const maxWaterCount = line.length - countLineMark(cellMarks, line, 'dry');
  if (waterCount > clue || maxWaterCount < clue) return 'error';
  return waterCount === clue ? 'complete' : 'open';
}

/** Board row of the highest water cell of one aquarium. Infinity when it has no water. */
function findHighestWaterRowIdx(
  grid: AquariumGrid,
  cellMarks: CellMarks,
  aquariumCellIdxs: readonly number[],
): number {
  // Cells are in row-major order, so the first water cell is in the highest water row.
  const cellIdx = aquariumCellIdxs.find((idx) => cellMarks[idx] === 'water');
  return cellIdx === undefined ? Infinity : getRowIdx(cellIdx, grid.size);
}

/**
 * Crosses that contradict water: the same aquarium has water in the same row or in a higher
 * row. Empty cells are never a conflict, because the player can still fill them.
 */
export function findConflictIdxs(
  grid: AquariumGrid,
  cellMarks: CellMarks,
): readonly number[] {
  return getAquariums(grid).flatMap(({ cellIdxs }) => {
    const highestWaterRowIdx = findHighestWaterRowIdx(
      grid,
      cellMarks,
      cellIdxs,
    );
    return cellIdxs.filter(
      (cellIdx) =>
        cellMarks[cellIdx] === 'dry' &&
        getRowIdx(cellIdx, grid.size) >= highestWaterRowIdx,
    );
  });
}

/** True when each aquarium has water in all cells of its highest water row and below it. */
function isWaterSettled(grid: AquariumGrid, cellMarks: CellMarks): boolean {
  return getAquariums(grid).every(({ cellIdxs }) => {
    const highestWaterRowIdx = findHighestWaterRowIdx(
      grid,
      cellMarks,
      cellIdxs,
    );
    return cellIdxs.every(
      (cellIdx) =>
        cellMarks[cellIdx] === 'water' ||
        getRowIdx(cellIdx, grid.size) < highestWaterRowIdx,
    );
  });
}

/** True when every clue matches and all water is settled. Crosses are not needed. */
export function isBoardSolved(puzzle: Puzzle, cellMarks: CellMarks): boolean {
  return (
    getLineIdxs(puzzle.size).every(
      (line, lineIdx) =>
        countLineWater(cellMarks, line) === puzzle.clues[lineIdx],
    ) && isWaterSettled(puzzle, cellMarks)
  );
}
