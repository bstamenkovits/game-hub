# Aquarium reference

The Aquarium game is at `/games/aquarium`. Its code is in `src/games/aquarium/`.

## Rules

The grid is divided into aquariums. An aquarium is a connected region of at least two cells. The player fills aquariums with water. A solved grid follows these rules:

1. Each row and each column has exactly as many water cells as its clue says.
2. Water settles. If a cell has water, all cells of its aquarium in the same row and in lower rows have water. This also applies to separate arms of one aquarium.

An aquarium can be empty, partly full, or full. Every puzzle has exactly one solution.

## Files

| Path                    | Contents                                                                                                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `logic/rng.ts`          | Seeded PRNG (mulberry32): `getNextRandom`, `getRandomInt`, `shuffle`. A copy of the Takuzu file.                                            |
| `logic/board.ts`        | Types `Size` and `Puzzle`. `SIZES`, `isSize`, `getCellCount`, `getRowIdx`, `getColIdx`, `getLineIdxs`.                                      |
| `logic/aquariums.ts`    | Types `Aquarium`, `CellMark`, `CellMarks`. `getAquariums`, `isConnected`, `createEmptyCellMarks`, `createLevelMarks`, `getWallSegments`.    |
| `logic/checks.ts`       | `countLineWater`, `getClueStatus`, `findConflictIdxs`, `isBoardSolved`.                                                                     |
| `logic/solver.ts`       | `countSolutions(puzzle, limit)`.                                                                                                            |
| `logic/logicSolver.ts`  | `Technique`, `TECHNIQUE_ORDER`, `createPuzzleGeometry`, `findStep`, `solveByLogic`, `isSolvableByLogic`. See [Logic solver](#logic-solver). |
| `logic/generate.ts`     | `Level`, `LEVELS`, `LEVEL_TECHNIQUES`, `MAX_ATTEMPTS`, `generatePuzzle(size, level, rngState)`. See [Generator](#generator).                |
| `logic/hint.ts`         | `Hint`, `NO_HINT_TEXT`, `getHint(puzzle, cellMarks, solution)`. See [Hints](#hints).                                                        |
| `logic/game.ts`         | State, actions, and the reducer `reduceAquarium`. See [State and actions](#state-and-actions).                                              |
| `logic/save.ts`         | `createSave`, `parseSave`, `createSettings`, `parseSettings`. See [Save format](#save-format).                                              |
| `logic/messages.ts`     | `SOLVED_MESSAGE`.                                                                                                                           |
| `storage.ts`            | `localStorage` I/O for the save and the settings.                                                                                           |
| `useAquariumEffects.ts` | All side effects: writes and deletes the save, writes the settings.                                                                         |
| `AquariumScreen.tsx`    | Route component. Holds the state hook. The `createSeed` prop sets the seed source.                                                          |
| `components/`           | `AquariumPicker`, `AquariumBoard`, `AquariumCell`, `AquariumClue`, `ConfirmDialog`, `SolvedDialog`, `icons`.                                |
| `aquarium.css`          | All styles. Class names start with `aquarium-`.                                                                                             |

## Grid model

`Puzzle` is the fixed part of a game:

| Field          | Contents                                                                                      |
| -------------- | --------------------------------------------------------------------------------------------- |
| `size`         | `6`, `8`, `10`, or `12`.                                                                      |
| `aquariumIdxs` | The aquarium index of each cell, row-major. The indices start at 0 and have no gaps.          |
| `clues`        | `2 * size` numbers: the row clues, then the column clues. This is the order of `getLineIdxs`. |

The marks of the player are `CellMarks`: one value per cell, row-major. The values are `'water'`, `'dry'` (a cross), and `null` (empty). A tap changes one cell only, so the marks can break the settling rule.

A solution is one water level per aquarium: the number of its rows with water, counted from the bottom.

### Conflicts

`findConflictIdxs` gives the crosses that contradict water: the same aquarium has water in the same row or in a higher row. An empty cell is never a conflict.

### Clue status

`getClueStatus` gives the status of a line:

| Status     | Condition                                                  |
| ---------- | ---------------------------------------------------------- |
| `error`    | More water than the clue, or too many X to reach the clue. |
| `complete` | The number of water cells is equal to the clue.            |
| `open`     | All other cases.                                           |

`isBoardSolved` is true when every line has exactly its clue count of water and all water is settled. Crosses are not needed.

## Levels

| Level  | Techniques                                  |
| ------ | ------------------------------------------- |
| Easy   | `finishLine`                                |
| Medium | Easy techniques and `lineLimit`             |
| Hard   | Medium techniques, `combinations`, `whatIf` |

Every puzzle is solvable by logic alone. The techniques of its level are sufficient. A Medium or Hard puzzle is not solvable with the techniques of the next-lower level. A Hard puzzle thus needs `combinations` or `whatIf`, or both.

### Generator

`generatePuzzle(size, level, rngState)` works in these steps:

1. Pick random start cells, one per aquarium. The number of start cells comes from the size and the level.
2. Each free cell joins the aquarium of a random neighbor, until no cell is free.
3. An aquarium of one cell joins a random neighbor.
4. Pick a random water level for each aquarium. The clues come from these levels. A puzzle without water is rejected, because it is solved from the start.
5. Accept the puzzle if the techniques of the level solve it, and the techniques of the next-lower level do not. Else start again from step 1.

After `MAX_ATTEMPTS` (5000) attempts, `generatePuzzle` returns the last puzzle that the techniques of the level solve. If there is none, it throws an error.

Average cells per aquarium (`AVERAGE_AQUARIUM_CELLS`):

| Size | Easy | Medium | Hard |
| ---- | ---- | ------ | ---- |
| 6    | 5    | 5      | 3    |
| 8    | 6    | 5      | 4    |
| 10   | 7    | 6      | 5    |
| 12   | 8    | 6      | 5    |

A change of these values changes the number of attempts. Measured with 60 seeds per size and level on a development machine:

- No puzzle is a fallback.
- The slowest puzzle is a 6x6 Hard: 35 ms and 1169 attempts. The median for 6x6 Hard is 209 attempts.
- All other sizes and levels need less than 15 ms and at most 217 attempts.

### Logic solver

The logic solver knows the lowest and the highest possible water level of each aquarium. A technique raises a lowest level (water) or lowers a highest level (X). `getLevelRanges` gets these levels from the marks of the player, so the hints use the same code.

| Technique      | Rule                                                                                                                                         |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `finishLine`   | The line has its clue count of water, so its open cells are X. Or it needs all open cells, so they are water.                                |
| `lineLimit`    | Water in one aquarium gives the line more than its clue. Or the line cannot reach its clue without water in that aquarium.                   |
| `combinations` | Only some combinations of water levels give the line exactly its clue. A cell that no combination fills is X. A cell that all fill is water. |
| `whatIf`       | A trial level leads to a line that cannot match its clue. The trial uses only `finishLine` and `lineLimit`.                                  |

`combinations` finds steps only in rows. In a column, each level adds at most one water cell, so `lineLimit` already finds every step.

`findStep(geometry, ranges, technique)` returns the first step of one technique. It goes over the lines (rows, then columns), then over the aquariums by index, and looks for X before water. `whatIf` goes over the aquariums only.

`solveByLogic(geometry, techniques)` applies the simplest allowed technique that finds a step, until there is no step. It returns the water level of each aquarium, or `null` when a water level stays open. All techniques are sound, so a full result is the only solution.

`createPuzzleGeometry(puzzle)` prepares the data that the solver reads often. Create it once per puzzle.

`countSolutions(puzzle, limit)` counts solutions by backtracking. It does not use the logic solver. The tests use it to check that each puzzle has exactly one solution.

## Screen behavior

| Input                 | Result                                                                        |
| --------------------- | ----------------------------------------------------------------------------- |
| Tap a size or a level | Selects that size or level on the picker.                                     |
| Tap **Start**         | Starts a new game with the selected size and level.                           |
| Tap a cell            | Cycles this cell: empty, cross, water, empty. No other cell changes.          |
| Drag over cells       | Gives several cells the same mark. See [Drag](#drag).                         |
| Tap **New game**      | Opens the discard dialog if the board has a mark. Otherwise opens the picker. |
| Tap **Hint**          | Shows one hint. See [Hints](#hints). The board does not change.               |

The picker opens with the size and level of the last started game. Without saved settings, it opens with 6x6 Easy.

When all clues match and the water is settled, the game is solved. The cells and the **Hint** button are disabled, and the solved dialog opens. **Close** keeps the solved board visible. **New game** opens the picker. A save that loads as solved does not open the dialog.

### Drag

The first cell sets what the drag does. The drag gives the next mark in the tap order:

| First cell | Result      |
| ---------- | ----------- |
| Empty      | Crosses     |
| Cross      | Water       |
| Water      | Empty cells |

A drag changes only cells that have the same mark as the first cell had. All other marks stay. The path between two pointer positions is filled, so a fast drag skips no cells.

A press becomes a drag when it reaches another cell. Until then the board does not change, and the release is a tap. Only the first finger counts. If a drag solves the game, the rest of the drag does nothing.

`GameState.stroke` holds the press. `AquariumBoard` finds the cell from the pointer position, because a touch sends all its events to the cell where it started. A browser can send a click after a short drag. The reducer ignores this click.

### Layout

The layout is the same as in Takuzu, with one difference: the column clues are above the board, and the row clues are at the left. Clues and board together are one square, at most 480 px wide. The clue column is as wide as one cell.

On a 390 px wide screen, a 12x12 cell is about 28 px wide.

1 px grid lines separate the cells of one aquarium. 3 px walls separate the aquariums. The outer edge of the board has no wall. One SVG layer above the cells draws the walls. It does not catch taps.

Water fills the full cell. A cross is small and red, in the cell center, 15% of the cell width.

The cell labels for screen readers include the aquarium number, which starts at 1, for example "Row 1, column 2, aquarium 3, water".

### Colors

| Part                | Dark theme | Light theme |
| ------------------- | ---------- | ----------- |
| Background          | `#111111`  | `#ffffff`   |
| Empty cell          | `#2c2c2e`  | `#f2f2f7`   |
| Grid line           | `#1a1a1a`  | `#d4d4dc`   |
| Wall                | `#a1a1aa`  | `#3a3a3c`   |
| Water               | `#2f7fd1`  | `#5aaef0`   |
| Cross               | `#ff6b6b`  | `#d70015`   |
| Conflict            | `#6e2a2e`  | `#f6c9cb`   |
| Clue error          | `#ff6b6b`  | `#d70015`   |
| Dimmed clue         | `#6b6b70`  | `#a1a1aa`   |
| Hint frame          | `#6cb6ff`  | `#0a66e8`   |
| Hint frame on water | `#f5f5f5`  | `#1c1c1e`   |
| Hint reason         | `#3f5f91`  | `#b9d3fa`   |

### Clue marks

The board gets the status of each clue on every render. See [Clue status](#clue-status). An `error` clue is red. A `complete` clue is dimmed. A dimmed clue does not mean that the correct cells have water.

### Conflict marks

Each cross from `findConflictIdxs` gets a background in the conflict color. The water does not change. See [Conflicts](#conflicts).

### Hint marks

| Mark        | Cells                                                                                         | Look                                   |
| ----------- | --------------------------------------------------------------------------------------------- | -------------------------------------- |
| Hint target | The targets of a `deduction` or `wrongMark` hint                                              | A frame in the hint frame color.       |
| Preview     | The targets of a `deduction` hint                                                             | The water or the cross at 40% opacity. |
| Hint reason | The clue, the empty cells, and the crosses of the line in the text. None for a settling hint. | A background in the hint reason color. |

Water cells of the reason line do not change. A tap on a cell clears the hint. A reload does not restore it.

## Hints

The reducer solves the puzzle with all four techniques, for every level. Then it calls `getHint(puzzle, cellMarks, solution)`. The solution is not stored.

`getHint` returns the first match in this order:

| Order | Case                                                  | `kind`        | Target                          |
| ----- | ----------------------------------------------------- | ------------- | ------------------------------- |
| 1     | The board is solved.                                  | none (`null`) | none                            |
| 2     | The solution is `null`.                               | `unavailable` | none                            |
| 3     | A mark differs from the solution.                     | `wrongMark`   | The first wrong cell, row-major |
| 4     | Water or a cross decides empty cells of its aquarium. | `deduction`   | These empty cells               |
| 5     | A technique finds a step.                             | `deduction`   | All cells that the step changes |

For case 4, the first aquarium by index wins, and water comes before crosses. Water decides the cells beside and below it. A cross decides the cells beside and above it.

For case 5, the order is the order of `findStep`. See [Logic solver](#logic-solver). If logic solves the empty board, a technique also finds a step from every board with correct marks. Thus there is no fallback hint.

Rows and columns count from 1. For a column, the texts say "Column N" and "column N". K is the clue. The texts call a cross "X".

| Case                  | Text                                                                         |
| --------------------- | ---------------------------------------------------------------------------- |
| Settling, X           | "Water settles in an aquarium. So these cells are X."                        |
| Settling, water       | "Water settles in an aquarium. So these cells are water."                    |
| `finishLine`, X       | "Row N already has its K water cells. So these cells are X."                 |
| `finishLine`, water   | "Row N needs all its open cells to reach K. So these cells are water."       |
| `lineLimit`, X        | "Water here gives row N more than K water cells. So these cells are X."      |
| `lineLimit`, water    | "Without water here, row N cannot reach K. So these cells are water."        |
| `combinations`, X     | "Row N can reach exactly K only without water here. So these cells are X."   |
| `combinations`, water | "Row N can reach exactly K only with water here. So these cells are water."  |
| `whatIf`, X           | "Water here makes row N impossible after a few steps. So these cells are X." |
| `whatIf`, water       | "X here makes row N impossible after a few steps. So these cells are water." |
| `wrongMark`           | "This water is wrong." or "This X is wrong."                                 |
| `unavailable`         | "No hint available."                                                         |

`hint.test.ts` plays every size and level for seeds 1 and 2024 hint by hint, from the empty board and from random correct marks.

## State and actions

`reduceAquarium(state, action)` is the reducer. The state is `{ screen: 'picker', size, level }` or `{ screen: 'game', game }`. When an action changes nothing, the reducer returns the same state object.

| Action              | Fields    | Handled on |
| ------------------- | --------- | ---------- |
| `pickSize`          | `size`    | Picker     |
| `pickLevel`         | `level`   | Picker     |
| `start`             | `seed`    | Picker     |
| `tapCell`           | `cellIdx` | Game       |
| `startStroke`       | `cellIdx` | Game       |
| `extendStroke`      | `cellIdx` | Game       |
| `endStroke`         |           | Game       |
| `requestHint`       |           | Game       |
| `requestNewGame`    |           | Game       |
| `confirmNewGame`    |           | Game       |
| `cancelNewGame`     |           | Game       |
| `closeSolvedDialog` |           | Game       |

The reducer ignores an action on the screen that does not handle it. The game state does not hold the solution.

## Save format

The game save is JSON in `localStorage` under the key `game-hub:aquarium:save`.

| Field          | Type                                               |
| -------------- | -------------------------------------------------- |
| `version`      | `2`                                                |
| `size`         | `6`, `8`, `10`, or `12`                            |
| `level`        | `'easy'`, `'medium'`, or `'hard'`                  |
| `aquariumIdxs` | `size * size` aquarium indices                     |
| `clues`        | `2 * size` numbers from `0` to `size`              |
| `cellMarks`    | `size * size` marks: `'water'`, `'dry'`, or `null` |

The save does not hold the solution, the press, the hint, or the dialog state. `parseSave` sets `solved` from the marks. Version 1 had two row counts per aquarium. `parseSave` discards version 1 saves.

`useAquariumEffects` writes the save after every state change while a game that is not solved shows. It deletes the save on the picker and when the game is solved. Storage errors, such as a full or blocked `localStorage`, are ignored.

`parseSave` rejects a save in these cases:

- The version is not `2`.
- A field is missing or has the wrong type, length, or range.
- The aquarium indices have a gap.
- An aquarium has fewer than two cells or is not connected.

### Settings

The settings are JSON in `localStorage` under the key `game-hub:aquarium:settings`: `{ version: 1, size, level }`. They hold the size and level of the last started game. `useAquariumEffects` writes them when a game shows. `parseSettings` rejects settings with another version, an unsupported size, or an unknown level.
