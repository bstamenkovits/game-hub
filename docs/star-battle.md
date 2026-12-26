# Star Battle reference

This page describes the Star Battle game in `src/games/star-battle/`.

## Rules

- The grid has size × size cells and is divided into `size` connected regions.
- Each row, column, and region holds the same number of stars: the star count.
- Stars do not touch, also not diagonally.
- Each puzzle has exactly one solution.

| Size  | Star count |
| ----- | ---------- |
| 6×6   | 1          |
| 8×8   | 1          |
| 10×10 | 1 or 2     |
| 12×12 | 1 or 2     |

With 2 stars, 6×6 has no valid board and 8×8 has only two. `isStarCountAllowed` holds this limit.

## Board model

- A board is an array of size × size cells in row-major order.
- A cell is `null` (empty), `'mark'` (the player's note "no star here"), or `'star'`.
- `RegionMap` holds the region index of each cell. The region map is the puzzle. There are no given cells.
- A unit is a row, a column, or a region. `getUnitIdxs` lists the rows, then the columns, then the regions.

## Rule check

- `findRuleBreakIdxs` returns the stars that touch another star, and all stars of a unit with too many stars.
- Marks and empty cells never break a rule.
- `isBoardSolved` is true when all stars are placed and no star breaks a rule. Marks are not necessary.
