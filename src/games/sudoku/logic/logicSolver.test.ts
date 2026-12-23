import { describe, expect, it } from 'vitest';
import type { Cell, Grid } from './board';
import { LEVEL_TECHNIQUES } from './generate';
import { isSolvableByLogic } from './logicSolver';

function parseGrid(text: string): Grid {
  return text
    .replace(/\s/g, '')
    .split('')
    .map((char) => (char === '.' ? 0 : Number(char)) as Cell);
}

// Solvable with naked and hidden singles.
const SINGLES_PUZZLE = parseGrid(`
  53..7....
  6..195...
  .98....6.
  8...6...3
  4..8.3..1
  7...2...6
  .6....28.
  ...419..5
  ....8..79
`);

// Generated Medium puzzle (seed 58). Singles alone do not solve it.
const MEDIUM_PUZZLE = parseGrid(`
  83912...4
  71.46..3.
  ..4.....7
  ...2.....
  ..76.5921
  26.......
  .....4.1.
  ...3125.9
  ..3.5.7..
`);

// Generated Hard puzzle (seed 67). The Medium techniques alone do not solve it.
const HARD_PUZZLE = parseGrid(`
  6.93.27..
  3.7.5....
  .8...73..
  9.4.....5
  ...7.....
  5..63.2..
  ...2.....
  ..214....
  ..6...4.9
`);

// Known puzzle with one solution that needs techniques beyond X-Wing.
const EXPERT_PUZZLE = parseGrid(`
  8........
  ..36.....
  .7..9.2..
  .5...7...
  ....457..
  ...1...3.
  ..1....68
  ..85...1.
  .9....4..
`);

describe('isSolvableByLogic', () => {
  it('solves a puzzle with singles', () => {
    expect(isSolvableByLogic(SINGLES_PUZZLE, LEVEL_TECHNIQUES.easy)).toBe(true);
  });

  it('needs the Medium techniques for the Medium puzzle', () => {
    expect(isSolvableByLogic(MEDIUM_PUZZLE, LEVEL_TECHNIQUES.easy)).toBe(false);
    expect(isSolvableByLogic(MEDIUM_PUZZLE, LEVEL_TECHNIQUES.medium)).toBe(
      true,
    );
  });

  it('needs the Hard techniques for the Hard puzzle', () => {
    expect(isSolvableByLogic(HARD_PUZZLE, LEVEL_TECHNIQUES.medium)).toBe(false);
    expect(isSolvableByLogic(HARD_PUZZLE, LEVEL_TECHNIQUES.hard)).toBe(true);
  });

  it('does not guess', () => {
    expect(isSolvableByLogic(EXPERT_PUZZLE, LEVEL_TECHNIQUES.hard)).toBe(false);
  });

  it('returns false for a puzzle with more than one solution', () => {
    const emptyGrid: Grid = new Array<Cell>(81).fill(0);

    expect(isSolvableByLogic(emptyGrid, LEVEL_TECHNIQUES.hard)).toBe(false);
  });

  it('returns false for a repeated digit', () => {
    const conflictGrid = SINGLES_PUZZLE.map((cell, cellIdx) =>
      cellIdx === 2 ? 5 : cell,
    );

    expect(isSolvableByLogic(conflictGrid, LEVEL_TECHNIQUES.hard)).toBe(false);
  });

  it('returns false for a wrong length', () => {
    expect(
      isSolvableByLogic(SINGLES_PUZZLE.slice(1), LEVEL_TECHNIQUES.hard),
    ).toBe(false);
  });

  it('returns false with no techniques', () => {
    expect(isSolvableByLogic(SINGLES_PUZZLE, [])).toBe(false);
  });

  it('does not mutate the grid', () => {
    const copy = [...SINGLES_PUZZLE];
    isSolvableByLogic(SINGLES_PUZZLE, LEVEL_TECHNIQUES.easy);

    expect(SINGLES_PUZZLE).toEqual(copy);
  });
});
