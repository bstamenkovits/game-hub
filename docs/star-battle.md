# Star Battle reference

This page describes the Star Battle game in `src/games/star-battle/`.

## Files

| Path                      | Contents                                                          |
| ------------------------- | ----------------------------------------------------------------- |
| `StarBattleScreen.tsx`    | The screen: picker, loading view, and game.                       |
| `useStarBattleEffects.ts` | All side effects: save, settings, generation, and drag.           |
| `startGeneration.ts`      | Starts and stops the worker.                                      |
| `generator.worker.ts`     | The web worker.                                                   |
| `storage.ts`              | `localStorage` access.                                            |
| `star-battle.css`         | All styles. Class names start with `star-battle-`.                |
| `components/`             | Components without hooks.                                         |
| `logic/`                  | Pure game logic. `puzzleFixtures.ts` holds puzzles for the tests. |

`rng.ts`, the dialogs, and the icons are copies from Takuzu.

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

## Puzzle generation

`generatePuzzle(request, seed)` in `generate.ts` makes a puzzle. The same seed gives the same puzzle.

1. Place all stars at random by the row, column, and touch rules. This is the solution.
2. Give each region its stars. For 2 stars, a path joins them. Then grow the regions at random until no cell is left.
3. Run the logic solver of the level. The score is the number of cells that stay open.
4. Move a random open cell to a neighbor region. Undo the move if the score increases. Stars never move, and regions stay connected.
5. Repeat step 4 until the score is 0. After 150 moves without a better score, start again at step 1.
6. For Medium and Hard, start again at step 1 if the lower level solves the puzzle.

The function has no time limit.

Generation time in milliseconds, measured with Node.js on the development Mac (seeds 1 to 100). The limit is 10,000 ms for p95.

| Size  | Stars | Level  | Median | p95   | Maximum |
| ----- | ----- | ------ | ------ | ----- | ------- |
| 6×6   | 1     | Easy   | 0      | 2     | 4       |
| 6×6   | 1     | Medium | 1      | 3     | 6       |
| 6×6   | 1     | Hard   | 5      | 21    | 35      |
| 8×8   | 1     | Easy   | 4      | 19    | 40      |
| 8×8   | 1     | Medium | 6      | 20    | 27      |
| 8×8   | 1     | Hard   | 14     | 80    | 158     |
| 10×10 | 1     | Easy   | 27     | 157   | 228     |
| 10×10 | 1     | Medium | 31     | 130   | 163     |
| 10×10 | 1     | Hard   | 49     | 239   | 617     |
| 10×10 | 2     | Easy   | 11     | 48    | 79      |
| 10×10 | 2     | Medium | 25     | 124   | 202     |
| 10×10 | 2     | Hard   | 22     | 92    | 173     |
| 12×12 | 1     | Easy   | 506    | 2,025 | 3,817   |
| 12×12 | 1     | Medium | 151    | 700   | 1,059   |
| 12×12 | 1     | Hard   | 243    | 1,012 | 2,096   |
| 12×12 | 2     | Easy   | 916    | 4,167 | 5,500   |
| 12×12 | 2     | Medium | 907    | 3,438 | 6,638   |
| 12×12 | 2     | Hard   | 519    | 1,910 | 3,129   |

The exact solver confirmed one solution for each of these 1,800 puzzles.

## Hints

`getHint(puzzle, board, solution)` in `hint.ts` returns one hint. A hint never changes the board.

It checks these cases in order and returns the first match:

1. A star that is not in the solution: "This star is wrong."
2. A mark on a star of the solution: "This × is wrong."
3. The simplest logic step. It names one or more cells that are stars or cannot hold a star, and the cells that prove it.
4. The first missing star of the solution: "No simple step found. This cell must be a star."

If the logic solver cannot solve the puzzle, the text is "No hint available." This occurs only for a changed save.

The techniques `starNeighbors` and `unitFull` never show as a hint. `getHint` applies them to an internal copy of the board and shows the next step after them. A player who does not use marks also gets useful hints.

Rows and columns have numbers in the text, from 1. Regions have no numbers on the board, so the text says "the highlighted region".

## State and actions

`logic/game.ts` holds the state and the pure reducer `reduceStarBattle`. The reducer returns the same object when nothing changes.

| Screen       | State                                                                                                 |
| ------------ | ----------------------------------------------------------------------------------------------------- |
| `picker`     | `size`, `starCount`, `level`                                                                          |
| `generating` | `size`, `starCount`, `level`, `seed`, `failed`                                                        |
| `game`       | `size`, `starCount`, `level`, `regions`, `cells`, `solved`, `confirmOpen`, `solvedDialogOpen`, `hint` |

| Action              | Data               | Effect                                                                                               |
| ------------------- | ------------------ | ---------------------------------------------------------------------------------------------------- |
| `pickSize`          | `size`             | Changes the size. Sets the star count to 1 if the size does not allow 2.                             |
| `pickStarCount`     | `starCount`        | Changes the star count, if the size allows it.                                                       |
| `pickLevel`         | `level`            | Changes the level.                                                                                   |
| `start`             | `seed`             | Shows the loading view. The effects hook starts the worker.                                          |
| `puzzleReady`       | `seed`, `regions`  | Opens the game. Ignored if the seed is not the current one.                                          |
| `generationFailed`  | `seed`             | Shows the error. Ignored if the seed is not the current one.                                         |
| `cancelGeneration`  |                    | Goes back to the picker.                                                                             |
| `tapCell`           | `cellIdx`          | Changes the cell: empty, mark, star, empty. Clears the hint. The last correct star solves the board. |
| `paintCells`        | `cellIdxs`, `mode` | `mark` adds marks to empty cells. `erase` removes marks. Stars never change. Clears the hint.        |
| `requestHint`       |                    | Shows a hint.                                                                                        |
| `requestNewGame`    |                    | Opens the confirm dialog if the board has a star or a mark and is not solved. Else shows the picker. |
| `confirmNewGame`    |                    | Shows the picker.                                                                                    |
| `cancelNewGame`     |                    | Closes the confirm dialog.                                                                           |
| `closeSolvedDialog` |                    | Closes the solved dialog. The board stays.                                                           |

## Save format

`storage.ts` reads and writes `localStorage`. If storage is blocked, the game works without a save.

| Key                             | Content                                                              |
| ------------------------------- | -------------------------------------------------------------------- |
| `game-hub:star-battle:save`     | `version` (1), `size`, `starCount`, `level`, `regions`, `cells`      |
| `game-hub:star-battle:settings` | `version` (1), `size`, `starCount`, `level` of the last started game |

- `parseSave` rejects a wrong version or shape, a star count that the size does not allow, and regions that are not connected.
- Dialogs and hints are not saved. The save is deleted when the game is solved and when the picker or the loading view shows.

## Worker

`startGeneration.ts` starts `generator.worker.ts` with the request and the seed, and returns a function that stops the worker. The page stays responsive during the generation. The service worker caches the worker file, so generation also works offline.

A new version of the app can remove the old worker file while the app is open. Then the generation fails, and the error text tells the player to restart the app.

## Board colors

- `getRegionColorIdxs` in `regionColors.ts` gives one of 6 colors to each region. Regions that share an edge have different colors. Two separate regions can have the same color.
- The colors are CSS variables in `star-battle.css`, with a dark set and a light set.
- A 3 px line separates the regions. It is centered on the 1 px grid gap, so it does not move the cell content.
- A star is a filled circle at 60% of the cell. A mark is a small red × at 15% of the cell.

A cell background shows the first match:

1. Red: the star breaks a rule.
2. Blue: the cell proves the shown hint.
3. The region color.

A frame shows the target cells of a hint, with a faded star or × inside.

## Screen behavior

- **Picker:** size, star count, and level. The default is the last started game, or 6×6, 1 star, Easy. On 6×6 and 8×8, **2 stars** is disabled.
- **Loading view:** a spinner and **Cancel**. After an error, it shows a text and **Back**.
- **Header:** back to games, the size, star count, and level, and **New game**.
- **Tap:** changes a cell from empty to mark, to star, to empty.
- **Hint:** shows the text above the board. A change of a cell clears the hint.
- **Solved:** the last correct star opens the "Solved" dialog and locks the board.

### Drag

`useStarBattleEffects` handles the pointer events of the board and keeps the drag in a ref.

- A drag starts when the pointer enters a second cell. It also changes the start cell.
- The start cell sets the mode. An empty cell adds marks, a mark removes marks, and a star does nothing. A drag never changes a star.
- `drag.ts` finds the cell from the board rectangle and fills the cells that a fast move skips.
- A drag that leaves the board continues at the cell where it comes back. The cells between are not filled.
- The click that a browser can send after a drag is ignored. A keyboard click is never ignored.
- Only the first pointer counts.
