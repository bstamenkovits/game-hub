import {
  getAdjacentIdxs,
  getLineIdxs,
  getTouchingIdxs,
  isFreeCell,
  type Grid,
  type Puzzle,
} from './board';

/**
 * Board checks. They use the rules only, never the solution.
 *
 * The three rules:
 * 1. Each tree pairs with one adjacent tent, and each tent pairs with one adjacent tree.
 * 2. Tents never touch, not even diagonally.
 * 3. Each line has the number of tents of its clue.
 */

/**
 * State of one clue. `'error'`: too many tents, or too few cells left for the missing tents.
 * `'complete'`: the number of tents is correct.
 */
export type ClueState = 'open' | 'complete' | 'error';

function getTentIdxs(values: Grid): readonly number[] {
  return values.flatMap((value, cellIdx) =>
    value === 'tent' ? [cellIdx] : [],
  );
}

export function countTents(values: Grid, line: readonly number[]): number {
  return line.filter((cellIdx) => values[cellIdx] === 'tent').length;
}

function getAdjacentTreeIdxs(
  puzzle: Puzzle,
  cellIdx: number,
): readonly number[] {
  return getAdjacentIdxs(cellIdx, puzzle.size).filter((adjacentIdx) =>
    puzzle.treeIdxs.includes(adjacentIdx),
  );
}

/**
 * Tries to pair `tentIdx` with a tree. Moves other tents to another tree when necessary.
 * Changes `tentByTree` in place. Returns true when the tent has a tree.
 */
function pairTent(
  puzzle: Puzzle,
  tentIdx: number,
  tentByTree: Map<number, number>,
  visitedTreeIdxs: Set<number>,
): boolean {
  for (const treeIdx of getAdjacentTreeIdxs(puzzle, tentIdx)) {
    if (visitedTreeIdxs.has(treeIdx)) {
      continue;
    }
    visitedTreeIdxs.add(treeIdx);
    const otherTentIdx = tentByTree.get(treeIdx);
    if (
      otherTentIdx === undefined ||
      pairTent(puzzle, otherTentIdx, tentByTree, visitedTreeIdxs)
    ) {
      tentByTree.set(treeIdx, tentIdx);
      return true;
    }
  }
  return false;
}

/** A maximum pairing of tents and trees: the tent of each paired tree. */
function createPairing(
  puzzle: Puzzle,
  tentIdxs: readonly number[],
): ReadonlyMap<number, number> {
  const tentByTree = new Map<number, number>();
  for (const tentIdx of tentIdxs) {
    pairTent(puzzle, tentIdx, tentByTree, new Set());
  }
  return tentByTree;
}

/**
 * Tents that compete for too few trees. Starts at the tents without a tree in a maximum
 * pairing. Each tent that holds a tree next to a conflict tent is also in the conflict.
 * The result does not depend on which maximum pairing was found.
 */
function findUnpairableTentIdxs(
  puzzle: Puzzle,
  tentIdxs: readonly number[],
): ReadonlySet<number> {
  const tentByTree = createPairing(puzzle, tentIdxs);
  const pairedTentIdxs = new Set(tentByTree.values());
  const conflictIdxs = new Set(
    tentIdxs.filter((tentIdx) => !pairedTentIdxs.has(tentIdx)),
  );
  // A Set also visits the items that the loop adds.
  for (const tentIdx of conflictIdxs) {
    for (const treeIdx of getAdjacentTreeIdxs(puzzle, tentIdx)) {
      const otherTentIdx = tentByTree.get(treeIdx);
      if (otherTentIdx !== undefined) {
        conflictIdxs.add(otherTentIdx);
      }
    }
  }
  return conflictIdxs;
}

/**
 * Tents that break a rule, ascending: tents that touch a tent, tents without an adjacent
 * tree, and tents that cannot pair 1-to-1 with a tree.
 */
export function findTentBreakIdxs(
  puzzle: Puzzle,
  values: Grid,
): readonly number[] {
  const tentIdxs = getTentIdxs(values);
  const unpairableIdxs = findUnpairableTentIdxs(puzzle, tentIdxs);
  return tentIdxs.filter(
    (tentIdx) =>
      unpairableIdxs.has(tentIdx) ||
      getTouchingIdxs(tentIdx, puzzle.size).some(
        (touchingIdx) => values[touchingIdx] === 'tent',
      ),
  );
}

/** Trees with no adjacent tent and no adjacent free cell, ascending. */
export function findBlockedTreeIdxs(
  puzzle: Puzzle,
  values: Grid,
): readonly number[] {
  return puzzle.treeIdxs.filter((treeIdx) =>
    getAdjacentIdxs(treeIdx, puzzle.size).every(
      (cellIdx) =>
        values[cellIdx] !== 'tent' && !isFreeCell(puzzle, values, cellIdx),
    ),
  );
}

/** The state of each clue, in `getLineIdxs` order. */
export function getClueStates(
  puzzle: Puzzle,
  values: Grid,
): readonly ClueState[] {
  return getLineIdxs(puzzle.size).map((line, lineIdx) => {
    const clue = puzzle.lineCounts[lineIdx] ?? 0;
    const tentCount = countTents(values, line);
    const freeCount = line.filter((cellIdx) =>
      isFreeCell(puzzle, values, cellIdx),
    ).length;
    if (tentCount > clue || tentCount + freeCount < clue) {
      return 'error';
    }
    return tentCount === clue ? 'complete' : 'open';
  });
}

/** True when the tents follow all three rules. Grass marks are not necessary. */
export function isBoardSolved(puzzle: Puzzle, values: Grid): boolean {
  return (
    getTentIdxs(values).length === puzzle.treeIdxs.length &&
    getLineIdxs(puzzle.size).every(
      (line, lineIdx) =>
        countTents(values, line) === puzzle.lineCounts[lineIdx],
    ) &&
    findTentBreakIdxs(puzzle, values).length === 0
  );
}
