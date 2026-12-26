import { describe, expect, it } from 'vitest';
import { getSideNeighborIdxs } from './board';
import { PUZZLE_FIXTURES } from './puzzleFixtures';
import { REGION_COLOR_COUNT, getRegionColorIdxs } from './regionColors';

describe('getRegionColorIdxs', () => {
  it.each(PUZZLE_FIXTURES)(
    'gives different colors to regions with a common edge: $puzzle.size x $puzzle.size, $puzzle.starCount star, $puzzle.level',
    ({ puzzle }) => {
      const { regions, size } = puzzle;
      const colorIdxs = getRegionColorIdxs(regions, size);

      expect(colorIdxs).toHaveLength(size);
      expect(
        colorIdxs.every(
          (colorIdx) => colorIdx >= 0 && colorIdx < REGION_COLOR_COUNT,
        ),
      ).toBe(true);
      regions.forEach((regionIdx, cellIdx) => {
        for (const neighborIdx of getSideNeighborIdxs(cellIdx, size)) {
          const neighborRegionIdx = regions[neighborIdx] ?? -1;
          if (neighborRegionIdx !== regionIdx) {
            expect(colorIdxs[neighborRegionIdx]).not.toBe(colorIdxs[regionIdx]);
          }
        }
      });
      expect(getRegionColorIdxs(regions, size)).toEqual(colorIdxs);
    },
  );
});
