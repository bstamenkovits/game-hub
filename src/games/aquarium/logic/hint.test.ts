import { describe, expect, it } from 'vitest';
import {
  createEmptyCellMarks,
  createLevelMarks,
  type CellMarks,
} from './aquariums';
import { SIZES, type Puzzle } from './board';
import { isBoardSolved } from './checks';
import { LEVELS, generatePuzzle } from './generate';
import { NO_HINT_TEXT, getHint } from './hint';
import { getNextRandom } from './rng';

/** One letter per cell: `a` is aquarium 0, `b` is aquarium 1. Whitespace is ignored. */
function parseAquariumIdxs(text: string): readonly number[] {
  return text
    .replace(/\s/g, '')
    .split('')
    .map((char) => char.charCodeAt(0) - 'a'.charCodeAt(0));
}

/** Freezes the value deeply, so any mutation throws. */
function freezeDeep<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach((child: unknown) => {
      freezeDeep(child);
    });
    Object.freeze(value);
  }
  return value;
}

/** Each row has two parts of 3 cells. Each column has parts of 1, 2 and 3 cells. */
const PAIR_IDXS = parseAquariumIdxs(`
  aaaddd
  bbbeee
  bbbeee
  cccfff
  cccfff
  cccfff
`);

/** 8x8. Row 1 has parts of 3, 3 and 2 cells. With clues of 4, all other lines are open. */
const UNEVEN_IDXS = parseAquariumIdxs(
  'aaabbbcc' + 'ddddeeee'.repeat(3) + 'ffffgggg'.repeat(4),
);

const EMPTY_MARKS = createEmptyCellMarks(6);

/** All clues are 3, except those in `lineClues`. */
function createPuzzle(
  aquariumIdxs: readonly number[],
  lineClues: Readonly<Record<number, number>>,
): Puzzle {
  return {
    size: 6,
    aquariumIdxs,
    clues: Array.from({ length: 12 }, (_, lineIdx) => lineClues[lineIdx] ?? 3),
  };
}

/** The solution here only has to agree with the water marks, so full aquariums are sufficient. */
function getDeduction(puzzle: Puzzle, cellMarks: CellMarks = EMPTY_MARKS) {
  const solution = puzzle.aquariumIdxs.map(() =>
    cellMarks.includes('water') ? puzzle.size : 0,
  );
  const hint = getHint(puzzle, cellMarks, solution);
  if (hint?.kind !== 'deduction') throw new Error('Expected a deduction');
  return hint;
}

describe('getHint: texts, targets and line', () => {
  it('finishLine, X, row', () => {
    expect(getDeduction(createPuzzle(PAIR_IDXS, { 0: 0 }))).toEqual({
      kind: 'deduction',
      cellMark: 'dry',
      targetIdxs: [0, 1, 2],
      lineIdx: 0,
      text: 'Row 1 already has its 0 water cells. So these cells are X.',
    });
  });

  it('targets only the open rows, not the water rows', () => {
    const cellMarks = EMPTY_MARKS.map((_, cellIdx) =>
      cellIdx < 3 || (cellIdx >= 12 && cellIdx < 15) ? 'water' : null,
    );
    // Column 1 needs all cells. b (rows 2 and 3) already has water in row 3.
    const puzzle = createPuzzle(PAIR_IDXS, { 0: 4, 2: 4, 6: 6 });

    expect(getDeduction(puzzle, cellMarks)).toMatchObject({
      cellMark: 'water',
      targetIdxs: [6, 7, 8],
      lineIdx: 6,
    });
  });

  it('finishLine, water, column', () => {
    expect(getDeduction(createPuzzle(PAIR_IDXS, { 6: 6 }))).toEqual({
      kind: 'deduction',
      cellMark: 'water',
      targetIdxs: [0, 1, 2],
      lineIdx: 6,
      text: 'Column 1 needs all its open cells to reach 6. So these cells are water.',
    });
  });

  it('lineLimit, X, column: only the rows above the limit', () => {
    expect(getDeduction(createPuzzle(PAIR_IDXS, { 6: 1 }))).toEqual({
      kind: 'deduction',
      cellMark: 'dry',
      targetIdxs: [6, 7, 8],
      lineIdx: 6,
      text: 'Water here gives column 1 more than 1 water cells. So these cells are X.',
    });
  });

  it('lineLimit, water, column: only the rows below the limit', () => {
    expect(getDeduction(createPuzzle(PAIR_IDXS, { 6: 5 }))).toEqual({
      kind: 'deduction',
      cellMark: 'water',
      targetIdxs: [12, 13, 14],
      lineIdx: 6,
      text: 'Without water here, column 1 cannot reach 5. So these cells are water.',
    });
  });

  it.each([
    [
      3,
      'dry',
      'Row 1 can reach exactly 3 only without water here. So these cells are X.',
    ],
    [
      5,
      'water',
      'Row 1 can reach exactly 5 only with water here. So these cells are water.',
    ],
  ] as const)('combinations, row with clue %i: %s', (clue, cellMark, text) => {
    const puzzle: Puzzle = {
      size: 8,
      aquariumIdxs: UNEVEN_IDXS,
      clues: new Array<number>(16).fill(4).with(0, clue),
    };

    expect(getDeduction(puzzle, createEmptyCellMarks(8))).toEqual({
      kind: 'deduction',
      cellMark,
      targetIdxs: [6, 7],
      lineIdx: 0,
      text,
    });
  });
});

describe('getHint: other cases', () => {
  const PUZZLE = createPuzzle(PAIR_IDXS, {});
  /** Left: a and b full, c empty. Right: d and e empty, f full. */
  const SOLUTION: readonly number[] = [1, 2, 0, 0, 0, 3];
  const SOLUTION_MARKS = createLevelMarks(PUZZLE, SOLUTION);

  it('gives no hint for a solved board, also without crosses', () => {
    const cellMarks = SOLUTION_MARKS.map((cellMark) =>
      cellMark === 'water' ? cellMark : null,
    );

    expect(getHint(PUZZLE, cellMarks, SOLUTION)).toBeNull();
  });

  it('is unavailable without a solution', () => {
    expect(getHint(PUZZLE, EMPTY_MARKS, null)).toEqual({
      kind: 'unavailable',
      text: NO_HINT_TEXT,
    });
  });

  it('points to the first wrong cell only', () => {
    expect(
      getHint(
        PUZZLE,
        EMPTY_MARKS.with(0, 'water').with(20, 'water').with(30, 'water'),
        SOLUTION,
      ),
    ).toEqual({
      kind: 'wrongMark',
      targetIdxs: [20],
      text: 'This water is wrong.',
    });
    expect(getHint(PUZZLE, EMPTY_MARKS.with(6, 'dry'), SOLUTION)).toEqual({
      kind: 'wrongMark',
      targetIdxs: [6],
      text: 'This X is wrong.',
    });
  });

  it('settling: water decides the cells beside and below it', () => {
    expect(getHint(PUZZLE, EMPTY_MARKS.with(7, 'water'), SOLUTION)).toEqual({
      kind: 'deduction',
      cellMark: 'water',
      targetIdxs: [6, 8, 12, 13, 14],
      lineIdx: null,
      text: 'Water settles in an aquarium. So these cells are water.',
    });
  });

  it('settling: a cross decides the cells beside and above it', () => {
    expect(getHint(PUZZLE, EMPTY_MARKS.with(16, 'dry'), SOLUTION)).toEqual({
      kind: 'deduction',
      cellMark: 'dry',
      targetIdxs: [9, 10, 11, 15, 17],
      lineIdx: null,
      text: 'Water settles in an aquarium. So these cells are X.',
    });
  });
});

/** Follows hints until the board is solved. Returns all hint texts. */
function playHints(
  puzzle: Puzzle,
  solution: readonly number[],
  startMarks: CellMarks,
): readonly string[] {
  const solutionMarks = createLevelMarks(puzzle, solution);
  const texts: string[] = [];
  let cellMarks = startMarks;
  while (!isBoardSolved(puzzle, cellMarks)) {
    const hint = getHint(freezeDeep(puzzle), freezeDeep(cellMarks), solution);
    if (hint?.kind !== 'deduction') {
      throw new Error(`Expected a deduction, got ${hint?.kind ?? 'null'}`);
    }
    expect(hint.targetIdxs.length).toBeGreaterThan(0);
    const nextMarks = [...cellMarks];
    for (const targetIdx of hint.targetIdxs) {
      expect(cellMarks[targetIdx]).toBeNull();
      expect(solutionMarks[targetIdx]).toBe(hint.cellMark);
      nextMarks[targetIdx] = hint.cellMark;
    }
    cellMarks = nextMarks;
    texts.push(hint.text);
  }
  return texts;
}

/** The solution with about 70% of its cells empty. */
function createPartialMarks(
  puzzle: Puzzle,
  solution: readonly number[],
  seed: number,
): CellMarks {
  let state = seed;
  return createLevelMarks(puzzle, solution).map((cellMark) => {
    const pick = getNextRandom(state);
    state = pick.state;
    return pick.value < 0.3 ? cellMark : null;
  });
}

describe('hint by hint', () => {
  describe.each(SIZES)('size %i', (size) => {
    describe.each(LEVELS)('level %s', (level) => {
      it.each([1, 2024])('solves the puzzle, seed %i', (seed) => {
        const { puzzle, solution } = generatePuzzle(size, level, seed);

        playHints(puzzle, solution, createEmptyCellMarks(size));
      });

      it.each([1, 2024])('solves it from partial marks, seed %i', (seed) => {
        const { puzzle, solution } = generatePuzzle(size, level, seed);

        playHints(puzzle, solution, createPartialMarks(puzzle, solution, seed));
      });
    });
  });

  it('gives both whatIf texts for Hard puzzles', () => {
    const texts = SIZES.flatMap((size) =>
      [1, 2024].flatMap((seed) => {
        const { puzzle, solution } = generatePuzzle(size, 'hard', seed);
        return playHints(puzzle, solution, createEmptyCellMarks(size));
      }),
    );

    for (const pattern of [
      /^Water here makes (row|column) \d+ impossible after a few steps\. So these cells are X\.$/,
      /^X here makes (row|column) \d+ impossible after a few steps\. So these cells are water\.$/,
    ]) {
      expect(texts).toContainEqual(expect.stringMatching(pattern));
    }
  });
});
