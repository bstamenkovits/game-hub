import {
  getAquariums,
  getRowFromBottom,
  type Aquarium,
  type CellMark,
  type CellMarks,
} from './aquariums';
import { getLineIdxs, getRowIdx, type Puzzle, type Size } from './board';

/**
 * Logic solver. Solves a puzzle with human techniques only, without guessing.
 * All techniques are sound. If the solver finds every water level, the puzzle has exactly
 * one solution.
 *
 * The solver knows the lowest and the highest possible water level of each aquarium. A
 * technique raises a lowest level (water) or lowers a highest level (X).
 *
 * Techniques, simplest first:
 * - finishLine: the line has its clue count of water, so its open cells are X. Or it needs
 *   all open cells, so they are water.
 * - lineLimit: water in one aquarium gives a line more than its clue. Or the line cannot
 *   reach its clue without water in that aquarium.
 * - combinations: only some combinations of water levels give a line exactly its clue.
 * - whatIf: a trial level leads to a line that cannot match its clue. The trial uses only
 *   finishLine and lineLimit.
 */

export type Technique = 'finishLine' | 'lineLimit' | 'combinations' | 'whatIf';

/** Simplest technique first. The solver always tries the simplest allowed technique. */
export const TECHNIQUE_ORDER: readonly Technique[] = [
  'finishLine',
  'lineLimit',
  'combinations',
  'whatIf',
];

/** The cells of one aquarium in one line. */
interface LinePart {
  readonly aquariumIdx: number;
  /** Number of water cells in the line for each water level, from 0 to the aquarium height. */
  readonly waterCounts: readonly number[];
}

interface LineGeometry {
  readonly clue: number;
  /** In aquarium index order. */
  readonly parts: readonly LinePart[];
}

/** Data derived from a puzzle. Create it once per puzzle: the solver reads it often. */
export interface PuzzleGeometry {
  readonly size: Size;
  readonly aquariums: readonly Aquarium[];
  /** In `getLineIdxs` order. */
  readonly lines: readonly LineGeometry[];
}

/** Possible water levels of one aquarium, both ends included. */
export interface LevelRange {
  readonly minLevel: number;
  readonly maxLevel: number;
}

/** A smaller level range for one aquarium. */
export interface Step {
  readonly technique: Technique;
  readonly aquariumIdx: number;
  /** 'water' raises the lowest level, 'dry' lowers the highest level. */
  readonly cellMark: CellMark;
  /** The new lowest level (water) or highest level (dry). */
  readonly level: number;
  /** The line that gives the reason. For whatIf, the line that becomes impossible. */
  readonly lineIdx: number;
}

export function createPuzzleGeometry(puzzle: Puzzle): PuzzleGeometry {
  const { size, aquariumIdxs, clues } = puzzle;
  const aquariums = getAquariums(puzzle);
  const lines = getLineIdxs(size).map((line, lineIdx) => {
    const partAquariumIdxs = [
      ...new Set(line.map((cellIdx) => aquariumIdxs[cellIdx] ?? 0)),
    ].sort((first, second) => first - second);
    const parts = partAquariumIdxs.map((aquariumIdx) => {
      const { topRowIdx = 0, height = 0 } = aquariums[aquariumIdx] ?? {};
      const waterCounts = new Array<number>(height + 1).fill(0);
      for (const cellIdx of line) {
        if (aquariumIdxs[cellIdx] !== aquariumIdx) continue;
        // The cell has water from this level up.
        const firstLevel = topRowIdx + height - getRowIdx(cellIdx, size);
        for (let level = firstLevel; level <= height; level++) {
          waterCounts[level] = (waterCounts[level] ?? 0) + 1;
        }
      }
      return { aquariumIdx, waterCounts };
    });
    return { clue: clues[lineIdx] ?? 0, parts };
  });
  return { size, aquariums, lines };
}

/** The level ranges that agree with the marks. Without marks, every level is possible. */
export function getLevelRanges(
  { size, aquariums }: PuzzleGeometry,
  cellMarks: CellMarks,
): readonly LevelRange[] {
  return aquariums.map((aquarium) => {
    let minLevel = 0;
    let maxLevel = aquarium.height;
    for (const cellIdx of aquarium.cellIdxs) {
      const row = getRowFromBottom(aquarium, getRowIdx(cellIdx, size));
      if (cellMarks[cellIdx] === 'water') {
        minLevel = Math.max(minLevel, row + 1);
      } else if (cellMarks[cellIdx] === 'dry') {
        maxLevel = Math.min(maxLevel, row);
      }
    }
    return { minLevel, maxLevel };
  });
}

function getRange(
  ranges: readonly LevelRange[],
  aquariumIdx: number,
): LevelRange {
  return ranges[aquariumIdx] ?? { minLevel: 0, maxLevel: 0 };
}

function getWaterCount(part: LinePart, level: number): number {
  return part.waterCounts[level] ?? 0;
}

interface WaterLimits {
  readonly minCount: number;
  readonly maxCount: number;
}

/** The least and the most water that a line can have. */
function getWaterLimits(
  line: LineGeometry,
  ranges: readonly LevelRange[],
): WaterLimits {
  let minCount = 0;
  let maxCount = 0;
  for (const part of line.parts) {
    const { minLevel, maxLevel } = getRange(ranges, part.aquariumIdx);
    minCount += getWaterCount(part, minLevel);
    maxCount += getWaterCount(part, maxLevel);
  }
  return { minCount, maxCount };
}

/** The first line that can no longer match its clue, or -1. */
function findImpossibleLineIdx(
  geometry: PuzzleGeometry,
  ranges: readonly LevelRange[],
): number {
  return geometry.lines.findIndex((line) => {
    const { minCount, maxCount } = getWaterLimits(line, ranges);
    return minCount > line.clue || maxCount < line.clue;
  });
}

/** Highest and lowest level of a part that passes `isAllowed`. null when no level passes. */
function getAllowedRange(
  { minLevel, maxLevel }: LevelRange,
  isAllowed: (level: number) => boolean,
): LevelRange | null {
  let lowest = minLevel;
  let highest = maxLevel;
  while (lowest <= maxLevel && !isAllowed(lowest)) lowest++;
  while (highest >= minLevel && !isAllowed(highest)) highest--;
  return lowest > highest ? null : { minLevel: lowest, maxLevel: highest };
}

/** Gives the levels of one part that a line technique allows. null when it finds nothing. */
type LineTechnique = (
  line: LineGeometry,
  part: LinePart,
  ranges: readonly LevelRange[],
  limits: WaterLimits,
) => LevelRange | null;

const limitFinishedLine: LineTechnique = (line, part, ranges, limits) => {
  const range = getRange(ranges, part.aquariumIdx);
  const minPartCount = getWaterCount(part, range.minLevel);
  const maxPartCount = getWaterCount(part, range.maxLevel);
  if (limits.minCount === line.clue) {
    return getAllowedRange(
      range,
      (level) => getWaterCount(part, level) === minPartCount,
    );
  }
  if (limits.maxCount === line.clue) {
    return getAllowedRange(
      range,
      (level) => getWaterCount(part, level) === maxPartCount,
    );
  }
  return null;
};

/**
 * The two limits are independent. When they exclude each other, `minLevel` is above `maxLevel`.
 * The line is then impossible, and `findImpossibleLineIdx` finds it after the next step.
 */
const limitByClue: LineTechnique = (line, part, ranges, limits) => {
  const { minLevel, maxLevel } = getRange(ranges, part.aquariumIdx);
  const otherMinCount = limits.minCount - getWaterCount(part, minLevel);
  const otherMaxCount = limits.maxCount - getWaterCount(part, maxLevel);
  let lowest = minLevel;
  let highest = maxLevel;
  while (
    lowest < maxLevel &&
    getWaterCount(part, lowest) + otherMaxCount < line.clue
  ) {
    lowest++;
  }
  while (
    highest > minLevel &&
    getWaterCount(part, highest) + otherMinCount > line.clue
  ) {
    highest--;
  }
  return { minLevel: lowest, maxLevel: highest };
};

const limitByCombinations: LineTechnique = (line, part, ranges) => {
  // Water counts that the other parts can have together.
  let otherCounts = new Set([0]);
  for (const otherPart of line.parts) {
    if (otherPart === part) continue;
    const { minLevel, maxLevel } = getRange(ranges, otherPart.aquariumIdx);
    const nextCounts = new Set<number>();
    for (const otherCount of otherCounts) {
      for (let level = minLevel; level <= maxLevel; level++) {
        nextCounts.add(otherCount + getWaterCount(otherPart, level));
      }
    }
    otherCounts = nextCounts;
  }
  return getAllowedRange(getRange(ranges, part.aquariumIdx), (level) =>
    otherCounts.has(line.clue - getWaterCount(part, level)),
  );
};

const LINE_TECHNIQUES: Readonly<
  Record<Exclude<Technique, 'whatIf'>, LineTechnique>
> = {
  finishLine: limitFinishedLine,
  lineLimit: limitByClue,
  combinations: limitByCombinations,
};

function findLineStep(
  geometry: PuzzleGeometry,
  ranges: readonly LevelRange[],
  technique: Exclude<Technique, 'whatIf'>,
): Step | null {
  const getAllowedLevels = LINE_TECHNIQUES[technique];
  for (const [lineIdx, line] of geometry.lines.entries()) {
    const limits = getWaterLimits(line, ranges);
    if (limits.minCount === limits.maxCount) continue;
    for (const part of line.parts) {
      const { aquariumIdx } = part;
      const range = getRange(ranges, aquariumIdx);
      if (range.minLevel === range.maxLevel) continue;
      const allowed = getAllowedLevels(line, part, ranges, limits);
      if (allowed === null) continue;
      if (allowed.maxLevel < range.maxLevel) {
        const level = allowed.maxLevel;
        return { technique, aquariumIdx, cellMark: 'dry', level, lineIdx };
      }
      if (allowed.minLevel > range.minLevel) {
        const level = allowed.minLevel;
        return { technique, aquariumIdx, cellMark: 'water', level, lineIdx };
      }
    }
  }
  return null;
}

/** Returns new ranges with the step applied. */
export function applyStep(
  ranges: readonly LevelRange[],
  step: Step,
): readonly LevelRange[] {
  return ranges.map((range, aquariumIdx) => {
    if (aquariumIdx !== step.aquariumIdx) return range;
    return step.cellMark === 'water'
      ? { ...range, minLevel: step.level }
      : { ...range, maxLevel: step.level };
  });
}

/**
 * Follows a trial with lineLimit until a line is impossible. Returns that line, or -1.
 * lineLimit also finds every finishLine step.
 */
function findTrialImpossibleLineIdx(
  geometry: PuzzleGeometry,
  trialRanges: readonly LevelRange[],
): number {
  let ranges = trialRanges;
  for (;;) {
    const impossibleLineIdx = findImpossibleLineIdx(geometry, ranges);
    if (impossibleLineIdx >= 0) return impossibleLineIdx;
    const step = findLineStep(geometry, ranges, 'lineLimit');
    if (step === null) return -1;
    ranges = applyStep(ranges, step);
  }
}

function findWhatIfStep(
  geometry: PuzzleGeometry,
  ranges: readonly LevelRange[],
): Step | null {
  const technique = 'whatIf';
  for (const [aquariumIdx, { minLevel, maxLevel }] of ranges.entries()) {
    const findTrialLine = (cellMark: CellMark, level: number): number =>
      findTrialImpossibleLineIdx(
        geometry,
        applyStep(ranges, {
          technique,
          aquariumIdx,
          cellMark,
          level,
          lineIdx: -1,
        }),
      );
    // The lowest impossible water level rules out the most cells.
    for (let level = minLevel + 1; level <= maxLevel; level++) {
      const lineIdx = findTrialLine('water', level);
      if (lineIdx >= 0) {
        return {
          technique,
          aquariumIdx,
          cellMark: 'dry',
          level: level - 1,
          lineIdx,
        };
      }
    }
    for (let level = maxLevel - 1; level >= minLevel; level--) {
      const lineIdx = findTrialLine('dry', level);
      if (lineIdx >= 0) {
        return {
          technique,
          aquariumIdx,
          cellMark: 'water',
          level: level + 1,
          lineIdx,
        };
      }
    }
  }
  return null;
}

/**
 * The first step that `technique` finds, or null. Order: lines (rows, then columns), then
 * aquariums by index, then X before water. whatIf goes over the aquariums only.
 */
export function findStep(
  geometry: PuzzleGeometry,
  ranges: readonly LevelRange[],
  technique: Technique,
): Step | null {
  return technique === 'whatIf'
    ? findWhatIfStep(geometry, ranges)
    : findLineStep(geometry, ranges, technique);
}

/**
 * Solves the puzzle with the allowed techniques. Returns the water level of each
 * aquarium, or null when the techniques do not find every water level or the clues contradict each other.
 * The solver always applies the simplest allowed technique that finds a step.
 */
export function solveByLogic(
  geometry: PuzzleGeometry,
  techniques: readonly Technique[],
): readonly number[] | null {
  const orderedTechniques = TECHNIQUE_ORDER.filter((technique) =>
    techniques.includes(technique),
  );
  let ranges = getLevelRanges(geometry, []);
  for (;;) {
    if (findImpossibleLineIdx(geometry, ranges) >= 0) return null;
    let step: Step | null = null;
    for (const technique of orderedTechniques) {
      step = findStep(geometry, ranges, technique);
      if (step !== null) break;
    }
    if (step === null) break;
    ranges = applyStep(ranges, step);
  }
  if (ranges.some(({ minLevel, maxLevel }) => minLevel !== maxLevel)) {
    return null;
  }
  return ranges.map(({ minLevel }) => minLevel);
}

/** True when the allowed techniques find every water level. */
export function isSolvableByLogic(
  geometry: PuzzleGeometry,
  techniques: readonly Technique[],
): boolean {
  return solveByLogic(geometry, techniques) !== null;
}
