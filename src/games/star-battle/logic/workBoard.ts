import {
  getCellCount,
  getColIdx,
  getRowIdx,
  getTouchingIdxs,
  getUnitIdxs,
  type RegionMap,
  type Size,
  type StarCount,
} from './board';

/**
 * Mutable work board for the solvers. A cell set is a bit mask: `WORD_COUNT` words of
 * 32 cells. Masks make the set operations of the generator fast.
 * Only the solvers change a work board. It never goes into the game state.
 */

/** 5 words hold 160 cells. The largest board has 144. */
export const WORD_COUNT = 5;

export type Mask = Int32Array;

export interface WorkPuzzle {
  readonly size: Size;
  readonly starCount: StarCount;
  /** null: the puzzle has only rows and columns. */
  readonly regions: RegionMap | null;
}

export interface SolverTables {
  readonly size: Size;
  readonly regions: RegionMap | null;
  /** The cells of each unit: rows, columns, regions. */
  readonly unitMasks: readonly Mask[];
  /** The cells that touch each cell. */
  readonly touchingMasks: readonly Mask[];
}

export interface WorkBoard {
  /** Cells that are not a star and not excluded. */
  readonly open: Mask;
  readonly stars: Mask;
  /** Missing stars of each unit. */
  readonly missing: Int8Array;
}

export function createMask(cellIdxs: readonly number[]): Mask {
  const mask = new Int32Array(WORD_COUNT);
  for (const cellIdx of cellIdxs) {
    addToMask(mask, cellIdx);
  }
  return mask;
}

export function addToMask(mask: Mask, cellIdx: number): void {
  const wordIdx = cellIdx >> 5;
  mask[wordIdx] = (mask[wordIdx] ?? 0) | (1 << (cellIdx & 31));
}

export function hasCell(mask: Mask, cellIdx: number): boolean {
  return ((mask[cellIdx >> 5] ?? 0) & (1 << (cellIdx & 31))) !== 0;
}

export function isMaskEmpty(mask: Mask): boolean {
  for (let i = 0; i < WORD_COUNT; i++) {
    if (mask[i] !== 0) return false;
  }
  return true;
}

function countWordBits(word: number): number {
  let bits = word - ((word >>> 1) & 0x55555555);
  bits = (bits & 0x33333333) + ((bits >>> 2) & 0x33333333);
  return Math.imul((bits + (bits >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24;
}

/** Number of cells in both masks. */
export function countCommonCells(first: Mask, second: Mask): number {
  let count = 0;
  for (let i = 0; i < WORD_COUNT; i++) {
    const word = (first[i] ?? 0) & (second[i] ?? 0);
    if (word !== 0) count += countWordBits(word);
  }
  return count;
}

export function hasCommonCell(first: Mask, second: Mask): boolean {
  for (let i = 0; i < WORD_COUNT; i++) {
    if (((first[i] ?? 0) & (second[i] ?? 0)) !== 0) return true;
  }
  return false;
}

/** The cells in both masks, as a new mask. */
export function getCommonCells(first: Mask, second: Mask): Mask {
  const mask = new Int32Array(WORD_COUNT);
  for (let i = 0; i < WORD_COUNT; i++) {
    mask[i] = (first[i] ?? 0) & (second[i] ?? 0);
  }
  return mask;
}

/** Cell indices in a mask, ascending. */
export function toCellIdxs(mask: Mask): number[] {
  const cellIdxs: number[] = [];
  for (let i = 0; i < WORD_COUNT; i++) {
    let word = mask[i] ?? 0;
    while (word !== 0) {
      const lowBit = word & -word;
      cellIdxs.push(i * 32 + 31 - Math.clz32(lowBit));
      word ^= lowBit;
    }
  }
  return cellIdxs;
}

const TOUCHING_MASKS = new Map<Size, readonly Mask[]>();

function getTouchingMasks(size: Size): readonly Mask[] {
  let masks = TOUCHING_MASKS.get(size);
  if (masks === undefined) {
    masks = Array.from({ length: getCellCount(size) }, (_, cellIdx) =>
      createMask(getTouchingIdxs(cellIdx, size)),
    );
    TOUCHING_MASKS.set(size, masks);
  }
  return masks;
}

export function createSolverTables(
  size: Size,
  regions: RegionMap | null,
): SolverTables {
  const unitIdxs = getUnitIdxs(
    size,
    regions ?? new Array<number>(getCellCount(size)).fill(0),
  );
  return {
    size,
    regions,
    unitMasks: unitIdxs
      .slice(0, regions === null ? 2 * size : 3 * size)
      .map(createMask),
    touchingMasks: getTouchingMasks(size),
  };
}

/** Creates a work board with every cell open. */
export function createWorkBoard(size: Size, starCount: StarCount): WorkBoard {
  return {
    open: createMask(Array.from({ length: getCellCount(size) }, (_, i) => i)),
    stars: new Int32Array(WORD_COUNT),
    missing: new Int8Array(3 * size).fill(starCount),
  };
}

export function copyWorkBoard(work: WorkBoard): WorkBoard {
  return {
    open: work.open.slice(),
    stars: work.stars.slice(),
    missing: work.missing.slice(),
  };
}

/** Puts a star in an open cell. Does not exclude the cells around it. */
export function placeStar(
  tables: SolverTables,
  work: WorkBoard,
  cellIdx: number,
): void {
  const { size, regions } = tables;
  addToMask(work.stars, cellIdx);
  const wordIdx = cellIdx >> 5;
  work.open[wordIdx] = (work.open[wordIdx] ?? 0) & ~(1 << (cellIdx & 31));
  const rowUnitIdx = getRowIdx(cellIdx, size);
  const colUnitIdx = size + getColIdx(cellIdx, size);
  const regionUnitIdx = 2 * size + (regions?.[cellIdx] ?? 0);
  for (const unitIdx of [rowUnitIdx, colUnitIdx, regionUnitIdx]) {
    work.missing[unitIdx] = (work.missing[unitIdx] ?? 0) - 1;
  }
}

/** Removes the cells of `mask` from the open cells. */
export function excludeCells(work: WorkBoard, mask: Mask): void {
  for (let i = 0; i < WORD_COUNT; i++) {
    work.open[i] = (work.open[i] ?? 0) & ~(mask[i] ?? 0);
  }
}
