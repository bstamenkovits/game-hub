# Takuzu reference

The Takuzu game is at `/games/takuzu`. Its code is in `src/games/takuzu/`.

## Rules

The player fills a square grid with blue and green tiles. A solved grid follows three rules:

1. No row or column has three or more tiles of the same color next to each other.
2. Each row and each column has the same number of blue and green tiles.
3. No two full rows are equal, and no two full columns are equal.

Every puzzle has exactly one solution.

## Files

| Path                      | Contents                                                                                                                                                    |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `logic/rng.ts`            | Seeded PRNG (mulberry32): `getNextRandom`, `getRandomInt`, `shuffle`. A copy of the Sudoku file.                                                            |
| `logic/board.ts`          | Types `Size`, `Tile`, `Cell`, `Grid`. `SIZES`, `isSize`, `getRowIdx`, `getColIdx`, `getLineIdxs`, `createEmptyGrid`.                                        |
| `logic/checks.ts`         | `mergeBoard`, `isBoardFull`, `findRuleBreakIdxs`, `isBoardSolved`.                                                                                          |
| `logic/solver.ts`         | Work cells (`Int8Array`), `propagateForcedCells`, `countSolutions(grid, size, limit)`.                                                                      |
| `logic/logicSolver.ts`    | `Technique`, `TECHNIQUE_ORDER`, `solveByLogic(grid, size, techniques)`, `isSolvableByLogic(grid, size, techniques)`, `applyTechniqueOnce`.                  |
| `logic/hint.ts`           | `Hint`, `Deduction`, `NO_HINT_TEXT`, `findDeduction`, `findWrongTileIdx`, `getHint(board, solution, size)`. See [Hints](#hints).                            |
| `logic/generate.ts`       | `Level`, `LEVELS`, `LEVEL_TECHNIQUES`, `MAX_ATTEMPTS`, `generatePuzzle(size, level, rngState)`.                                                             |
| `logic/messages.ts`       | `SOLVED_MESSAGE`.                                                                                                                                           |
| `logic/game.ts`           | State types, actions, `createGame`, `createPickerState`, `hasPlayerInput`, `reduceTakuzu`.                                                                  |
| `logic/save.ts`           | `SAVE_VERSION`, `createSave`, `parseSave`, `SETTINGS_VERSION`, `createSettings`, `parseSettings`.                                                           |
| `storage.ts`              | `SAVE_KEY`, `SETTINGS_KEY`, `loadSave`, `writeSave`, `clearSave`, `loadSettings`, `writeSettings`.                                                          |
| `useTakuzuEffects.ts`     | The effects hook: save writes and settings writes.                                                                                                          |
| `TakuzuScreen.tsx`        | The screen. Holds `useReducer` and calls `useTakuzuEffects`.                                                                                                |
| `components/*.tsx`        | `TakuzuPicker`, `TakuzuBoard`, `TakuzuCell`, `ConfirmDialog`, `SolvedDialog`, icons. `ConfirmDialog` is a copy. `icons.tsx` is a copy plus `LightbulbIcon`. |
| `takuzu.css`              | Screen styles. Every class starts with `takuzu-`.                                                                                                           |
| `public/icons/takuzu.svg` | Home page icon: a 4x4 valid Takuzu board in the game style: rings and dots, four lighter given cells.                                                       |

The Takuzu code does not import from `src/games/sudoku/`.

## Grid model

A `Grid` is an array of `size * size` cells in row-major order. The sizes are 6, 8, 10, 12, and 14. A cell holds `'blue'`, `'green'`, or `null` for empty.

`getLineIdxs(size)` returns the cell indices of every line: the rows first, then the columns.

The game state keeps the givens and the player values in two separate grids. `mergeBoard(givens, values)` builds one board from them for the checks. `mergeBoard` throws an error if a player value is on a given cell.

## Levels

| Level  | Techniques                          |
| ------ | ----------------------------------- |
| Easy   | `pair`, `sandwich`, `count`         |
| Medium | Easy techniques and `advancedCount` |
| Hard   | Medium techniques and `uniqueLines` |

The number of givens is not fixed. It depends on the size, the level, and the seed.

Every puzzle is solvable by logic alone, without guessing. The techniques of its level are sufficient. A Medium puzzle needs `advancedCount`: the Easy techniques alone do not solve it. A Hard puzzle needs `uniqueLines`: the Medium techniques alone do not solve it.

`generatePuzzle` works in these steps:

1. Fill a full grid that follows the three rules. The fill uses backtracking with a random tile order and fills forced cells after each choice.
2. Remove cells in a shuffled order. Keep a removal only if `isSolvableByLogic(puzzle, size, LEVEL_TECHNIQUES[level])` returns true.
3. For Medium and Hard, accept the puzzle only if the techniques of the next-lower level do not solve it. Else start again from step 1.

After `MAX_ATTEMPTS` (20) attempts without an accepted puzzle, `generatePuzzle` returns the last attempt. That puzzle is still solvable by logic alone and has exactly one solution.

For seeds 1 and 2024, every size and level generates in less than 70 ms on a development machine. No result for these seeds is a fallback. The test suite checks the 500 ms budget for 14x14 Hard.

### Logic solver

`isSolvableByLogic(grid, size, techniques)` applies the simplest technique in `techniques` that makes progress, in `TECHNIQUE_ORDER`. Each step applies the technique to every row and every column. The solver returns true when the grid is full and breaks no rule.

All techniques are sound. Thus a filled grid is the only solution.

`solveByLogic(grid, size, techniques)` runs the same loop and returns the filled grid, or `null` when the techniques cannot fill the grid. `isSolvableByLogic` calls `solveByLogic`.

| Technique       | Rule                                                                                                                                               |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pair`          | Two tiles of color X are next to each other. The empty cells on both ends get color Y.                                                             |
| `sandwich`      | Two tiles of color X have one empty cell between them. The empty cell gets color Y.                                                                |
| `count`         | A line has `size / 2` tiles of color X. Its empty cells get color Y.                                                                               |
| `advancedCount` | A line needs one more X. For each empty cell: if X there forces Y into all other empty cells and that makes three Y in a row, the cell is Y.       |
| `uniqueLines`   | A line has two empty cells and needs one X and one Y. If one order makes the line equal to a full line of the same direction, use the other order. |

`countSolutions(grid, size, limit)` counts solutions by backtracking. It enforces all three rules. The tests use it to check that each puzzle has exactly one solution. The test for an empty 14x14 grid has a 20 s timeout, because it is slow with coverage on CI runners.

The screen makes the seed for a new game with `crypto.getRandomValues`. The `createSeed` prop of `TakuzuScreen` replaces that source. Tests use `createSeed` to get a fixed puzzle.

## Screen behavior

| Input                 | Result                                                                                                    |
| --------------------- | --------------------------------------------------------------------------------------------------------- |
| Tap a size or a level | Selects that size or level on the picker.                                                                 |
| Tap **Start**         | Starts a new game with the selected size and level.                                                       |
| Tap a cell            | Cycles the cell: empty, blue, green, empty. A tap on a given does nothing. See [Rule check](#rule-check). |
| Tap **New game**      | Opens the discard dialog if the board has a player tile. Otherwise opens the picker.                      |
| Tap **Hint**          | Shows one hint. See [Hints](#hints). The board does not change.                                           |

The picker opens with the size and level of the last started game. Without saved settings, it opens with 6x6 Easy.

When the last tile makes a full board that breaks no rule, the game is solved. The cells and the **Hint** button are disabled. The solved dialog opens. It uses the same style as the discard dialog: the title "Solved" and two buttons:

- **Close**: closes the dialog. The solved board stays visible and locked.
- **New game**: opens the picker.

The reducer sets `solvedDialogOpen` to `true` only on the tap that solves the board. The `closeSolvedDialog` action sets it to `false`. A save that loads as solved does not open the dialog.

While a hint shows, the status line shows the hint text. The status line is empty at all other times.

### Layout

From top to bottom:

1. Header: the **Back to games** button (`<` icon) on the left, the title (for example "Takuzu · 8x8 · Medium") in the center, and the **New game** button (`+` icon) on the right.
2. Message: centered in the space between the header and the board.
3. Board: square, at most 480 px wide, in the vertical center of the screen.
4. The bottom area: the **Hint** button (lightbulb icon) in its center. The bottom area has the same height as the area above the board, so the board stays in the vertical center.

The board is one square with rounded corners and no outer border. 1 px grid lines separate the cells. Each cell is a square in the empty color. A given cell has a lighter background. A cell that breaks a rule has a red background, also on a given cell. For hint marks, see [Hint marks](#hint-marks).

A tile is a circle in the cell center, 60% of the cell. A `blue` tile shows as an outlined ring. A `green` tile shows as a filled orange dot. Givens and player tiles have the same size. The tile values in the logic stay `blue` and `green`. The cell labels for screen readers say `ring` and `dot`, for example "Row 1, column 2, ring, given".

### Colors

| Part        | Dark theme | Light theme |
| ----------- | ---------- | ----------- |
| Background  | `#111111`  | `#ffffff`   |
| Empty cell  | `#2c2c2e`  | `#f2f2f7`   |
| Given cell  | `#3a3a3c`  | `#e2e2ea`   |
| Grid line   | `#1a1a1a`  | `#d4d4dc`   |
| Ring        | `#5ac8e0`  | `#1f9fd0`   |
| Dot         | `#f5a623`  | `#f0a020`   |
| Rule break  | `#6e2a2e`  | `#f6c9cb`   |
| Hint frame  | `#6cb6ff`  | `#0a66e8`   |
| Hint reason | `#3f5f91`  | `#b9d3fa`   |

The app theme comes from the home page toggle. See [Theme](architecture.md#theme).

### Rule check

The board checks the rules live. There is no **Check** button. On every render, `TakuzuBoard` calls `findRuleBreakIdxs` on the merged board and gives each cell that breaks a rule a red background. The marks are not stored in the state.

`findRuleBreakIdxs` marks these cells:

- Every cell of a run of three or more tiles of the same color in a line.
- Every tile of color X in a line with more than `size / 2` tiles of color X.
- Every cell of two equal full rows, or of two equal full columns.

A tile that differs from the solution but breaks no rule is not marked.

A mark goes away as soon as the cell no longer breaks a rule. A solved board has no marks.

## Hints

A tap on **Hint** dispatches `requestHint`. The reducer solves the givens with `solveByLogic(givens, size, TECHNIQUE_ORDER)`. Then it calls `getHint(board, solution, size)` on the merged board. The solution is not stored.

Every generated puzzle is solvable by logic from its givens, so a solution is always found for a generated game. Only a hand-edited save, or a later generator change, can give givens that logic cannot solve.

`getHint` returns the first match in this order:

| Order | Case                                     | `kind`        | Target                          | Reason cells       |
| ----- | ---------------------------------------- | ------------- | ------------------------------- | ------------------ |
| 1     | The board is solved.                     | none (`null`) | none                            | none               |
| 2     | The solution is `null`.                  | `unavailable` | none                            | none               |
| 3     | A player tile differs from the solution. | `wrongTile`   | The first wrong tile, row-major | none               |
| 4     | A technique finds a cell.                | `deduction`   | The found cell                  | See the text table |
| 5     | No technique finds a cell.               | `fallback`    | The first empty cell, row-major | none               |

For case 4, `getHint` tries all five techniques in `TECHNIQUE_ORDER`, for every level. The first technique that finds a cell wins. Inside one technique, the lines go in `getLineIdxs` order (rows, then columns), and the cells go in line order.

The hint texts name the tiles "ring" (`blue`) and "dot" (`green`). Rows and columns count from 1. In the table, X is the tile in the reason and Y is the other tile.

| Case            | Text                                                                                                                   | Reason cells                                                                       |
| --------------- | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `pair`          | "Two Xs are next to each other. A third X makes three in a row, so this cell is a Y."                                  | The two X cells.                                                                   |
| `sandwich`      | "This cell is between two Xs. A X makes three in a row, so this cell is a Y."                                          | The two X cells.                                                                   |
| `count`         | "Row N already has K Xs. So this cell is a Y."                                                                         | The X cells of the line.                                                           |
| `advancedCount` | "Row N needs one more X. A X here makes all other empty cells Ys, which gives three Ys in a row. So this cell is a Y." | The three cells of the first run of three Ys in the trial line. Some can be empty. |
| `uniqueLines`   | "Row N needs one ring and one dot. A X here makes row N equal to row M. So this cell is a Y."                          | The equal full line.                                                               |
| `wrongTile`     | "This X is wrong."                                                                                                     | none                                                                               |
| `fallback`      | "No simple step found. This cell must be a Y."                                                                         | none                                                                               |
| `unavailable`   | "No hint available."                                                                                                   | none                                                                               |

For a column, the texts say "Column N" and "column M".

A `uniqueLines` hint shows only the first of the two empty cells.

`hint.test.ts` plays every size and level for seeds 1 and 2024 hint by hint, until the board is solved. Every hint tile equals the solution tile. No hint in these games is a fallback.

### Hint marks

| Mark        | Cells                                                                  | Look                                                                 |
| ----------- | ---------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Hint target | The target of a `deduction`, `wrongTile`, or `fallback` hint           | A 2 px inset frame in the hint frame color.                          |
| Preview     | The target of a `deduction` or `fallback` hint, when the cell is empty | The tile at 40% opacity.                                             |
| Hint reason | The reason cells of a `deduction` hint                                 | A background in the hint reason color. A rule-break background wins. |

The cell labels for screen readers add these parts:

- ", hint: ring" or ", hint: dot" on a target with a preview.
- ", hint" on a `wrongTile` target.
- ", hint reason" on a reason cell.

### Hint lifetime

- A tap that changes a cell clears the hint.
- A tap on a given keeps the hint.
- **New game** discards the game and the hint.
- A reload does not restore the hint.

There is no hint limit and no hint counter.

## State and actions

`reduceTakuzu(state, action)` is the reducer. The state is `{ screen: 'picker', size, level }` or `{ screen: 'game', game }`. When an action changes nothing, the reducer returns the same state object.

| Action           | Fields    | Handled on |
| ---------------- | --------- | ---------- |
| `pickSize`       | `size`    | Picker     |
| `pickLevel`      | `level`   | Picker     |
| `start`          | `seed`    | Picker     |
| `tapCell`        | `cellIdx` | Game       |
| `requestHint`    |           | Game       |
| `requestNewGame` |           | Game       |
| `confirmNewGame` |           | Game       |
| `cancelNewGame`  |           | Game       |

The reducer ignores an action on the screen that does not handle it. **New game** opens the picker with the size and level of the current game.

The game state does not hold the solution. The rule check and the win use the rules only.

`GameState.hint` holds the shown hint, or `null`. `createGame` sets it to `null`.

## Save format

The game save is JSON in `localStorage` under the key `game-hub:takuzu:save`.

| Field     | Type                                                |
| --------- | --------------------------------------------------- |
| `version` | `2`                                                 |
| `size`    | `6`, `8`, `10`, `12`, or `14`                       |
| `level`   | `'easy'`, `'medium'`, or `'hard'`                   |
| `givens`  | `size * size` cells: `'blue'`, `'green'`, or `null` |
| `values`  | `size * size` cells: `'blue'`, `'green'`, or `null` |

The save does not hold the solution, the dialog state, the hint, or the rule breaks. `parseSave` sets `hint` to `null` and `confirmOpen` and `solvedDialogOpen` to `false`. Version 2 removed the `checkMarks` and `rng` fields of version 1. `parseSave` discards version 1 saves.

`parseSave` sets `solved` from the board. A save with a full board that breaks no rule loads as solved.

`useTakuzuEffects` writes the save after every state change while a game that is not solved shows. It deletes the save on the picker and when the game is solved. Storage errors, such as a full or blocked `localStorage`, are ignored.

`parseSave` rejects a save in these cases:

- The version is not `2`.
- A field is missing or has the wrong type or length.
- The givens break a rule.
- A player value is on a given cell.

The screen then shows the picker, and the effects hook deletes the rejected save.

### Settings

The settings are JSON in `localStorage` under the key `game-hub:takuzu:settings`: `{ version: 1, size, level }`. `useTakuzuEffects` writes them when a game shows, so they hold the size and level of the last started game. A win does not delete them. `parseSettings` rejects settings with another version, an unsupported size, or an unknown level.
