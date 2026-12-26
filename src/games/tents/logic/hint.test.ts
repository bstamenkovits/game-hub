import { describe, expect, it } from 'vitest';
import {
  SIZES,
  createEmptyGrid,
  type Cell,
  type Grid,
  type Puzzle,
} from './board';
import { isBoardSolved } from './checks';
import { LEVELS, generatePuzzle } from './generate';
import {
  NO_HINT_TEXT,
  createStepText,
  findWrongMarkIdx,
  getHint,
  getLineName,
} from './hint';
import {
  TECHNIQUE_ORDER,
  findStep,
  solveByLogic,
  type Technique,
} from './logicSolver';

/** `A` = tree, `T` = tent, `g` = grass, `.` = free. Rows that are not given are free. */
function parseBoard(
  rows: readonly string[],
  clues: Readonly<Record<number, number>> = {},
): { readonly puzzle: Puzzle; readonly values: Grid } {
  const chars = rows.join('').padEnd(36, '.').split('');
  return {
    puzzle: {
      size: 6,
      treeIdxs: chars.flatMap((char, cellIdx) =>
        char === 'A' ? [cellIdx] : [],
      ),
      lineCounts: Array.from(
        { length: 12 },
        (_, lineIdx) => clues[lineIdx] ?? 6,
      ),
    },
    values: chars.map((char): Cell => {
      if (char === 'T') return 'tent';
      if (char === 'g') return 'grass';
      return null;
    }),
  };
}

function getStepText(
  technique: Technique,
  rows: readonly string[],
  clues?: Readonly<Record<number, number>>,
): string {
  const { puzzle, values } = parseBoard(rows, clues);
  const step = findStep(puzzle, values, technique);
  if (step === null) throw new Error(`Expected a ${technique} step`);
  return createStepText(puzzle, values, step);
}

const GRASS_ROW = 'gggggg';

describe('getLineName', () => {
  it('counts rows and columns from 1', () => {
    expect(getLineName(0, 6)).toBe('Row 1');
    expect(getLineName(5, 6)).toBe('Row 6');
    expect(getLineName(6, 6)).toBe('Column 1');
    expect(getLineName(11, 6)).toBe('Column 6');
  });
});

describe('createStepText', () => {
  it('noTree', () => {
    expect(getStepText('noTree', ['A.....'])).toBe(
      'These cells are not next to a tree, so they are grass.',
    );
    expect(
      getStepText('noTree', [
        'A..ggg',
        '.ggggg',
        ...new Array<string>(4).fill(GRASS_ROW),
      ]),
    ).toBe('This cell is not next to a tree, so it is grass.');
  });

  it('aroundTent', () => {
    expect(getStepText('aroundTent', ['TA....'])).toBe(
      'Tents cannot touch. The cells around this tent are grass.',
    );
    expect(getStepText('aroundTent', ['TA....', '.g....'])).toBe(
      'Tents cannot touch. The marked cell next to this tent is grass.',
    );
  });

  it('lineFull', () => {
    expect(getStepText('lineFull', ['T.T...'], { 0: 2 })).toBe(
      'Row 1 has all its tents. Its other cells are grass.',
    );
    expect(getStepText('lineFull', ['TAgg.g'], { 0: 1 })).toBe(
      'Row 1 has its tent. Its other cell is grass.',
    );
    expect(getStepText('lineFull', [], { 7: 0 })).toBe(
      'Column 2 has all its tents. Its other cells are grass.',
    );
  });

  it('lineRest', () => {
    expect(getStepText('lineRest', ['T.A.Ag'], { 0: 3 })).toBe(
      'Row 1 needs 2 more tents and has 2 empty cells. They are all tents.',
    );
    expect(getStepText('lineRest', ['TgA.Ag'], { 0: 2 })).toBe(
      'Row 1 needs 1 more tent and has 1 empty cell. It is a tent.',
    );
  });

  it('lastCell', () => {
    expect(getStepText('lastCell', ['Ag....'])).toBe(
      'This tree has only one free cell. That cell is a tent.',
    );
  });

  it('pairing', () => {
    expect(getStepText('pairing', ['TA....'])).toBe(
      'This tree already has its tent. Its other free cells are grass.',
    );
    expect(getStepText('pairing', ['TAg...'])).toBe(
      'This tree already has its tent. Its other free cell is grass.',
    );
    // The cell at 2 is also next to the unpaired tree at 3.
    expect(getStepText('pairing', ['TA.A..'])).toBe(
      'This tree already has its tent. Its marked cell is grass.',
    );
    expect(getStepText('pairing', ['......', '.TA.A.'])).toBe(
      'This tree already has its tent. Its marked cells are grass.',
    );
    expect(getStepText('pairing', ['gATA.g', 'gg.g..'])).toBe(
      'The other tents next to this tree belong to other trees. This cell is its tent.',
    );
  });

  it('corner', () => {
    expect(getStepText('corner', ['A.....'])).toBe(
      'The tent of this tree goes in one of its free cells. Each of them touches this cell, so it is grass.',
    );
  });

  it('segments, in a line with an odd run and an even run', () => {
    expect(getStepText('segments', ['...A..'], { 0: 3 })).toBe(
      'Row 1 needs 3 more tents. That is the maximum that fits, so the marked cells are certain.',
    );
    expect(getStepText('segments', ['.Agggg'], { 0: 1 })).toBe(
      'Row 1 needs 1 more tent. That is the maximum that fits, so the marked cell is certain.',
    );
  });

  it('lineCombinations', () => {
    expect(getStepText('lineCombinations', ['..g.gg'], { 0: 2 })).toBe(
      'Row 1 needs 2 more tents. The marked cells are the same for each way to place them.',
    );
    expect(getStepText('lineCombinations', ['..gggg'], { 0: 1 })).toBe(
      'Row 1 needs 1 more tent. The marked cells are the same for each way to place it.',
    );
    expect(
      getStepText('lineCombinations', ['..gggg', 'g.....'], { 0: 1 }),
    ).toBe(
      'Row 1 needs 1 more tent. The marked cell is the same for each way to place it.',
    );
  });
});

const { puzzle: PUZZLE } = generatePuzzle(6, 'easy', 1);
const SOLUTION: Grid = solveByLogic(PUZZLE, TECHNIQUE_ORDER) ?? [];
const EMPTY = createEmptyGrid(6);

function setCell(values: Grid, cellIdx: number, cell: Cell): Grid {
  return values.map((value, valueIdx) => (valueIdx === cellIdx ? cell : value));
}

describe('getHint', () => {
  const tentIdx = SOLUTION.indexOf('tent');
  const grassIdx = SOLUTION.indexOf('grass');

  it('gives null on a solved board', () => {
    expect(getHint(PUZZLE, SOLUTION, SOLUTION)).toBeNull();
  });

  it('is unavailable without a solution', () => {
    expect(getHint(PUZZLE, EMPTY, null)).toEqual({
      kind: 'unavailable',
      text: NO_HINT_TEXT,
    });
  });

  it('reports a wrong tent before a step', () => {
    expect(getHint(PUZZLE, setCell(EMPTY, grassIdx, 'tent'), SOLUTION)).toEqual(
      {
        kind: 'wrongMark',
        cellIdx: grassIdx,
        text: 'This tent is wrong.',
      },
    );
  });

  it('reports wrong grass before a step', () => {
    expect(getHint(PUZZLE, setCell(EMPTY, tentIdx, 'grass'), SOLUTION)).toEqual(
      {
        kind: 'wrongMark',
        cellIdx: tentIdx,
        text: 'This grass mark is wrong.',
      },
    );
  });

  it('reports the first of two wrong marks', () => {
    const values = setCell(setCell(EMPTY, tentIdx, 'grass'), grassIdx, 'tent');

    expect(getHint(PUZZLE, values, SOLUTION)).toMatchObject({
      cellIdx: Math.min(tentIdx, grassIdx),
    });
  });

  it('never reports correct grass as wrong', () => {
    const allGrass = SOLUTION.map((value) =>
      value === 'grass' ? value : null,
    );

    expect(findWrongMarkIdx(allGrass, SOLUTION)).toBe(-1);
  });

  it('starts with noTree and repeats it until the cells have a mark', () => {
    const first = getHint(PUZZLE, EMPTY, SOLUTION);
    const second = getHint(PUZZLE, setCell(EMPTY, tentIdx, 'tent'), SOLUTION);

    expect(first).toMatchObject({ step: { technique: 'noTree' } });
    expect(second).toEqual(first);
  });

  it('falls back to the first missing tent when no technique finds a step', () => {
    // A tree in the middle with four free cells. No clue helps.
    const { puzzle, values } = parseBoard([
      'gggggg',
      'gg.ggg',
      'g.A.gg',
      'gg.ggg',
      'gggggg',
      'gggggg',
    ]);
    const solution = values.map((_, cellIdx): Cell => {
      if (cellIdx === 14) return null;
      return cellIdx === 20 ? 'tent' : 'grass';
    });

    expect(getHint(puzzle, values, solution)).toEqual({
      kind: 'fallback',
      cellIdx: 20,
      text: 'No simple step found. This cell must be a tent.',
    });
  });

  describe.each(SIZES)('size %i', (size) => {
    it.each(LEVELS)('plays %s hint by hint to the solution', (level) => {
      for (const seed of [1, 2024]) {
        const { puzzle } = generatePuzzle(size, level, seed);
        const solution = solveByLogic(puzzle, TECHNIQUE_ORDER);
        let values = createEmptyGrid(size);
        let hint = getHint(puzzle, values, solution);
        while (hint !== null) {
          if (hint.kind !== 'step') throw new Error(`Got ${hint.kind}`);
          for (const { cellIdx, mark } of hint.step.marks) {
            expect(values[cellIdx]).toBeNull();
            expect(mark).toBe(solution?.[cellIdx]);
            values = setCell(values, cellIdx, mark);
          }
          hint = getHint(puzzle, values, solution);
        }
        expect(isBoardSolved(puzzle, values)).toBe(true);
      }
    });
  });
});
