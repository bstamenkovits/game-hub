import { getSideNeighborIdxs, type RegionMap, type Size } from './board';

/** Number of region colors. The stylesheet has one class for each. */
export const REGION_COLOR_COUNT = 6;

function findNeighborRegions(
  regions: RegionMap,
  size: Size,
): readonly ReadonlySet<number>[] {
  const neighborRegions = Array.from({ length: size }, () => new Set<number>());
  regions.forEach((regionIdx, cellIdx) => {
    for (const neighborIdx of getSideNeighborIdxs(cellIdx, size)) {
      const neighborRegionIdx = regions[neighborIdx];
      if (neighborRegionIdx !== undefined && neighborRegionIdx !== regionIdx) {
        neighborRegions[regionIdx]?.add(neighborRegionIdx);
      }
    }
  });
  return neighborRegions;
}

/**
 * Gives a color index to each region. Regions that share an edge get different colors. The same
 * map always gets the same colors. A map on a plane needs at most 4 colors, so the search
 * always succeeds.
 */
export function getRegionColorIdxs(
  regions: RegionMap,
  size: Size,
): readonly number[] {
  const neighborRegions = findNeighborRegions(regions, size);

  const assignColors = (
    colorIdxs: readonly number[],
  ): readonly number[] | null => {
    const regionIdx = colorIdxs.length;
    if (regionIdx === size) return colorIdxs;
    const usedColorIdxs = new Set(
      [...(neighborRegions[regionIdx] ?? [])].map(
        (neighborIdx) => colorIdxs[neighborIdx],
      ),
    );
    for (let i = 0; i < REGION_COLOR_COUNT; i++) {
      // Starts at another color for each region, so the board uses all colors.
      const colorIdx = (regionIdx + i) % REGION_COLOR_COUNT;
      if (!usedColorIdxs.has(colorIdx)) {
        const result = assignColors([...colorIdxs, colorIdx]);
        if (result !== null) return result;
      }
    }
    return null;
  };

  return assignColors([]) ?? regions.slice(0, size).map(() => 0);
}
