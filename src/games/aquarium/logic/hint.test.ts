import { describe, expect, it } from 'vitest';
import {
  createEmptyMarks,
  getAquariums,
  getCellMarks,
  getRowFromBottom,
  tapMark,
  type AquariumMark,
  type CellMark,
} from './aquariums';
import { SIZES, getRowIdx, type Puzzle } from './board';
import { isBoardSolved } from './checks';
import { LEVELS, generatePuzzle } from './generate';
import { NO_HINT_TEXT, getHint } from './hint';
import { getRandomInt } from './rng';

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

const EMPTY: AquariumMark = { waterRowCount: 0, dryRowCount: 0 };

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

/** Any marks pass as the solution here, because the player marks are correct in these tests. */
function getDeduction(
  puzzle: Puzzle,
  marks: readonly AquariumMark[] = createEmptyMarks(6),
) {
  const solution = marks.map(({ waterRowCount }) => ({
    waterRowCount,
    dryRowCount: 0,
  }));
  const hint = getHint(puzzle, marks, solution);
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
    const marks = createEmptyMarks(6)
      .with(0, { waterRowCount: 1, dryRowCount: 0 })
      .with(1, { waterRowCount: 1, dryRowCount: 0 });
    // Column 1 needs all cells. b (rows 2 and 3) already has water in row 3.
    const puzzle = createPuzzle(PAIR_IDXS, { 0: 4, 2: 4, 6: 6 });

    expect(getDeduction(puzzle, marks)).toMatchObject({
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

    expect(getDeduction(puzzle, createEmptyMarks(7))).toEqual({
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
  const SOLUTION: readonly AquariumMark[] = [
    { waterRowCount: 1, dryRowCount: 0 },
    { waterRowCount: 2, dryRowCount: 0 },
    { waterRowCount: 0, dryRowCount: 3 },
    { waterRowCount: 0, dryRowCount: 1 },
    { waterRowCount: 0, dryRowCount: 2 },
    { waterRowCount: 3, dryRowCount: 0 },
  ];

  /** Empty marks, except for one aquarium. */
  function createMarksWith(
    aquariumIdx: number,
    mark: AquariumMark,
  ): readonly AquariumMark[] {
    return SOLUTION.map((_, markIdx) =>
      markIdx === aquariumIdx ? mark : EMPTY,
    );
  }

  it('gives no hint for a solved board, also without X', () => {
    const marks = SOLUTION.map(({ waterRowCount }) => ({
      waterRowCount,
      dryRowCount: 0,
    }));

    expect(getHint(PUZZLE, marks, SOLUTION)).toBeNull();
  });

  it('is unavailable without a solution', () => {
    expect(getHint(PUZZLE, createEmptyMarks(6), null)).toEqual({
      kind: 'unavailable',
      text: NO_HINT_TEXT,
    });
  });

  it('points to the lowest wrong water row', () => {
    const marks = createMarksWith(2, { waterRowCount: 3, dryRowCount: 0 });

    expect(getHint(PUZZLE, marks, SOLUTION)).toEqual({
      kind: 'wrongMark',
      targetIdxs: [30, 31, 32],
      text: 'This water is wrong.',
    });
  });

  it('points to the highest wrong X row', () => {
    const marks = createMarksWith(5, { waterRowCount: 0, dryRowCount: 2 });

    expect(getHint(PUZZLE, marks, SOLUTION)).toEqual({
      kind: 'wrongMark',
      targetIdxs: [21, 22, 23],
      text: 'This X is wrong.',
    });
  });
});

/** Applies a tap on the row of `cellIdx`, as the game does. */
function tapCell(
  puzzle: Puzzle,
  marks: readonly AquariumMark[],
  cellIdx: number,
  tapMode: CellMark,
): readonly AquariumMark[] {
  const aquariumIdx = puzzle.aquariumIdxs[cellIdx] ?? -1;
  const aquarium = getAquariums(puzzle)[aquariumIdx];
  if (aquarium === undefined) throw new Error('Unknown aquarium');
  const row = getRowFromBottom(aquarium, getRowIdx(cellIdx, puzzle.size));
  return marks.map((mark, markIdx) =>
    markIdx === aquariumIdx ? tapMark(aquarium, mark, row, tapMode) : mark,
  );
}

/** Follows hints until the board is solved. Each hint takes one tap. Returns all hint texts. */
function playHints(
  puzzle: Puzzle,
  solution: readonly AquariumMark[],
  startMarks: readonly AquariumMark[],
): readonly string[] {
  const solutionCells = getCellMarks(puzzle, solution);
  const texts: string[] = [];
  let marks = startMarks;
  while (!isBoardSolved(puzzle, marks)) {
    const hint = getHint(freezeDeep(puzzle), freezeDeep(marks), solution);
    if (hint?.kind !== 'deduction') {
      throw new Error(`Expected a deduction, got ${hint?.kind ?? 'null'}`);
    }
    const cellMarks = getCellMarks(puzzle, marks);
    expect(hint.targetIdxs.length).toBeGreaterThan(0);
    for (const targetIdx of hint.targetIdxs) {
      expect(cellMarks[targetIdx]).toBeNull();
      expect(solutionCells[targetIdx]).toBe(hint.cellMark);
    }
    // Water spreads down from the highest target, X spreads up from the lowest target.
    const tapIdx =
      hint.cellMark === 'water' ? hint.targetIdxs[0] : hint.targetIdxs.at(-1);
    marks = tapCell(puzzle, marks, tapIdx ?? -1, hint.cellMark);
    const nextCellMarks = getCellMarks(puzzle, marks);
    const changedIdxs = nextCellMarks.flatMap((cellMark, cellIdx) =>
      cellMark === cellMarks[cellIdx] ? [] : [cellIdx],
    );
    expect(changedIdxs).toEqual(hint.targetIdxs);
    texts.push(hint.text);
  }
  return texts;
}

/** Marks that agree with the solution, with random gaps. */
function createPartialMarks(
  solution: readonly AquariumMark[],
  seed: number,
): readonly AquariumMark[] {
  let state = seed;
  const pickUpTo = (max: number): number => {
    const pick = getRandomInt(state, max + 1);
    state = pick.state;
    return pick.value;
  };
  return solution.map(({ waterRowCount, dryRowCount }) => ({
    waterRowCount: pickUpTo(waterRowCount),
    dryRowCount: pickUpTo(dryRowCount),
  }));
}

describe('hint by hint', () => {
  describe.each(SIZES)('size %i', (size) => {
    describe.each(LEVELS)('level %s', (level) => {
      it.each([1, 2024])('solves the puzzle, seed %i', (seed) => {
        const { puzzle, solution } = generatePuzzle(size, level, seed);

        playHints(puzzle, solution, createEmptyMarks(solution.length));
      });

      it.each([1, 2024])('solves it from partial marks, seed %i', (seed) => {
        const { puzzle, solution } = generatePuzzle(size, level, seed);

        playHints(puzzle, solution, createPartialMarks(solution, seed));
      });
    });
  });

  it('gives both whatIf texts for Hard puzzles', () => {
    const texts = SIZES.flatMap((size) =>
      [1, 2024].flatMap((seed) => {
        const { puzzle, solution } = generatePuzzle(size, 'hard', seed);
        return playHints(puzzle, solution, createEmptyMarks(solution.length));
      }),
    );

    expect(texts).toContainEqual(
      expect.stringMatching(
        /^Water here makes (row|column) \d+ impossible after a few steps\. So these cells are X\.$/,
      ),
    );
    expect(texts).toContainEqual(
      expect.stringMatching(
        /^X here makes (row|column) \d+ impossible after a few steps\. So these cells are water\.$/,
      ),
    );
  });
});
