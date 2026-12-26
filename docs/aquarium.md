# Aquarium reference

The code of the Aquarium game is in `src/games/aquarium/`.

## Rules

The grid is divided into aquariums. An aquarium is a connected region of at least two cells. The player fills aquariums with water. A solved grid follows these rules:

1. Each row and each column has exactly as many water cells as its clue says.
2. Water settles. If a cell has water, all cells of its aquarium in the same row and in lower rows have water. This also applies to separate arms of one aquarium.

An aquarium can be empty, partly full, or full. Every puzzle has exactly one solution.

## Files

| Path                   | Contents                                                                                                                                    |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `logic/rng.ts`         | Seeded PRNG (mulberry32): `getNextRandom`, `getRandomInt`, `shuffle`. A copy of the Takuzu file.                                            |
| `logic/board.ts`       | Types `Size` and `Puzzle`. `SIZES`, `isSize`, `getCellCount`, `getRowIdx`, `getColIdx`, `getLineIdxs`.                                      |
| `logic/aquariums.ts`   | Types `Aquarium`, `AquariumMark`, `CellMark`. `getAquariums`, `getCellMarks`, `tapMark`, `getWallSegments`.                                 |
| `logic/checks.ts`      | `countLineWater`, `getClueStatus`, `isBoardSolved`.                                                                                         |
| `logic/solver.ts`      | `countSolutions(puzzle, limit)`.                                                                                                            |
| `logic/logicSolver.ts` | `Technique`, `TECHNIQUE_ORDER`, `createPuzzleGeometry`, `findStep`, `solveByLogic`, `isSolvableByLogic`. See [Logic solver](#logic-solver). |

## Grid model

`Puzzle` is the fixed part of a game:

| Field          | Contents                                                                                      |
| -------------- | --------------------------------------------------------------------------------------------- |
| `size`         | `6`, `8`, `10`, or `12`.                                                                      |
| `aquariumIdxs` | The aquarium index of each cell, row-major. The indices start at 0 and have no gaps.          |
| `clues`        | `2 * size` numbers: the row clues, then the column clues. This is the order of `getLineIdxs`. |

The marks of the player are one `AquariumMark` per aquarium, not one value per cell:

- `waterRowCount`: rows with water, counted from the bottom of the aquarium.
- `dryRowCount`: rows without water (X), counted from the top of the aquarium.

The sum of the two is at most the height of the aquarium. A mark thus cannot break the settling rule. `getCellMarks` gives the mark of each cell: `'water'`, `'dry'`, or `null`.

### Tap rule

`tapMark` gives the new mark of an aquarium after a tap on one of its rows. The tap mode is `'water'` or `'dry'`.

| Mode  | Cell before    | Result                                           |
| ----- | -------------- | ------------------------------------------------ |
| Water | Empty or X     | This row and all lower rows become water.        |
| Water | Water          | This row and all higher water rows become empty. |
| X     | Empty or water | This row and all higher rows become X.           |
| X     | X              | This row and all lower X rows become empty.      |

All other marks stay.

### Clue status

`getClueStatus` gives the status of a line:

| Status     | Condition                                                  |
| ---------- | ---------------------------------------------------------- |
| `error`    | More water than the clue, or too many X to reach the clue. |
| `complete` | The number of water cells is equal to the clue.            |
| `open`     | All other cases.                                           |

`isBoardSolved` is true when every line has exactly its clue count of water. X marks are not needed.

## Levels

| Level  | Techniques                                  |
| ------ | ------------------------------------------- |
| Easy   | `finishLine`                                |
| Medium | Easy techniques and `lineLimit`             |
| Hard   | Medium techniques, `combinations`, `whatIf` |

### Logic solver

The logic solver knows the lowest and the highest possible water level of each aquarium. A technique raises a lowest level (water) or lowers a highest level (X). The marks of the player give the same two levels, so the hints use the same code.

| Technique      | Rule                                                                                                                                         |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `finishLine`   | The line has its clue count of water, so its open cells are X. Or it needs all open cells, so they are water.                                |
| `lineLimit`    | Water in one aquarium gives the line more than its clue. Or the line cannot reach its clue without water in that aquarium.                   |
| `combinations` | Only some combinations of water levels give the line exactly its clue. A cell that no combination fills is X. A cell that all fill is water. |
| `whatIf`       | A trial level leads to a line that cannot match its clue. The trial uses only `finishLine` and `lineLimit`.                                  |

`combinations` finds steps only in rows. In a column, each level adds at most one water cell, so `lineLimit` already finds every step.

`findStep(geometry, ranges, technique)` returns the first step of one technique. It goes over the lines (rows, then columns), then over the aquariums by index, and looks for X before water. `whatIf` goes over the aquariums only.

`solveByLogic(geometry, techniques)` applies the simplest allowed technique that finds a step, until there is no step. It returns the full marks, or `null` when a water level stays open. All techniques are sound, so a full result is the only solution.

`createPuzzleGeometry(puzzle)` prepares the data that the solver reads often. Create it once per puzzle.

`countSolutions(puzzle, limit)` counts solutions by backtracking. It does not use the logic solver. The tests use it to check that each puzzle has exactly one solution.
