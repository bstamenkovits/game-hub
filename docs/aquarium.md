# Aquarium reference

The code of the Aquarium game is in `src/games/aquarium/`.

## Rules

The grid is divided into aquariums. An aquarium is a connected region of at least two cells. The player fills aquariums with water. A solved grid follows these rules:

1. Each row and each column has exactly as many water cells as its clue says.
2. Water settles. If a cell has water, all cells of its aquarium in the same row and in lower rows have water. This also applies to separate arms of one aquarium.

An aquarium can be empty, partly full, or full. Every puzzle has exactly one solution.

## Files

| Path                 | Contents                                                                                                    |
| -------------------- | ----------------------------------------------------------------------------------------------------------- |
| `logic/rng.ts`       | Seeded PRNG (mulberry32): `getNextRandom`, `getRandomInt`, `shuffle`. A copy of the Takuzu file.            |
| `logic/board.ts`     | Types `Size` and `Puzzle`. `SIZES`, `isSize`, `getCellCount`, `getRowIdx`, `getColIdx`, `getLineIdxs`.      |
| `logic/aquariums.ts` | Types `Aquarium`, `AquariumMark`, `CellMark`. `getAquariums`, `getCellMarks`, `tapMark`, `getWallSegments`. |
| `logic/checks.ts`    | `countLineWater`, `getClueStatus`, `isBoardSolved`.                                                         |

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
