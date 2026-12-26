import {
  getCellCount,
  getColIdx,
  getNeighborIdxs,
  getRowIdx,
  type Puzzle,
  type Size,
} from './board';

/**
 * Aquariums and cell marks.
 *
 * Water settles, so the water of a solved aquarium is always its lowest rows. The water level
 * is the number of rows with water, from 0 to the aquarium height. The player marks single
 * cells, so the marks can break this rule. See `checks.ts`.
 */

/** 'dry' is a cell without water. It shows as a cross. */
export type CellMark = 'water' | 'dry';

/** The mark of every cell, row-major. null is an empty cell. */
export type CellMarks = readonly (CellMark | null)[];

export interface Aquarium {
  /** Board row of the highest cells. */
  readonly topRowIdx: number;
  /** Number of board rows. An aquarium is connected, so its rows have no gaps. */
  readonly height: number;
  /** Cells in row-major order. */
  readonly cellIdxs: readonly number[];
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

export function createEmptyCellMarks(size: Size): CellMarks {
  return new Array<CellMark | null>(getCellCount(size)).fill(null);
}

/** Row of a board row inside its aquarium. 0 is the bottom row. */
export function getRowFromBottom(aquarium: Aquarium, rowIdx: number): number {
  return aquarium.topRowIdx + aquarium.height - 1 - rowIdx;
}

/** The marks of a full board with these water levels, one per aquarium. */
export function createLevelMarks(
  grid: AquariumGrid,
  waterLevels: readonly number[],
): readonly CellMark[] {
  const aquariums = getAquariums(grid);
  return grid.aquariumIdxs.map((aquariumIdx, cellIdx) => {
    const aquarium = aquariums[aquariumIdx];
    const waterLevel = waterLevels[aquariumIdx] ?? 0;
    return aquarium !== undefined &&
      getRowFromBottom(aquarium, getRowIdx(cellIdx, grid.size)) < waterLevel
      ? 'water'
      : 'dry';
  });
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
