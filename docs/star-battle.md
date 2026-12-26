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

## Levels

A level is the set of techniques that a puzzle can need. A Medium or Hard puzzle always needs a technique of its own level.

| Level  | Added techniques                                           |
| ------ | ---------------------------------------------------------- |
| Easy   | `starNeighbors`, `unitFull`, `lastCells`, `unitPlacements` |
| Medium | `confinement`                                              |
| Hard   | `multiConfinement`                                         |

### Logic solver

`logicSolver.ts` solves a puzzle without guessing. All techniques are sound, so a puzzle that the solver finishes has exactly one solution.

| Technique          | Rule                                                                                                                                                                                         |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `starNeighbors`    | A cell that touches a star holds no star.                                                                                                                                                    |
| `unitFull`         | A unit has all its stars. Its other cells hold no star.                                                                                                                                      |
| `lastCells`        | A unit has as many open cells as missing stars. These cells are stars.                                                                                                                       |
| `unitPlacements`   | The solver looks at every way to place the missing stars of a unit. A cell that each way blocks holds no star. A cell that each way uses is a star.                                          |
| `confinement`      | All open cells of a region are in one row or column, and both miss the same number of stars. The other cells of the row or column hold no star. Also with the region and the line exchanged. |
| `multiConfinement` | The same rule for 2 to 4 adjacent rows or columns and a group of regions.                                                                                                                    |

- `findNextStep` returns the simplest next step for a board, with the cells that prove it.
- `solveByLogic` solves a puzzle from the empty board. The generator and the hints use the same technique code.
- `workBoard.ts` holds the fast, mutable board of the solvers. Cell sets are bit masks.

### Exact solver

`findSolutions` in `solver.ts` finds all solutions by search, up to a limit. Only tests use it, to prove that a puzzle has one solution.
