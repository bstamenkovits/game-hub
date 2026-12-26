import { getCellMarks, type AquariumMark, type CellMark } from './aquariums';
import { getLineIdxs, type Puzzle } from './board';

/**
 * - open: the line can still reach its clue.
 * - complete: the line has exactly its clue count of water. This does not mean that the
 *   correct cells have water.
 * - error: the line has too much water, or too many X to reach its clue.
 */
export type ClueStatus = 'open' | 'complete' | 'error';

function countLineMark(
  cellMarks: readonly (CellMark | null)[],
  line: readonly number[],
  mark: CellMark,
): number {
  return line.filter((cellIdx) => cellMarks[cellIdx] === mark).length;
}

/** Number of water cells in a line. */
export function countLineWater(
  cellMarks: readonly (CellMark | null)[],
  line: readonly number[],
): number {
  return countLineMark(cellMarks, line, 'water');
}

export function getClueStatus(
  cellMarks: readonly (CellMark | null)[],
  line: readonly number[],
  clue: number,
): ClueStatus {
  const waterCount = countLineWater(cellMarks, line);
  const maxWaterCount = line.length - countLineMark(cellMarks, line, 'dry');
  if (waterCount > clue || maxWaterCount < clue) return 'error';
  return waterCount === clue ? 'complete' : 'open';
}

/** True when every line has exactly its clue count of water. X marks are not needed. */
export function isBoardSolved(
  puzzle: Puzzle,
  marks: readonly AquariumMark[],
): boolean {
  const cellMarks = getCellMarks(puzzle, marks);
  return getLineIdxs(puzzle.size).every(
    (line, lineIdx) =>
      countLineWater(cellMarks, line) === puzzle.clues[lineIdx],
  );
}
