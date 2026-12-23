import type { GameEntry } from './types';

/** All games shown on the home page, in display order. */
export const games: readonly GameEntry[] = [
  {
    id: 'sudoku',
    title: 'Sudoku',
    iconUrl: `${import.meta.env.BASE_URL}icons/sudoku.svg`,
  },
];
