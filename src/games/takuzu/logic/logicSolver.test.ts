import { describe, expect, it } from 'vitest';
import { SIZES, createEmptyGrid, type Cell, type Grid } from './board';
import { LEVELS, generatePuzzle } from './generate';
import {
  TECHNIQUE_ORDER,
  applyTechniqueOnce,
  isSolvableByLogic,
  solveByLogic,
  type Technique,
} from './logicSolver';
import { countSolutions } from './solver';

/** `b` = blue, `g` = green, `.` = empty. Whitespace is ignored. */
function parseGrid(text: string): Grid {
  return text
    .replace(/\s/g, '')
    .split('')
    .map((char): Cell => {
      if (char === 'b') return 'blue';
      if (char === 'g') return 'green';
      return null;
    });
}

function formatRow(grid: Grid, rowIdx: number): string {
  return grid
    .slice(rowIdx * 6, rowIdx * 6 + 6)
    .map((cell) => {
      if (cell === 'blue') return 'b';
      if (cell === 'green') return 'g';
      return '.';
    })
    .join('');
}

const EMPTY_ROWS = '.'.repeat(30);

const SOLUTION_6 = parseGrid(`
  bbgbgg
  bbggbg
  ggbbgb
  bgbbgg
  gbggbb
  ggbgbb
`);

function getLowerTechniques(technique: Technique): readonly Technique[] {
  return TECHNIQUE_ORDER.slice(0, TECHNIQUE_ORDER.indexOf(technique));
}

/** True when no technique before `technique` changes the grid. */
function isStuckForLowerTechniques(grid: Grid, technique: Technique): boolean {
  return getLowerTechniques(technique).every(
    (lowerTechnique) =>
      JSON.stringify(applyTechniqueOnce(grid, 6, lowerTechnique)) ===
      JSON.stringify(grid),
  );
}

describe('applyTechniqueOnce', () => {
  it('pair: XX_ and _XX give Y', () => {
    const grid = parseGrid('.bb...' + EMPTY_ROWS);

    expect(formatRow(applyTechniqueOnce(grid, 6, 'pair'), 0)).toBe('gbbg..');
  });

  it('sandwich: X_X gives Y', () => {
    const grid = parseGrid('g.g...' + EMPTY_ROWS);

    expect(isStuckForLowerTechniques(grid, 'sandwich')).toBe(true);
    expect(formatRow(applyTechniqueOnce(grid, 6, 'sandwich'), 0)).toBe(
      'gbg...',
    );
  });

  it('count: half of X fills the rest with Y', () => {
    const grid = parseGrid('bg.bgb' + EMPTY_ROWS);

    expect(isStuckForLowerTechniques(grid, 'count')).toBe(true);
    expect(formatRow(applyTechniqueOnce(grid, 6, 'count'), 0)).toBe('bggbgb');
  });

  it('advancedCount: an X that forces three Y is ruled out', () => {
    // Row needs one more blue. Blue at 1 or 4 forces ggg, so 1 and 4 are green.
    const grid = parseGrid('b....b' + EMPTY_ROWS);

    expect(isStuckForLowerTechniques(grid, 'advancedCount')).toBe(true);
    expect(formatRow(applyTechniqueOnce(grid, 6, 'advancedCount'), 0)).toBe(
      'bg..gb',
    );
  });

  it('uniqueLines: a line must not equal a full line', () => {
    const grid = parseGrid(`
      bgbbgg
      ......
      ......
      bg.b.g
      ......
      ......
    `);

    expect(isStuckForLowerTechniques(grid, 'uniqueLines')).toBe(true);
    expect(formatRow(applyTechniqueOnce(grid, 6, 'uniqueLines'), 3)).toBe(
      'bggbbg',
    );
  });

  it('does not change the input grid', () => {
    const grid = parseGrid('.bb...' + EMPTY_ROWS);
    const copy = [...grid];
    applyTechniqueOnce(grid, 6, 'pair');

    expect(grid).toEqual(copy);
  });
});

describe('isSolvableByLogic', () => {
  it('solves a full valid grid with no techniques', () => {
    expect(isSolvableByLogic(SOLUTION_6, 6, [])).toBe(true);
  });

  it('solves a grid with a few missing cells with the easy techniques', () => {
    const grid = SOLUTION_6.map((cell, cellIdx) =>
      cellIdx % 7 === 0 ? null : cell,
    );

    expect(isSolvableByLogic(grid, 6, ['pair', 'sandwich', 'count'])).toBe(
      true,
    );
  });

  it('does not solve an empty grid', () => {
    expect(isSolvableByLogic(createEmptyGrid(6), 6, TECHNIQUE_ORDER)).toBe(
      false,
    );
  });

  it('returns false for a full grid that breaks a rule', () => {
    const grid = parseGrid(
      'bbb' +
        SOLUTION_6.slice(3)
          .map(() => 'g')
          .join(''),
    );

    expect(isSolvableByLogic(grid, 6, TECHNIQUE_ORDER)).toBe(false);
  });

  it('needs uniqueLines when only rule 3 makes the solution unique', () => {
    const grid = parseGrid(`
      .bgbg.
      bbggbg
      ggbbgb
      bgbbgg
      .bggb.
      ggbgbb
    `);

    expect(
      isSolvableByLogic(grid, 6, [
        'pair',
        'sandwich',
        'count',
        'advancedCount',
      ]),
    ).toBe(false);
    expect(isSolvableByLogic(grid, 6, TECHNIQUE_ORDER)).toBe(true);
  });

  it('is sound: every grid it solves has exactly one solution', () => {
    const grids = [
      SOLUTION_6.map((cell, cellIdx) => (cellIdx % 3 === 0 ? null : cell)),
      SOLUTION_6.map((cell, cellIdx) => (cellIdx % 2 === 0 ? null : cell)),
      SOLUTION_6.map((cell, cellIdx) => (cellIdx % 4 === 1 ? null : cell)),
    ];
    for (const grid of grids) {
      if (isSolvableByLogic(grid, 6, TECHNIQUE_ORDER)) {
        expect(countSolutions(grid, 6, 2)).toBe(1);
      }
    }
  });
});

describe('solveByLogic', () => {
  it.each(SIZES)(
    'solves generated givens to the solution (size %i)',
    (size) => {
      for (const level of LEVELS) {
        const { givens, solution } = generatePuzzle(size, level, 2024);

        expect(solveByLogic(givens, size, TECHNIQUE_ORDER)).toEqual(solution);
      }
    },
  );

  it('returns null when the techniques cannot fill the grid', () => {
    expect(solveByLogic(createEmptyGrid(6), 6, TECHNIQUE_ORDER)).toBeNull();
  });

  it('does not change the input grid', () => {
    const grid = SOLUTION_6.map((cell, cellIdx) =>
      cellIdx % 3 === 0 ? null : cell,
    );
    const copy = [...grid];

    solveByLogic(grid, 6, TECHNIQUE_ORDER);

    expect(grid).toEqual(copy);
  });
});
