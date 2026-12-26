import { describe, expect, it } from 'vitest';
import { getLineIdxs, type Cell, type Grid, type Puzzle } from './board';
import { countTents, isBoardSolved } from './checks';
import {
  TECHNIQUE_ORDER,
  findSimplestStep,
  findStep,
  isSolvableByLogic,
  solveByLogic,
  type CellMark,
} from './logicSolver';

interface Board {
  readonly puzzle: Puzzle;
  readonly values: Grid;
}

/** `A` = tree, `T` = tent, `g` = grass, `.` = free. Rows that are not given are free. */
function parseBoard(
  rows: readonly string[],
  clues: Readonly<Record<number, number>> = {},
): Board {
  const chars = rows.join('').padEnd(36, '.').split('');
  return {
    puzzle: {
      size: 6,
      treeIdxs: chars.flatMap((char, cellIdx) =>
        char === 'A' ? [cellIdx] : [],
      ),
      // Lines without a clue here get 6: more tents than any technique can use.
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

function createGrass(cellIdxs: readonly number[]): readonly CellMark[] {
  return cellIdxs.map((cellIdx) => ({ cellIdx, mark: 'grass' }));
}

function createTents(cellIdxs: readonly number[]): readonly CellMark[] {
  return cellIdxs.map((cellIdx) => ({ cellIdx, mark: 'tent' }));
}

describe('noTree', () => {
  it('marks every free cell without an adjacent tree', () => {
    const { puzzle, values } = parseBoard([
      'A..ggg',
      '...ggg',
      'gggggg',
      'gggggg',
      'gggggg',
      'gggggg',
    ]);

    expect(findStep(puzzle, values, 'noTree')).toEqual({
      technique: 'noTree',
      marks: createGrass([2, 7, 8]),
      reasonIdxs: [],
      lineIdx: null,
    });
  });

  it('finds nothing when each free cell has a tree', () => {
    const { puzzle, values } = parseBoard([
      'A.gggg',
      '.ggggg',
      'gggggg',
      'gggggg',
      'gggggg',
      'gggggg',
    ]);

    expect(findStep(puzzle, values, 'noTree')).toBeNull();
  });
});

describe('aroundTent', () => {
  it('marks the free cells around the first tent, not the trees', () => {
    const { puzzle, values } = parseBoard(['TA....', '......', '.....T']);

    expect(findStep(puzzle, values, 'aroundTent')).toEqual({
      technique: 'aroundTent',
      marks: createGrass([6, 7]),
      reasonIdxs: [0],
      lineIdx: null,
    });
  });

  it('finds nothing when all cells around the tents have a mark', () => {
    const { puzzle, values } = parseBoard(['TA....', 'gg....']);

    expect(findStep(puzzle, values, 'aroundTent')).toBeNull();
  });
});

describe('lineFull', () => {
  it('marks the free cells of a line with all its tents', () => {
    const { puzzle, values } = parseBoard(['T.A..g'], { 0: 1 });

    expect(findStep(puzzle, values, 'lineFull')).toEqual({
      technique: 'lineFull',
      marks: createGrass([1, 3, 4]),
      reasonIdxs: [0],
      lineIdx: 0,
    });
  });

  it('finds a column', () => {
    const { puzzle, values } = parseBoard(['A.....'], { 7: 0 });

    expect(findStep(puzzle, values, 'lineFull')).toMatchObject({
      marks: createGrass([1, 7, 13, 19, 25, 31]),
      lineIdx: 7,
    });
  });

  it('finds nothing when a tent is missing', () => {
    const { puzzle, values } = parseBoard(['T.A..g'], { 0: 2 });

    expect(findStep(puzzle, values, 'lineFull')).toBeNull();
  });
});

describe('lineRest', () => {
  it('marks all free cells when each of them must be a tent', () => {
    const { puzzle, values } = parseBoard(['T.A.Ag', '......'], { 0: 3 });

    expect(findStep(puzzle, values, 'lineRest')).toEqual({
      technique: 'lineRest',
      marks: createTents([1, 3]),
      reasonIdxs: [],
      lineIdx: 0,
    });
  });

  it('finds nothing when the line has more free cells than missing tents', () => {
    const { puzzle, values } = parseBoard(['T.A.Ag', 'g.....'], {
      0: 2,
      ...Object.fromEntries(
        Array.from({ length: 11 }, (_, i) => [i + 1, 1] as const),
      ),
    });

    expect(findStep(puzzle, values, 'lineRest')).toBeNull();
  });
});

describe('lastCell', () => {
  it('puts a tent on the only free cell of a tree', () => {
    const { puzzle, values } = parseBoard(['Ag....']);

    expect(findStep(puzzle, values, 'lastCell')).toEqual({
      technique: 'lastCell',
      marks: createTents([6]),
      reasonIdxs: [0],
      lineIdx: null,
    });
  });

  it('finds nothing when the tree has a tent or more free cells', () => {
    const first = parseBoard(['AT....']);
    const second = parseBoard(['A.....']);

    expect(findStep(first.puzzle, first.values, 'lastCell')).toBeNull();
    expect(findStep(second.puzzle, second.values, 'lastCell')).toBeNull();
  });
});

describe('pairing', () => {
  it('marks the other free cells of a tree with a certain tent', () => {
    const { puzzle, values } = parseBoard(['TA....']);

    expect(findStep(puzzle, values, 'pairing')).toEqual({
      technique: 'pairing',
      marks: createGrass([2, 7]),
      reasonIdxs: [1, 0],
      lineIdx: null,
    });
  });

  it('keeps a cell free when it is also next to an unpaired tree', () => {
    const { puzzle, values } = parseBoard(['TA.A..']);

    expect(findStep(puzzle, values, 'pairing')?.marks).toEqual(
      createGrass([7]),
    );
  });

  it('gives a tree its last free cell when its other tent has a tree', () => {
    // The tent at 2 is the only option of the tree at 1. The tree at 3 needs the cell at 4.
    const { puzzle, values } = parseBoard(['gATA.g', 'gg.g..']);

    expect(findStep(puzzle, values, 'pairing')).toEqual({
      technique: 'pairing',
      marks: createTents([4]),
      reasonIdxs: [3],
      lineIdx: null,
    });
  });

  it('finds nothing when a tent can belong to two trees', () => {
    const { puzzle, values } = parseBoard(['.ATA..']);

    expect(findStep(puzzle, values, 'pairing')).toBeNull();
  });
});

describe('corner', () => {
  it('marks the cell that touches both free cells of a tree', () => {
    const { puzzle, values } = parseBoard(['A.....']);

    expect(findStep(puzzle, values, 'corner')).toEqual({
      technique: 'corner',
      marks: createGrass([7]),
      reasonIdxs: [0, 1, 6],
      lineIdx: null,
    });
  });

  it('finds nothing when no cell touches all free cells', () => {
    const { puzzle, values } = parseBoard(['......', '......', '..A...']);

    expect(findStep(puzzle, values, 'corner')).toBeNull();
  });
});

describe('segments', () => {
  it('marks the odd runs, not the even runs, when the line needs the maximum', () => {
    const { puzzle, values } = parseBoard(['...A..'], { 0: 3 });

    expect(findStep(puzzle, values, 'segments')).toEqual({
      technique: 'segments',
      marks: [
        { cellIdx: 0, mark: 'tent' },
        { cellIdx: 1, mark: 'grass' },
        { cellIdx: 2, mark: 'tent' },
      ],
      reasonIdxs: [],
      lineIdx: 0,
    });
  });

  it('finds nothing with only even runs or fewer missing tents', () => {
    const even = parseBoard(['..AA..'], { 0: 2 });
    const fewer = parseBoard(['...A..'], { 0: 2 });

    expect(findStep(even.puzzle, even.values, 'segments')).toBeNull();
    expect(findStep(fewer.puzzle, fewer.values, 'segments')).toBeNull();
  });
});

describe('lineCombinations', () => {
  it('marks the cells of the next line that each placement touches', () => {
    // One tent at 0 or 1. Both touch 6 and 7.
    const { puzzle, values } = parseBoard(['..gggg'], { 0: 1 });

    expect(findStep(puzzle, values, 'lineCombinations')).toEqual({
      technique: 'lineCombinations',
      marks: createGrass([6, 7]),
      reasonIdxs: [],
      lineIdx: 0,
    });
  });

  it('marks cells of the line that are the same in each placement', () => {
    // Two tents on 0, 1 and 3: 0 and 3, or 1 and 3.
    const { puzzle, values } = parseBoard(['..g.gg'], { 0: 2 });

    expect(findStep(puzzle, values, 'lineCombinations')?.marks).toContainEqual({
      cellIdx: 3,
      mark: 'tent',
    });
  });

  it('finds nothing when the placements have nothing in common', () => {
    const { puzzle, values } = parseBoard(['......'], { 0: 1 });

    expect(findStep(puzzle, values, 'lineCombinations')).toBeNull();
  });
});

/** The solution of a 6x6 puzzle that needs `lineCombinations`. */
const SOLUTION_BOARD = parseBoard([
  '..AT..',
  'T....T',
  'A.TAAA',
  '....T.',
  'AT....',
  '....AT',
]);
const PUZZLE: Puzzle = {
  ...SOLUTION_BOARD.puzzle,
  lineCounts: getLineIdxs(6).map((line) =>
    countTents(SOLUTION_BOARD.values, line),
  ),
};

describe('solveByLogic', () => {
  it('marks each cell without a tree and leaves the trees null', () => {
    const solution = solveByLogic(PUZZLE, TECHNIQUE_ORDER);

    expect(solution).not.toBeNull();
    solution?.forEach((value, cellIdx) => {
      expect(value === null).toBe(PUZZLE.treeIdxs.includes(cellIdx));
      expect(value === 'tent').toBe(SOLUTION_BOARD.values[cellIdx] === 'tent');
    });
    expect(isBoardSolved(PUZZLE, solution ?? [])).toBe(true);
  });

  it('gives null when the techniques are not sufficient', () => {
    const mediumTechniques = TECHNIQUE_ORDER.filter(
      (technique) => technique !== 'lineCombinations',
    );

    expect(solveByLogic(PUZZLE, mediumTechniques)).toBeNull();
    expect(isSolvableByLogic(PUZZLE, mediumTechniques)).toBe(false);
    expect(isSolvableByLogic(PUZZLE, TECHNIQUE_ORDER)).toBe(true);
  });

  it('gives null for a puzzle without a solution', () => {
    const lineCounts = PUZZLE.lineCounts.map(() => 0);

    expect(solveByLogic({ ...PUZZLE, lineCounts }, TECHNIQUE_ORDER)).toBeNull();
  });
});

describe('findSimplestStep', () => {
  it('uses the order of TECHNIQUE_ORDER, not of the argument', () => {
    const { puzzle, values } = parseBoard(['A.....']);

    expect(
      findSimplestStep(puzzle, values, ['corner', 'noTree'])?.technique,
    ).toBe('noTree');
  });
});
