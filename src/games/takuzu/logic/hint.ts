import {
  getLineIdxs,
  getOtherTile,
  type Cell,
  type Grid,
  type Size,
  type Tile,
} from './board';
import { isBoardSolved } from './checks';
import { TECHNIQUE_ORDER, type Technique } from './logicSolver';

/**
 * Hints. A hint shows one cell and why it must hold its tile.
 * `getHint` works on the merged board (givens plus player values) and on the solution.
 * The caller solves the givens with `solveByLogic`. The game state does not hold the solution.
 *
 * Order of checks:
 * 1. The first player tile (row-major) that differs from the solution.
 * 2. The simplest technique in `TECHNIQUE_ORDER` that finds a cell. Lines in `getLineIdxs`
 *    order (rows, then columns), then the first cell in the line.
 * 3. Fallback: the first empty cell (row-major), with its tile from the solution.
 */

export type Hint =
  | {
      readonly kind: 'deduction';
      readonly technique: Technique;
      readonly cellIdx: number;
      readonly tile: Tile;
      readonly reasonIdxs: readonly number[];
      readonly text: string;
    }
  | {
      readonly kind: 'wrongTile';
      readonly cellIdx: number;
      readonly text: string;
    }
  | {
      readonly kind: 'fallback';
      readonly cellIdx: number;
      readonly tile: Tile;
      readonly text: string;
    }
  | { readonly kind: 'unavailable'; readonly text: string };

/** A cell found by one technique. */
export interface Deduction {
  readonly cellIdx: number;
  readonly tile: Tile;
  readonly reasonIdxs: readonly number[];
  readonly text: string;
}

/** Shown when the givens cannot be solved by logic, so no solution is known. */
export const NO_HINT_TEXT = 'No hint available.';

const TILES: readonly Tile[] = ['blue', 'green'];

/** Spoken names match the symbols: 'blue' is a ring, 'green' is a dot. */
const TILE_NAMES = { blue: 'ring', green: 'dot' } as const;

interface LineContext {
  readonly board: Grid;
  readonly line: readonly number[];
  readonly lineIdx: number;
  readonly size: Size;
  readonly lineIdxs: readonly (readonly number[])[];
}

type PositionFinder = (
  context: LineContext,
  position: number,
) => Deduction | null;

function getCell(board: Grid, cellIdx: number | undefined): Cell {
  return cellIdx === undefined ? null : (board[cellIdx] ?? null);
}

function getLineCell(context: LineContext, position: number): Cell {
  return getCell(context.board, context.line[position]);
}

function getTileName(tile: Tile): string {
  return TILE_NAMES[tile];
}

/** "Row 3" or "Column 3". Lines count from 1. */
function getLineName(lineIdx: number, size: Size): string {
  return lineIdx < size
    ? `Row ${String(lineIdx + 1)}`
    : `Column ${String(lineIdx - size + 1)}`;
}

function countTile(context: LineContext, tile: Tile): number {
  return context.line.filter((cellIdx) => context.board[cellIdx] === tile)
    .length;
}

function getPositionIdxs(
  context: LineContext,
  positions: readonly number[],
): number[] {
  return positions.flatMap((position) => {
    const cellIdx = context.line[position];
    return cellIdx === undefined ? [] : [cellIdx];
  });
}

function createDeduction(
  context: LineContext,
  position: number,
  tile: Tile,
  reasonPositions: readonly number[],
  text: string,
): Deduction | null {
  const cellIdx = context.line[position];
  if (cellIdx === undefined) {
    return null;
  }
  return {
    cellIdx,
    tile,
    reasonIdxs: getPositionIdxs(context, reasonPositions),
    text,
  };
}

function createPairText(reasonTile: Tile): string {
  const reasonName = getTileName(reasonTile);
  const targetName = getTileName(getOtherTile(reasonTile));
  return `Two ${reasonName}s are next to each other. A third ${reasonName} makes three in a row, so this cell is a ${targetName}.`;
}

function findPair(context: LineContext, position: number): Deduction | null {
  for (const [firstOffset, secondOffset] of [
    [-2, -1],
    [1, 2],
  ] as const) {
    const firstCell = getLineCell(context, position + firstOffset);
    if (
      firstCell !== null &&
      getLineCell(context, position + secondOffset) === firstCell
    ) {
      return createDeduction(
        context,
        position,
        getOtherTile(firstCell),
        [position + firstOffset, position + secondOffset],
        createPairText(firstCell),
      );
    }
  }
  return null;
}

function findSandwich(
  context: LineContext,
  position: number,
): Deduction | null {
  const leftCell = getLineCell(context, position - 1);
  if (leftCell === null || getLineCell(context, position + 1) !== leftCell) {
    return null;
  }
  const reasonName = getTileName(leftCell);
  const targetName = getTileName(getOtherTile(leftCell));
  return createDeduction(
    context,
    position,
    getOtherTile(leftCell),
    [position - 1, position + 1],
    `This cell is between two ${reasonName}s. A ${reasonName} makes three in a row, so this cell is a ${targetName}.`,
  );
}

function findCount(context: LineContext, position: number): Deduction | null {
  const half = context.size / 2;
  for (const reasonTile of TILES) {
    if (countTile(context, reasonTile) !== half) {
      continue;
    }
    const reasonPositions = context.line.flatMap((cellIdx, linePosition) =>
      context.board[cellIdx] === reasonTile ? [linePosition] : [],
    );
    const lineName = getLineName(context.lineIdx, context.size);
    const reasonName = getTileName(reasonTile);
    const targetName = getTileName(getOtherTile(reasonTile));
    return createDeduction(
      context,
      position,
      getOtherTile(reasonTile),
      reasonPositions,
      `${lineName} already has ${String(half)} ${reasonName}s. So this cell is a ${targetName}.`,
    );
  }
  return null;
}

/** Line positions of the first run of three `tile` in `lineCells`, or null. */
function findRunOfThree(
  lineCells: readonly Cell[],
  tile: Tile,
): number[] | null {
  for (let i = 0; i + 2 < lineCells.length; i++) {
    if (
      lineCells[i] === tile &&
      lineCells[i + 1] === tile &&
      lineCells[i + 2] === tile
    ) {
      return [i, i + 1, i + 2];
    }
  }
  return null;
}

function findAdvancedCount(
  context: LineContext,
  position: number,
): Deduction | null {
  const half = context.size / 2;
  const lineCells = context.line.map((cellIdx) =>
    getCell(context.board, cellIdx),
  );
  const emptyCount = lineCells.filter((cell) => cell === null).length;
  if (emptyCount < 2) {
    return null;
  }
  for (const neededTile of TILES) {
    if (countTile(context, neededTile) !== half - 1) {
      continue;
    }
    const otherTile = getOtherTile(neededTile);
    const trialCells = lineCells.map((cell, trialPosition): Cell => {
      if (cell !== null) return cell;
      return trialPosition === position ? neededTile : otherTile;
    });
    const runPositions = findRunOfThree(trialCells, otherTile);
    if (runPositions === null) {
      continue;
    }
    const lineName = getLineName(context.lineIdx, context.size);
    const neededName = getTileName(neededTile);
    const otherName = getTileName(otherTile);
    return createDeduction(
      context,
      position,
      otherTile,
      runPositions,
      `${lineName} needs one more ${neededName}. A ${neededName} here makes all other empty cells ${otherName}s, which gives three ${otherName}s in a row. So this cell is a ${otherName}.`,
    );
  }
  return null;
}

function isLineFull(board: Grid, line: readonly number[]): boolean {
  return line.every((cellIdx) => board[cellIdx] !== null);
}

function findUniqueLines(
  context: LineContext,
  position: number,
): Deduction | null {
  const half = context.size / 2;
  const lineCells = context.line.map((cellIdx) =>
    getCell(context.board, cellIdx),
  );
  if (
    countTile(context, 'blue') !== half - 1 ||
    countTile(context, 'green') !== half - 1
  ) {
    return null;
  }
  const firstEmpty = lineCells.indexOf(null);
  const secondEmpty = lineCells.indexOf(null, firstEmpty + 1);
  // Only the first empty cell is the hint target.
  if (position !== firstEmpty || secondEmpty === -1) {
    return null;
  }
  const isRowLine = context.lineIdx < context.size;
  const directionStart = isRowLine ? 0 : context.size;
  const fullLineIdxs = Array.from(
    { length: context.size },
    (_, offset) => directionStart + offset,
  ).filter((otherLineIdx) => {
    const otherLine = context.lineIdxs[otherLineIdx];
    return (
      otherLineIdx !== context.lineIdx &&
      otherLine !== undefined &&
      isLineFull(context.board, otherLine)
    );
  });
  const findEqualLineIdx = (firstTile: Tile): number | undefined =>
    fullLineIdxs.find((otherLineIdx) => {
      const otherLine = context.lineIdxs[otherLineIdx] ?? [];
      return otherLine.every((cellIdx, linePosition) => {
        let trialCell = lineCells[linePosition] ?? null;
        if (linePosition === firstEmpty) trialCell = firstTile;
        if (linePosition === secondEmpty) trialCell = getOtherTile(firstTile);
        return context.board[cellIdx] === trialCell;
      });
    });
  const blueEqualLineIdx = findEqualLineIdx('blue');
  const greenEqualLineIdx = findEqualLineIdx('green');
  if ((blueEqualLineIdx === undefined) === (greenEqualLineIdx === undefined)) {
    return null;
  }
  const blockedTile: Tile = blueEqualLineIdx === undefined ? 'green' : 'blue';
  const equalLineIdx = blueEqualLineIdx ?? greenEqualLineIdx ?? -1;
  const equalLine = context.lineIdxs[equalLineIdx] ?? [];
  const lineName = getLineName(context.lineIdx, context.size);
  const equalLineName = getLineName(equalLineIdx, context.size);
  const blockedName = getTileName(blockedTile);
  const targetName = getTileName(getOtherTile(blockedTile));
  const cellIdx = context.line[position];
  if (cellIdx === undefined) {
    return null;
  }
  return {
    cellIdx,
    tile: getOtherTile(blockedTile),
    reasonIdxs: [...equalLine],
    text: `${lineName} needs one ring and one dot. A ${blockedName} here makes ${lineName.toLowerCase()} equal to ${equalLineName.toLowerCase()}. So this cell is a ${targetName}.`,
  };
}

const POSITION_FINDERS: Record<Technique, PositionFinder> = {
  pair: findPair,
  sandwich: findSandwich,
  count: findCount,
  advancedCount: findAdvancedCount,
  uniqueLines: findUniqueLines,
};

/** Index of the first player tile (row-major) that differs from the solution, or -1. */
export function findWrongTileIdx(board: Grid, solution: Grid): number {
  return board.findIndex(
    (cell, cellIdx) => cell !== null && cell !== solution[cellIdx],
  );
}

/** The first cell that `technique` finds, or null. Lines in order, then cells in order. */
export function findDeduction(
  board: Grid,
  size: Size,
  technique: Technique,
): Deduction | null {
  const lineIdxs = getLineIdxs(size);
  const findAtPosition = POSITION_FINDERS[technique];
  for (const [lineIdx, line] of lineIdxs.entries()) {
    const context: LineContext = { board, line, lineIdx, size, lineIdxs };
    for (const [position, cellIdx] of line.entries()) {
      if (board[cellIdx] !== null) {
        continue;
      }
      const deduction = findAtPosition(context, position);
      if (deduction !== null) {
        return deduction;
      }
    }
  }
  return null;
}

/**
 * The hint for `board`. `solution` is null when the givens cannot be solved by logic.
 * Returns null only when the board is solved. Does not change its inputs.
 */
export function getHint(
  board: Grid,
  solution: Grid | null,
  size: Size,
): Hint | null {
  if (isBoardSolved(board, size)) {
    return null;
  }
  if (solution === null) {
    return { kind: 'unavailable', text: NO_HINT_TEXT };
  }

  const wrongTileIdx = findWrongTileIdx(board, solution);
  const wrongTile = board[wrongTileIdx];
  if (wrongTile !== undefined && wrongTile !== null) {
    return {
      kind: 'wrongTile',
      cellIdx: wrongTileIdx,
      text: `This ${getTileName(wrongTile)} is wrong.`,
    };
  }

  for (const technique of TECHNIQUE_ORDER) {
    const deduction = findDeduction(board, size, technique);
    if (deduction !== null) {
      return { kind: 'deduction', technique, ...deduction };
    }
  }

  const emptyIdx = board.indexOf(null);
  const solutionTile = solution[emptyIdx];
  if (solutionTile === undefined || solutionTile === null) {
    return { kind: 'unavailable', text: NO_HINT_TEXT };
  }
  return {
    kind: 'fallback',
    cellIdx: emptyIdx,
    tile: solutionTile,
    text: `No simple step found. This cell must be a ${getTileName(solutionTile)}.`,
  };
}
