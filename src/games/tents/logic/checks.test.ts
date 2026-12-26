import { describe, expect, it } from 'vitest';
import { getLineIdxs, type Cell, type Grid, type Puzzle } from './board';
import {
  countTents,
  findBlockedTreeIdxs,
  findTentBreakIdxs,
  getClueStates,
  isBoardSolved,
} from './checks';

interface Board {
  readonly puzzle: Puzzle;
  readonly values: Grid;
}

/**
 * `A` = tree, `T` = tent, `g` = grass, `.` = free. Whitespace is ignored.
 * The clues are the tents in the text, unless `lineCounts` is given.
 */
function parseBoard(text: string, lineCounts?: readonly number[]): Board {
  const chars = text.replace(/\s/g, '').split('');
  const values = chars.map((char): Cell => {
    if (char === 'T') return 'tent';
    if (char === 'g') return 'grass';
    return null;
  });
  return {
    puzzle: {
      size: 6,
      treeIdxs: chars.flatMap((char, cellIdx) =>
        char === 'A' ? [cellIdx] : [],
      ),
      lineCounts:
        lineCounts ?? getLineIdxs(6).map((line) => countTents(values, line)),
    },
    values,
  };
}

function findBreaks(text: string): readonly number[] {
  const { puzzle, values } = parseBoard(text);
  return findTentBreakIdxs(puzzle, values);
}

const SOLVED_TEXT = `
  TA.T..
  ...A..
  .T..AT
  .A....
  ...TA.
  TA....
`;

describe('findTentBreakIdxs', () => {
  it('finds nothing on a solved board', () => {
    expect(findBreaks(SOLVED_TEXT)).toEqual([]);
  });

  it('finds tents that touch side by side', () => {
    expect(
      findBreaks('......' + '.ATTA.' + '......' + '......'.repeat(3)),
    ).toEqual([8, 9]);
  });

  it('finds tents that touch diagonally', () => {
    expect(
      findBreaks('.AT...' + '...TA.' + '......' + '......'.repeat(3)),
    ).toEqual([2, 9]);
  });

  it('finds a tent without an adjacent tree', () => {
    // The tree at 0 touches the tent at 7 only diagonally.
    expect(findBreaks('A.....' + '.T....' + '......'.repeat(4))).toEqual([7]);
  });

  it('finds two tents that share one tree', () => {
    expect(findBreaks('.TAT..' + '......'.repeat(5))).toEqual([1, 3]);
  });

  it('accepts a chain of tents and trees that can pair', () => {
    expect(findBreaks('ATATA.' + '......'.repeat(5))).toEqual([]);
    expect(findBreaks('TATA..' + '......'.repeat(5))).toEqual([]);
  });

  it('finds a chain with one tent too many, although each tent has a tree', () => {
    expect(findBreaks('TATAT.' + '......'.repeat(5))).toEqual([0, 2, 4]);
  });

  it('does not mark a separate correct pair', () => {
    expect(findBreaks('.TAT..' + '......'.repeat(4) + 'TA....')).toEqual([
      1, 3,
    ]);
  });
});

describe('findBlockedTreeIdxs', () => {
  function findBlocked(text: string): readonly number[] {
    const { puzzle, values } = parseBoard(text);
    return findBlockedTreeIdxs(puzzle, values);
  }

  it('finds a tree with only grass around it', () => {
    expect(findBlocked('Ag....' + 'g.....' + '......'.repeat(4))).toEqual([0]);
  });

  it('does not count a tree as a free cell', () => {
    expect(findBlocked('AA....' + 'g.....' + '......'.repeat(4))).toEqual([0]);
  });

  it('accepts a tree with a free cell or a tent', () => {
    expect(findBlocked('Ag....' + '......'.repeat(5))).toEqual([]);
    expect(findBlocked('Ag....' + 'T.....' + '......'.repeat(4))).toEqual([]);
  });
});

describe('getClueStates', () => {
  function getRowState(row: string, clue: number): string | undefined {
    const { puzzle, values } = parseBoard(row + '......'.repeat(5), [
      clue,
      ...new Array<number>(11).fill(0),
    ]);
    return getClueStates(puzzle, values)[0];
  }

  it.each([
    ['open: a tent is missing', 'T.A...', 2, 'open'],
    ['complete: the count is correct', 'T.A...', 1, 'complete'],
    ['complete: a 0 clue without tents', '......', 0, 'complete'],
    ['error: too many tents', 'T.T...', 1, 'error'],
    ['error: too much grass', 'Tggggg', 2, 'error'],
    ['open: exactly enough free cells', 'Tgggg.', 2, 'open'],
    ['error: trees are not free cells', 'TgAAAA', 2, 'error'],
  ])('%s', (_, row, clue, expected) => {
    expect(getRowState(row, clue)).toBe(expected);
  });

  it('gives the rows first, then the columns', () => {
    const { puzzle, values } = parseBoard(
      '..T...' + '......'.repeat(5),
      [1, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0],
    );
    const states = getClueStates(puzzle, values);

    expect(states).toHaveLength(12);
    expect(states[0]).toBe('complete');
    expect(states[8]).toBe('open');
  });
});

describe('isBoardSolved', () => {
  it('is true without and with grass', () => {
    const { puzzle, values } = parseBoard(SOLVED_TEXT);
    const withGrass = values.map((value, cellIdx): Cell =>
      value === null && !puzzle.treeIdxs.includes(cellIdx) ? 'grass' : value,
    );

    expect(isBoardSolved(puzzle, values)).toBe(true);
    expect(isBoardSolved(puzzle, withGrass)).toBe(true);
  });

  it('is false when a tent is missing', () => {
    const { puzzle, values } = parseBoard(SOLVED_TEXT);

    expect(
      isBoardSolved(
        puzzle,
        values.map((value, cellIdx) => (cellIdx === 0 ? null : value)),
      ),
    ).toBe(false);
  });

  it('is false when a clue is wrong', () => {
    const { puzzle, values } = parseBoard(SOLVED_TEXT);
    const lineCounts = puzzle.lineCounts.map((count, lineIdx) =>
      lineIdx === 0 ? count + 1 : count,
    );

    expect(isBoardSolved({ ...puzzle, lineCounts }, values)).toBe(false);
  });

  it('is false when the counts are correct but the pairing is not', () => {
    // Two tents share the first tree. The last tree has no tent.
    const { puzzle, values } = parseBoard(
      '.TAT..' + '......'.repeat(4) + '....A.',
    );

    expect(isBoardSolved(puzzle, values)).toBe(false);
  });
});
