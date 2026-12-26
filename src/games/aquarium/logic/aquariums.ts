import {
  getColIdx,
  getNeighborIdxs,
  getRowIdx,
  type Puzzle,
  type Size,
} from './board';

/**
 * Aquariums and player marks.
 *
 * Water settles, so the water of an aquarium is always its lowest rows, and the cells
 * without water are always its highest rows. One mark per aquarium holds both row counts.
 * No mark can break the settling rule.
 */

/** A cell mark. 'dry' is a cell without water. It shows as an X. */
export type CellMark = 'water' | 'dry';

export interface Aquarium {
  /** Board row of the highest cells. */
  readonly topRowIdx: number;
  /** Number of board rows. An aquarium is connected, so its rows have no gaps. */
  readonly height: number;
  /** Cells in row-major order. */
  readonly cellIdxs: readonly number[];
}

/** Marks of one aquarium. `waterRowCount + dryRowCount` is at most the aquarium height. */
export interface AquariumMark {
  /** Rows with water, counted from the bottom. */
  readonly waterRowCount: number;
  /** Rows without water, counted from the top. */
  readonly dryRowCount: number;
}

export type AquariumGrid = Pick<Puzzle, 'size' | 'aquariumIdxs'>;

/** The aquariums in index order. */
export function getAquariums({
  size,
  aquariumIdxs,
}: AquariumGrid): readonly Aquarium[] {
  const cellIdxsByAquarium: number[][] = [];
  aquariumIdxs.forEach((aquariumIdx, cellIdx) => {
    (cellIdxsByAquarium[aquariumIdx] ??= []).push(cellIdx);
  });
  return cellIdxsByAquarium.map((cellIdxs) => {
    // Cells are in row-major order, so the first is in the top row and the last in the bottom row.
    const topRowIdx = getRowIdx(cellIdxs[0] ?? 0, size);
    const bottomRowIdx = getRowIdx(cellIdxs.at(-1) ?? 0, size);
    return { topRowIdx, height: bottomRowIdx - topRowIdx + 1, cellIdxs };
  });
}

/** True when every cell can be reached from the first cell through shared edges. */
export function isConnected(aquarium: Aquarium, size: Size): boolean {
  const unreachedIdxs = new Set(aquarium.cellIdxs.slice(1));
  const reachedIdxs = aquarium.cellIdxs.slice(0, 1);
  // The loop also visits the cells that it adds.
  for (const cellIdx of reachedIdxs) {
    for (const neighborIdx of getNeighborIdxs(cellIdx, size)) {
      if (unreachedIdxs.delete(neighborIdx)) reachedIdxs.push(neighborIdx);
    }
  }
  return unreachedIdxs.size === 0;
}

export function createEmptyMarks(
  aquariumCount: number,
): readonly AquariumMark[] {
  return Array.from({ length: aquariumCount }, () => ({
    waterRowCount: 0,
    dryRowCount: 0,
  }));
}

/** Row of a board row inside its aquarium. 0 is the bottom row. */
export function getRowFromBottom(aquarium: Aquarium, rowIdx: number): number {
  return aquarium.topRowIdx + aquarium.height - 1 - rowIdx;
}

/** The mark of one aquarium row, or null when the row is empty. */
export function getRowMark(
  aquarium: Aquarium,
  mark: AquariumMark,
  rowFromBottom: number,
): CellMark | null {
  if (rowFromBottom < mark.waterRowCount) return 'water';
  if (rowFromBottom >= aquarium.height - mark.dryRowCount) return 'dry';
  return null;
}

/** The mark of every cell, row-major. null is an empty cell. */
export function getCellMarks(
  puzzle: AquariumGrid,
  marks: readonly AquariumMark[],
): readonly (CellMark | null)[] {
  const aquariums = getAquariums(puzzle);
  return puzzle.aquariumIdxs.map((aquariumIdx, cellIdx) => {
    const aquarium = aquariums[aquariumIdx];
    const mark = marks[aquariumIdx];
    if (aquarium === undefined || mark === undefined) {
      return null;
    }
    const rowIdx = getRowIdx(cellIdx, puzzle.size);
    return getRowMark(aquarium, mark, getRowFromBottom(aquarium, rowIdx));
  });
}

/**
 * The new mark after a tap on one aquarium row.
 * - A row that already has `tapMode`: remove it. Water also goes from the higher rows, X from
 *   the lower rows.
 * - Any other row: place `tapMode`. Water also fills the lower rows, X the higher rows.
 */
export function tapMark(
  aquarium: Aquarium,
  mark: AquariumMark,
  rowFromBottom: number,
  tapMode: CellMark,
): AquariumMark {
  const { height } = aquarium;
  const isRemoval = getRowMark(aquarium, mark, rowFromBottom) === tapMode;
  if (tapMode === 'water') {
    const waterRowCount = isRemoval ? rowFromBottom : rowFromBottom + 1;
    return {
      waterRowCount,
      dryRowCount: Math.min(mark.dryRowCount, height - waterRowCount),
    };
  }
  const dryRowCount = isRemoval
    ? height - rowFromBottom - 1
    : height - rowFromBottom;
  return {
    waterRowCount: Math.min(mark.waterRowCount, height - dryRowCount),
    dryRowCount,
  };
}

/** A wall along one cell edge, in cell units from the top left corner of the board. */
export interface WallSegment {
  readonly startX: number;
  readonly startY: number;
  readonly endX: number;
  readonly endY: number;
}

/** The cell edges between two different aquariums. The outer board edge has no wall. */
export function getWallSegments({
  size,
  aquariumIdxs,
}: AquariumGrid): readonly WallSegment[] {
  return aquariumIdxs.flatMap((aquariumIdx, cellIdx) => {
    const rowIdx = getRowIdx(cellIdx, size);
    const colIdx = getColIdx(cellIdx, size);
    const segments: WallSegment[] = [];
    if (colIdx + 1 < size && aquariumIdxs[cellIdx + 1] !== aquariumIdx) {
      segments.push({
        startX: colIdx + 1,
        startY: rowIdx,
        endX: colIdx + 1,
        endY: rowIdx + 1,
      });
    }
    if (rowIdx + 1 < size && aquariumIdxs[cellIdx + size] !== aquariumIdx) {
      segments.push({
        startX: colIdx,
        startY: rowIdx + 1,
        endX: colIdx + 1,
        endY: rowIdx + 1,
      });
    }
    return segments;
  });
}
