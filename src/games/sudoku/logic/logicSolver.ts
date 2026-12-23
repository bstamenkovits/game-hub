import {
  getBoxIdx,
  getColIdx,
  getPeerIdxs,
  getRowIdx,
  type Cell,
  type Digit,
  type Grid,
} from './board';

/**
 * Logic solver. Solves a puzzle with human techniques only, without guessing.
 * Candidates per cell are bitmasks: bit `d` is set when digit `d` (1-9) is a candidate.
 * All techniques are sound. If the solver fills the grid, the puzzle has exactly one solution.
 */

export type Technique =
  | 'nakedSingle'
  | 'hiddenSingle'
  | 'lockedCandidates'
  | 'nakedPair'
  | 'hiddenPair'
  | 'nakedTriple'
  | 'hiddenTriple'
  | 'xWing';

const CELL_COUNT = 81;
const SIZE = 9;
const DIGITS: readonly Digit[] = [1, 2, 3, 4, 5, 6, 7, 8, 9];
/** Bits 1-9 set: all digits. */
const ALL_DIGITS_MASK = 0x3fe;

/** Simplest technique first. The solver always tries the simplest allowed technique. */
const TECHNIQUE_ORDER: readonly Technique[] = [
  'nakedSingle',
  'hiddenSingle',
  'lockedCandidates',
  'nakedPair',
  'hiddenPair',
  'nakedTriple',
  'hiddenTriple',
  'xWing',
];

function createUnitIdxs(getUnitIdx: (cellIdx: number) => number): number[][] {
  const units: number[][] = Array.from({ length: SIZE }, () => []);
  for (let cellIdx = 0; cellIdx < CELL_COUNT; cellIdx++) {
    units[getUnitIdx(cellIdx)]?.push(cellIdx);
  }
  return units;
}

const ROW_UNITS = createUnitIdxs(getRowIdx);
const COL_UNITS = createUnitIdxs(getColIdx);
const BOX_UNITS = createUnitIdxs(getBoxIdx);
const ALL_UNITS: readonly (readonly number[])[] = [
  ...ROW_UNITS,
  ...COL_UNITS,
  ...BOX_UNITS,
];

/**
 * Working data for one `isSolvableByLogic` call. The techniques change it in place.
 * It never leaves `isSolvableByLogic`, so `isSolvableByLogic` stays pure.
 */
interface LogicState {
  readonly cells: Cell[];
  /** Candidate mask per cell. 0 for a filled cell. */
  readonly candidates: number[];
}

function getDigitBit(digit: number): number {
  return 1 << digit;
}

function countBits(mask: number): number {
  let count = 0;
  let remaining = mask;
  while (remaining !== 0) {
    remaining &= remaining - 1;
    count++;
  }
  return count;
}

/** Returns the digit of a mask with exactly one bit set. */
function getSingleDigit(mask: number): Digit {
  return Math.log2(mask) as Digit;
}

/** Returns all combinations of `size` items from `items`, in input order. */
function getCombinations<T>(items: readonly T[], size: number): T[][] {
  if (size === 0) {
    return [[]];
  }
  const combinations: T[][] = [];
  items.forEach((item, itemIdx) => {
    for (const rest of getCombinations(items.slice(itemIdx + 1), size - 1)) {
      combinations.push([item, ...rest]);
    }
  });
  return combinations;
}

function getCandidates(state: LogicState, cellIdx: number): number {
  return state.candidates[cellIdx] ?? 0;
}

/** Removes the bits of `mask` from the candidates of the cell. Returns true if a bit was removed. */
function removeCandidates(
  state: LogicState,
  cellIdx: number,
  mask: number,
): boolean {
  const current = getCandidates(state, cellIdx);
  if ((current & mask) === 0) {
    return false;
  }
  state.candidates[cellIdx] = current & ~mask;
  return true;
}

function placeDigit(state: LogicState, cellIdx: number, digit: Digit): void {
  const bit = getDigitBit(digit);
  state.cells[cellIdx] = digit;
  state.candidates[cellIdx] = 0;
  for (const peerIdx of getPeerIdxs(cellIdx)) {
    removeCandidates(state, peerIdx, bit);
  }
}

/** Builds the working data. Returns null when a digit repeats in a row, column or box. */
function createLogicState(grid: Grid): LogicState | null {
  const state: LogicState = {
    cells: new Array<Cell>(CELL_COUNT).fill(0),
    candidates: new Array<number>(CELL_COUNT).fill(ALL_DIGITS_MASK),
  };
  for (let cellIdx = 0; cellIdx < CELL_COUNT; cellIdx++) {
    const digit = grid[cellIdx] ?? 0;
    if (digit === 0) {
      continue;
    }
    if ((getCandidates(state, cellIdx) & getDigitBit(digit)) === 0) {
      return null;
    }
    placeDigit(state, cellIdx, digit);
  }
  return state;
}

function isFilled(state: LogicState): boolean {
  return !state.cells.includes(0);
}

/** True when an empty cell has no candidates left. */
function hasContradiction(state: LogicState): boolean {
  return state.cells.some(
    (cell, cellIdx) => cell === 0 && getCandidates(state, cellIdx) === 0,
  );
}

function getEmptyCellIdxs(
  state: LogicState,
  unit: readonly number[],
): number[] {
  return unit.filter((cellIdx) => state.cells[cellIdx] === 0);
}

/** Cells of the unit that have `digit` as a candidate. */
function getDigitCellIdxs(
  state: LogicState,
  unit: readonly number[],
  digit: Digit,
): number[] {
  const bit = getDigitBit(digit);
  return unit.filter((cellIdx) => (getCandidates(state, cellIdx) & bit) !== 0);
}

/** Removes `mask` from every cell of the unit that is not in `keepIdxs`. */
function removeFromUnitExcept(
  state: LogicState,
  unit: readonly number[],
  keepIdxs: readonly number[],
  mask: number,
): boolean {
  let hasProgress = false;
  for (const cellIdx of unit) {
    if (!keepIdxs.includes(cellIdx)) {
      hasProgress = removeCandidates(state, cellIdx, mask) || hasProgress;
    }
  }
  return hasProgress;
}

/** A cell with one candidate gets that digit. */
function applyNakedSingle(state: LogicState): boolean {
  for (let cellIdx = 0; cellIdx < CELL_COUNT; cellIdx++) {
    const mask = getCandidates(state, cellIdx);
    if (state.cells[cellIdx] === 0 && countBits(mask) === 1) {
      placeDigit(state, cellIdx, getSingleDigit(mask));
      return true;
    }
  }
  return false;
}

/** A digit that fits in only one cell of a unit goes in that cell. */
function applyHiddenSingle(state: LogicState): boolean {
  for (const unit of ALL_UNITS) {
    for (const digit of DIGITS) {
      const digitCellIdxs = getDigitCellIdxs(state, unit, digit);
      const [onlyCellIdx] = digitCellIdxs;
      if (digitCellIdxs.length === 1 && onlyCellIdx !== undefined) {
        placeDigit(state, onlyCellIdx, digit);
        return true;
      }
    }
  }
  return false;
}

/**
 * Pointing: a digit in a box fits only in one row or column, so remove it from the rest
 * of that row or column. Claiming: a digit in a row or column fits only in one box, so
 * remove it from the rest of that box.
 */
function applyLockedCandidates(state: LogicState): boolean {
  let hasProgress = false;
  for (const digit of DIGITS) {
    const bit = getDigitBit(digit);
    for (const box of BOX_UNITS) {
      const digitCellIdxs = getDigitCellIdxs(state, box, digit);
      const [firstIdx] = digitCellIdxs;
      if (firstIdx === undefined) {
        continue;
      }
      const rowIdx = getRowIdx(firstIdx);
      const colIdx = getColIdx(firstIdx);
      if (digitCellIdxs.every((cellIdx) => getRowIdx(cellIdx) === rowIdx)) {
        const row = ROW_UNITS[rowIdx] ?? [];
        hasProgress = removeFromUnitExcept(state, row, box, bit) || hasProgress;
      }
      if (digitCellIdxs.every((cellIdx) => getColIdx(cellIdx) === colIdx)) {
        const col = COL_UNITS[colIdx] ?? [];
        hasProgress = removeFromUnitExcept(state, col, box, bit) || hasProgress;
      }
    }
    for (const line of [...ROW_UNITS, ...COL_UNITS]) {
      const digitCellIdxs = getDigitCellIdxs(state, line, digit);
      const [firstIdx] = digitCellIdxs;
      if (firstIdx === undefined) {
        continue;
      }
      const boxIdx = getBoxIdx(firstIdx);
      if (digitCellIdxs.every((cellIdx) => getBoxIdx(cellIdx) === boxIdx)) {
        const box = BOX_UNITS[boxIdx] ?? [];
        hasProgress =
          removeFromUnitExcept(state, box, line, bit) || hasProgress;
      }
    }
  }
  return hasProgress;
}

/**
 * `size` cells of a unit hold only `size` candidates together.
 * Remove those candidates from the other cells of the unit.
 */
function applyNakedSubset(state: LogicState, size: number): boolean {
  let hasProgress = false;
  for (const unit of ALL_UNITS) {
    const emptyCellIdxs = getEmptyCellIdxs(state, unit).filter(
      (cellIdx) => countBits(getCandidates(state, cellIdx)) <= size,
    );
    for (const subsetIdxs of getCombinations(emptyCellIdxs, size)) {
      const unionMask = subsetIdxs.reduce(
        (mask, cellIdx) => mask | getCandidates(state, cellIdx),
        0,
      );
      if (countBits(unionMask) === size) {
        hasProgress =
          removeFromUnitExcept(state, unit, subsetIdxs, unionMask) ||
          hasProgress;
      }
    }
  }
  return hasProgress;
}

/**
 * `size` digits of a unit fit only in the same `size` cells.
 * Remove all other candidates from those cells.
 */
function applyHiddenSubset(state: LogicState, size: number): boolean {
  let hasProgress = false;
  for (const unit of ALL_UNITS) {
    const openDigits = DIGITS.filter(
      (digit) => getDigitCellIdxs(state, unit, digit).length > 0,
    );
    for (const subsetDigits of getCombinations(openDigits, size)) {
      const subsetMask = subsetDigits.reduce(
        (mask, digit) => mask | getDigitBit(digit),
        0,
      );
      const subsetCellIdxs = unit.filter(
        (cellIdx) => (getCandidates(state, cellIdx) & subsetMask) !== 0,
      );
      if (subsetCellIdxs.length === size) {
        for (const cellIdx of subsetCellIdxs) {
          hasProgress =
            removeCandidates(state, cellIdx, ~subsetMask & ALL_DIGITS_MASK) ||
            hasProgress;
        }
      }
    }
  }
  return hasProgress;
}

/**
 * A digit fits in exactly the same two positions in two parallel lines.
 * Remove it from those positions in the other lines.
 */
function applyXWingForLines(
  state: LogicState,
  lines: readonly (readonly number[])[],
  crossLines: readonly (readonly number[])[],
  digit: Digit,
): boolean {
  const bit = getDigitBit(digit);
  let hasProgress = false;
  const positionLists = lines.map((line) =>
    line.flatMap((cellIdx, positionIdx) =>
      (getCandidates(state, cellIdx) & bit) !== 0 ? [positionIdx] : [],
    ),
  );
  for (const [firstLineIdx, secondLineIdx] of getCombinations(
    lines.map((_, lineIdx) => lineIdx),
    2,
  )) {
    if (firstLineIdx === undefined || secondLineIdx === undefined) {
      continue;
    }
    const firstPositions = positionLists[firstLineIdx] ?? [];
    const secondPositions = positionLists[secondLineIdx] ?? [];
    if (
      firstPositions.length !== 2 ||
      firstPositions.join() !== secondPositions.join()
    ) {
      continue;
    }
    const keepIdxs = [
      ...(lines[firstLineIdx] ?? []),
      ...(lines[secondLineIdx] ?? []),
    ];
    for (const positionIdx of firstPositions) {
      const crossLine = crossLines[positionIdx] ?? [];
      hasProgress =
        removeFromUnitExcept(state, crossLine, keepIdxs, bit) || hasProgress;
    }
  }
  return hasProgress;
}

function applyXWing(state: LogicState): boolean {
  let hasProgress = false;
  for (const digit of DIGITS) {
    hasProgress =
      applyXWingForLines(state, ROW_UNITS, COL_UNITS, digit) || hasProgress;
    hasProgress =
      applyXWingForLines(state, COL_UNITS, ROW_UNITS, digit) || hasProgress;
  }
  return hasProgress;
}

function applyTechnique(state: LogicState, technique: Technique): boolean {
  switch (technique) {
    case 'nakedSingle':
      return applyNakedSingle(state);
    case 'hiddenSingle':
      return applyHiddenSingle(state);
    case 'lockedCandidates':
      return applyLockedCandidates(state);
    case 'nakedPair':
      return applyNakedSubset(state, 2);
    case 'hiddenPair':
      return applyHiddenSubset(state, 2);
    case 'nakedTriple':
      return applyNakedSubset(state, 3);
    case 'hiddenTriple':
      return applyHiddenSubset(state, 3);
    case 'xWing':
      return applyXWing(state);
  }
}

/**
 * True when `techniques` alone fill every empty cell of `grid`, without guessing.
 * A true result means the puzzle has exactly one solution.
 * Returns false for an invalid grid (wrong length or a repeated digit in a row,
 * column or box). Does not mutate `grid`.
 */
export function isSolvableByLogic(
  grid: Grid,
  techniques: readonly Technique[],
): boolean {
  if (grid.length !== CELL_COUNT) {
    return false;
  }
  const state = createLogicState(grid);
  if (state === null) {
    return false;
  }
  const orderedTechniques = TECHNIQUE_ORDER.filter((technique) =>
    techniques.includes(technique),
  );
  while (!isFilled(state)) {
    if (hasContradiction(state)) {
      return false;
    }
    const hasProgress = orderedTechniques.some((technique) =>
      applyTechnique(state, technique),
    );
    if (!hasProgress) {
      return false;
    }
  }
  return true;
}
