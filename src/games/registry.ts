import type { GameEntry } from './types';

/** All games shown on the home page, in display order. */
export const games: readonly GameEntry[] = [
  {
    id: 'sudoku',
    title: 'Sudoku',
    iconUrl: `${import.meta.env.BASE_URL}icons/sudoku.svg`,
  },
  {
    id: 'takuzu',
    title: 'Takuzu',
    iconUrl: `${import.meta.env.BASE_URL}icons/takuzu.svg`,
  },
  {
    id: 'star-battle',
    title: 'Star Battle',
    iconUrl: `${import.meta.env.BASE_URL}icons/star-battle.svg`,
  },
  {
    id: 'tents',
    title: 'Tents and Trees',
    iconUrl: `${import.meta.env.BASE_URL}icons/tents.svg`,
  },
  {
    id: 'aquarium',
    title: 'Aquarium',
    iconUrl: `${import.meta.env.BASE_URL}icons/aquarium.svg`,
  },
];
