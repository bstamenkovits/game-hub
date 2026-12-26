import type { RegionMap, Size, StarCount } from './board';
import type { Technique } from './logicSolver';

/** Levels and the puzzle types that use them. */

export type Level = 'easy' | 'medium' | 'hard';

export const LEVELS: readonly Level[] = ['easy', 'medium', 'hard'];

const EASY_TECHNIQUES: readonly Technique[] = [
  'starNeighbors',
  'unitFull',
  'lastCells',
  'unitPlacements',
];
const MEDIUM_TECHNIQUES: readonly Technique[] = [
  ...EASY_TECHNIQUES,
  'confinement',
];
const HARD_TECHNIQUES: readonly Technique[] = [
  ...MEDIUM_TECHNIQUES,
  'multiConfinement',
];

/** The techniques each level can need. */
export const LEVEL_TECHNIQUES: Readonly<Record<Level, readonly Technique[]>> = {
  easy: EASY_TECHNIQUES,
  medium: MEDIUM_TECHNIQUES,
  hard: HARD_TECHNIQUES,
};

export interface PuzzleRequest {
  readonly size: Size;
  readonly starCount: StarCount;
  readonly level: Level;
}

export interface GeneratedPuzzle extends PuzzleRequest {
  readonly regions: RegionMap;
}
