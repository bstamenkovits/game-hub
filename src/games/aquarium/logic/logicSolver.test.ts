import { describe, expect, it } from 'vitest';
import { createEmptyCellMarks, createLevelMarks } from './aquariums';
import type { Puzzle } from './board';
import { isBoardSolved } from './checks';
import {
  TECHNIQUE_ORDER,
  applyStep,
  createPuzzleGeometry,
  findStep,
  getLevelRanges,
  isSolvableByLogic,
  solveByLogic,
  type LevelRange,
  type Step,
  type Technique,
} from './logicSolver';

/** One letter per cell: `a` is aquarium 0, `b` is aquarium 1. Whitespace is ignored. */
function parseAquariumIdxs(text: string): readonly number[] {
  return text
    .replace(/\s/g, '')
    .split('')
    .map((char) => char.charCodeAt(0) - 'a'.charCodeAt(0));
}

/** Row 0 has parts of 1, 2 and 3 cells. Each aquarium is one row high there. */
const ROW_IDXS = parseAquariumIdxs(`
  abbccc
  dddddd
  dddddd
  dddddd
  dddddd
  dddddd
`);

/** The same parts in column 0. */
const COLUMN_IDXS = ROW_IDXS.map(
  (_, cellIdx) => ROW_IDXS[(cellIdx % 6) * 6 + Math.floor(cellIdx / 6)] ?? 0,
);

/** Each row has two parts of 3 cells. Each column has parts of 1, 2 and 3 cells. */
const PAIR_IDXS = parseAquariumIdxs(`
  aaaddd
  bbbeee
  bbbeee
  cccfff
  cccfff
  cccfff
`);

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

/** The first step with all levels possible, except those in `knownRanges`. */
function findFirstStep(
  puzzle: Puzzle,
  technique: Technique,
  knownRanges: Readonly<Record<number, LevelRange>> = {},
): Step | null {
  const geometry = createPuzzleGeometry(puzzle);
  const ranges = getLevelRanges(geometry, createEmptyCellMarks(6)).map(
    (range, aquariumIdx) => knownRanges[aquariumIdx] ?? range,
  );
  return findStep(geometry, ranges, technique);
}

const WATER: LevelRange = { minLevel: 1, maxLevel: 1 };
const DRY: LevelRange = { minLevel: 0, maxLevel: 0 };

describe('createPuzzleGeometry', () => {
  it('gives the water count of each part for each level', () => {
    const { lines } = createPuzzleGeometry(createPuzzle(COLUMN_IDXS, {}));

    // Column 0 crosses aquarium c (index 2) in three rows, so each level adds one cell.
    expect(lines[6]).toEqual({
      clue: 3,
      parts: [
        { aquariumIdx: 0, waterCounts: [0, 1] },
        { aquariumIdx: 1, waterCounts: [0, 1, 2] },
        { aquariumIdx: 2, waterCounts: [0, 1, 2, 3] },
      ],
    });
  });
});

describe('finishLine', () => {
  it('row: the clue is reached, so the open cells are X', () => {
    expect(
      findFirstStep(createPuzzle(ROW_IDXS, { 0: 2 }), 'finishLine', {
        1: WATER,
      }),
    ).toEqual({
      technique: 'finishLine',
      aquariumIdx: 0,
      cellMark: 'dry',
      level: 0,
      lineIdx: 0,
    });
  });

  it('row: all open cells are needed, so they are water', () => {
    expect(
      findFirstStep(createPuzzle(ROW_IDXS, { 0: 4 }), 'finishLine', { 1: DRY }),
    ).toEqual({
      technique: 'finishLine',
      aquariumIdx: 0,
      cellMark: 'water',
      level: 1,
      lineIdx: 0,
    });
  });

  it('column: X only above the water that is already there', () => {
    expect(
      findFirstStep(createPuzzle(COLUMN_IDXS, { 6: 2 }), 'finishLine', {
        0: DRY,
        1: DRY,
        2: { minLevel: 2, maxLevel: 3 },
      }),
    ).toEqual({
      technique: 'finishLine',
      aquariumIdx: 2,
      cellMark: 'dry',
      level: 2,
      lineIdx: 6,
    });
  });

  it('column: a full clue makes all cells water', () => {
    expect(
      findFirstStep(createPuzzle(COLUMN_IDXS, { 6: 6 }), 'finishLine'),
    ).toMatchObject({
      aquariumIdx: 0,
      cellMark: 'water',
      level: 1,
      lineIdx: 6,
    });
  });
});

describe('lineLimit', () => {
  it('row: a part that is larger than the clue is X', () => {
    expect(
      findFirstStep(createPuzzle(ROW_IDXS, { 0: 2 }), 'lineLimit'),
    ).toMatchObject({ aquariumIdx: 2, cellMark: 'dry', level: 0, lineIdx: 0 });
  });

  it('row: a part that the line cannot do without is water', () => {
    expect(
      findFirstStep(createPuzzle(ROW_IDXS, { 0: 5 }), 'lineLimit'),
    ).toMatchObject({
      aquariumIdx: 1,
      cellMark: 'water',
      level: 1,
      lineIdx: 0,
    });
  });

  it('column: limits the level of an aquarium that covers several rows', () => {
    // 1 of 6 cells: b covers two rows and gets at most level 1.
    expect(
      findFirstStep(createPuzzle(PAIR_IDXS, { 6: 1 }), 'lineLimit'),
    ).toMatchObject({ aquariumIdx: 1, cellMark: 'dry', level: 1, lineIdx: 6 });
  });

  it('column: raises the level of an aquarium that covers several rows', () => {
    // 5 of 6 cells: b covers two rows and needs at least level 1.
    expect(
      findFirstStep(createPuzzle(PAIR_IDXS, { 6: 5 }), 'lineLimit'),
    ).toMatchObject({
      aquariumIdx: 1,
      cellMark: 'water',
      level: 1,
      lineIdx: 6,
    });
  });

  it('finds nothing when every line is still open', () => {
    expect(findFirstStep(createPuzzle(PAIR_IDXS, {}), 'lineLimit')).toBeNull();
  });
});

/** Row 0 has parts of 1, 2, 2 and 1 cells. */
const UNEVEN_IDXS = parseAquariumIdxs(`
  abbccd
  eeeeee
  eeeeee
  eeeeee
  eeeeee
  eeeeee
`);

describe('combinations', () => {
  const MARKS = { 3: DRY };

  it('finds a part that no exact combination uses', () => {
    // Parts 1, 2 and 2 are open. A total of 2 is one of the 2s, never the 1.
    expect(
      findFirstStep(createPuzzle(UNEVEN_IDXS, { 0: 2 }), 'combinations', MARKS),
    ).toMatchObject({ aquariumIdx: 0, cellMark: 'dry', level: 0, lineIdx: 0 });
  });

  it('finds a part that every exact combination uses', () => {
    // Parts 1, 2 and 2 are open. A total of 3 is the 1 and one of the 2s.
    expect(
      findFirstStep(createPuzzle(UNEVEN_IDXS, { 0: 3 }), 'combinations', MARKS),
    ).toMatchObject({
      aquariumIdx: 0,
      cellMark: 'water',
      level: 1,
      lineIdx: 0,
    });
  });

  it.each([2, 3])('is needed: simpler techniques miss clue %i', (clue) => {
    const puzzle = createPuzzle(UNEVEN_IDXS, { 0: clue });

    for (const technique of ['finishLine', 'lineLimit'] as const) {
      expect(findFirstStep(puzzle, technique, MARKS)?.lineIdx).not.toBe(0);
    }
  });
});

/** Aquariums a and b fill rows 0 and 1. The lower part gives no information. */
const WHAT_IF_IDXS = parseAquariumIdxs(`
  aaabbb
  aaabbb
  cccddd
  cccddd
  cccddd
  cccddd
`);

describe('whatIf', () => {
  it('finds X from a trial with water', () => {
    // Water in a gives row 1 three water cells, but its clue is 0.
    const puzzle: Puzzle = {
      size: 6,
      aquariumIdxs: WHAT_IF_IDXS,
      clues: [0, 0, 0, 0, 0, 3, 1, 1, 1, 0, 0, 0],
    };
    const step = findFirstStep(puzzle, 'whatIf');

    expect(step).toMatchObject({
      technique: 'whatIf',
      aquariumIdx: 0,
      cellMark: 'dry',
      level: 0,
      lineIdx: 1,
    });
  });

  it('finds water from a trial without water', () => {
    const puzzle: Puzzle = {
      size: 6,
      aquariumIdxs: WHAT_IF_IDXS,
      clues: [6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6],
    };

    expect(findFirstStep(puzzle, 'whatIf')).toMatchObject({
      aquariumIdx: 0,
      cellMark: 'water',
      level: 2,
    });
  });
});

describe('getLevelRanges', () => {
  it('gives the levels that agree with the marks', () => {
    // Aquarium c (index 2) is rows 4 to 6 of the left half.
    const cellMarks = createEmptyCellMarks(6).with(18, 'dry').with(31, 'water');
    const ranges = getLevelRanges(
      createPuzzleGeometry(createPuzzle(PAIR_IDXS, {})),
      cellMarks,
    );

    expect(ranges[2]).toEqual({ minLevel: 1, maxLevel: 2 });
    expect(ranges[1]).toEqual({ minLevel: 0, maxLevel: 2 });
  });
});

describe('applyStep', () => {
  it('changes one range and keeps the input', () => {
    const ranges = [
      { minLevel: 0, maxLevel: 3 },
      { minLevel: 0, maxLevel: 2 },
    ];
    const step: Step = {
      technique: 'lineLimit',
      aquariumIdx: 0,
      cellMark: 'water',
      level: 2,
      lineIdx: 0,
    };

    expect(applyStep(Object.freeze(ranges), step)).toEqual([
      { minLevel: 2, maxLevel: 3 },
      { minLevel: 0, maxLevel: 2 },
    ]);
  });
});

describe('solveByLogic', () => {
  const PUZZLE: Puzzle = {
    size: 6,
    aquariumIdxs: WHAT_IF_IDXS,
    clues: [0, 3, 0, 0, 3, 3, 3, 3, 3, 0, 0, 0],
  };

  it('returns the water levels that solve the board', () => {
    const solution = solveByLogic(
      createPuzzleGeometry(PUZZLE),
      TECHNIQUE_ORDER,
    );

    expect(solution).toEqual([1, 0, 2, 0]);
    expect(
      isBoardSolved(PUZZLE, createLevelMarks(PUZZLE, solution ?? [])),
    ).toBe(true);
  });

  it('returns null when the clues contradict each other', () => {
    const puzzle = { ...PUZZLE, clues: [6, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] };

    expect(
      solveByLogic(createPuzzleGeometry(puzzle), TECHNIQUE_ORDER),
    ).toBeNull();
  });

  it('returns null when the techniques are not sufficient', () => {
    // Two solutions: a and e are full, or b and d are full.
    const puzzle: Puzzle = {
      size: 6,
      aquariumIdxs: parseAquariumIdxs('aabbcc'.repeat(3) + 'ddeeff'.repeat(3)),
      clues: [2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 0, 0],
    };

    expect(
      isSolvableByLogic(createPuzzleGeometry(puzzle), TECHNIQUE_ORDER),
    ).toBe(false);
    expect(isSolvableByLogic(createPuzzleGeometry(PUZZLE), [])).toBe(false);
  });
});
