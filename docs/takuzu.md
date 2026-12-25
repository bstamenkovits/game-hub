# Takuzu reference

The Takuzu game is at `/games/takuzu`. Its code is in `src/games/takuzu/`.

## Rules

The player fills a square grid with blue and green tiles. A solved grid follows three rules:

1. No row or column has three or more tiles of the same color next to each other.
2. Each row and each column has the same number of blue and green tiles.
3. No two full rows are equal, and no two full columns are equal.

Every puzzle has exactly one solution.

## Files

| Path                      | Contents                                                                                                                  |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `logic/rng.ts`            | Seeded PRNG (mulberry32): `getNextRandom`, `getRandomInt`, `shuffle`. A copy of the Sudoku file.                          |
| `logic/board.ts`          | Types `Size`, `Tile`, `Cell`, `Grid`. `SIZES`, `isSize`, `getRowIdx`, `getColIdx`, `getLineIdxs`, `createEmptyGrid`.      |
| `logic/checks.ts`         | `mergeBoard`, `isBoardFull`, `findRuleBreakIdxs`, `isBoardSolved`.                                                        |
| `logic/solver.ts`         | Work cells (`Int8Array`), `propagateForcedCells`, `countSolutions(grid, size, limit)`.                                    |
| `logic/logicSolver.ts`    | `Technique`, `TECHNIQUE_ORDER`, `isSolvableByLogic(grid, size, techniques)`, `applyTechniqueOnce`.                        |
| `logic/generate.ts`       | `Level`, `LEVELS`, `LEVEL_TECHNIQUES`, `MAX_ATTEMPTS`, `generatePuzzle(size, level, rngState)`.                           |
| `logic/messages.ts`       | `FUN_MESSAGES`, `SOLVED_MESSAGE`.                                                                                         |
| `logic/game.ts`           | State types, actions, `createGame`, `createPickerState`, `hasPlayerInput`, `reduceTakuzu`.                                |
| `logic/save.ts`           | `SAVE_VERSION`, `createSave`, `parseSave`, `SETTINGS_VERSION`, `createSettings`, `parseSettings`.                         |
| `storage.ts`              | `SAVE_KEY`, `SETTINGS_KEY`, `loadSave`, `writeSave`, `clearSave`, `loadSettings`, `writeSettings`.                        |
| `useTakuzuEffects.ts`     | The effects hook: save writes, settings writes, and the message timer.                                                    |
| `TakuzuScreen.tsx`        | The screen. Holds `useReducer` and calls `useTakuzuEffects`.                                                              |
| `components/*.tsx`        | `TakuzuPicker`, `TakuzuBoard`, `TakuzuCell`, `CheckButton`, `ConfirmDialog`, icons. `ConfirmDialog` and icons are copies. |
| `takuzu.css`              | Screen styles. Every class starts with `takuzu-`.                                                                         |
| `public/icons/takuzu.svg` | Home page icon: a 4x4 valid Takuzu pattern of blue and green rounded squares.                                             |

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

| Technique       | Rule                                                                                                                                               |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pair`          | Two tiles of color X are next to each other. The empty cells on both ends get color Y.                                                             |
| `sandwich`      | Two tiles of color X have one empty cell between them. The empty cell gets color Y.                                                                |
| `count`         | A line has `size / 2` tiles of color X. Its empty cells get color Y.                                                                               |
| `advancedCount` | A line needs one more X. For each empty cell: if X there forces Y into all other empty cells and that makes three Y in a row, the cell is Y.       |
| `uniqueLines`   | A line has two empty cells and needs one X and one Y. If one order makes the line equal to a full line of the same direction, use the other order. |

`countSolutions(grid, size, limit)` counts solutions by backtracking. It enforces all three rules. The tests use it to check that each puzzle has exactly one solution.

The screen makes the seed for a new game with `crypto.getRandomValues`. The `createSeed` prop of `TakuzuScreen` replaces that source. Tests use `createSeed` to get a fixed puzzle.

## Screen behavior

| Input                 | Result                                                                               |
| --------------------- | ------------------------------------------------------------------------------------ |
| Tap a size or a level | Selects that size or level on the picker.                                            |
| Tap **Start**         | Starts a new game with the selected size and level.                                  |
| Tap a cell            | Cycles the cell: empty, blue, green, empty. A tap on a given does nothing.           |
| Tap **Check**         | See [Check results](#check-results).                                                 |
| Tap **New game**      | Opens the discard dialog if the board has a player tile. Otherwise opens the picker. |

The picker opens with the size and level of the last started game. Without saved settings, it opens with 6x6 Easy.

When the last tile makes a full board that breaks no rule, the game is solved. The status line shows "Solved", and the message does not hide. The cells and **Check** are disabled. A full board with a rule break shows no message.

### Layout

From top to bottom:

1. Header: the **Back to games** button (`<` icon) on the left, the title (for example "Takuzu · 8x8 · Medium") in the center, and the **New game** button (`+` icon) on the right.
2. Message: centered in the space between the header and the board.
3. Board: square, at most 480 px wide, in the vertical center of the screen.
4. The round **Check** button (checkmark icon), centered below the board.

The board is one square with rounded corners and no outer border. 1 px grid lines separate the cells. Each cell is a square. An empty cell shows the empty color. A given tile fills its cell. A player tile is smaller (78% of the cell) and has rounded corners, so the player can tell givens from their own tiles.

### Colors

| Part       | Dark theme | Light theme |
| ---------- | ---------- | ----------- |
| Background | `#111111`  | `#ffffff`   |
| Empty cell | `#2a2a30`  | `#f2f2f7`   |
| Grid line  | `#3a3a42`  | `#dcdce2`   |
| Blue tile  | `#8ec5ff`  | `#7db8f5`   |
| Green tile | `#8ee0b0`  | `#7fd3a1`   |
| Check mark | `#ff9f43`  | `#c2410c`   |

The app theme comes from the home page toggle. See [Theme](architecture.md#theme).

### Check results

| Board                    | Result                                                                            |
| ------------------------ | --------------------------------------------------------------------------------- |
| Rule breaks              | Marks each cell that breaks a rule with an orange frame. Hides the message.       |
| No rule breaks, not full | Shows one of the 14 messages in `FUN_MESSAGES`. The seeded RNG picks the message. |
| Full and no rule breaks  | Shows "Solved". Locks the board.                                                  |

`findRuleBreakIdxs` marks these cells:

- Every cell of a run of three or more tiles of the same color in a line.
- Every tile of color X in a line with more than `size / 2` tiles of color X.
- Every cell of two equal full rows, or of two equal full columns.

A tile that differs from the solution but breaks no rule is not marked.

A check mark on a cell clears when the player taps that cell. The other marks stay until the next check.

The fun messages hide after 5 seconds. A new check restarts the 5 seconds. "Solved" does not hide.

## State and actions

`reduceTakuzu(state, action)` is the reducer. The state is `{ screen: 'picker', size, level }` or `{ screen: 'game', game }`. When an action changes nothing, the reducer returns the same state object.

| Action           | Fields    | Handled on |
| ---------------- | --------- | ---------- |
| `pickSize`       | `size`    | Picker     |
| `pickLevel`      | `level`   | Picker     |
| `start`          | `seed`    | Picker     |
| `tapCell`        | `cellIdx` | Game       |
| `check`          |           | Game       |
| `hideMessage`    |           | Game       |
| `requestNewGame` |           | Game       |
| `confirmNewGame` |           | Game       |
| `cancelNewGame`  |           | Game       |

The reducer ignores an action on the screen that does not handle it. **New game** opens the picker with the size and level of the current game.

The game state does not hold the solution. Check and win use the rules only.

## Save format

The game save is JSON in `localStorage` under the key `game-hub:takuzu:save`.

| Field        | Type                                                               |
| ------------ | ------------------------------------------------------------------ |
| `version`    | `1`                                                                |
| `size`       | `6`, `8`, `10`, `12`, or `14`                                      |
| `level`      | `'easy'`, `'medium'`, or `'hard'`                                  |
| `givens`     | `size * size` cells: `'blue'`, `'green'`, or `null`                |
| `values`     | `size * size` cells: `'blue'`, `'green'`, or `null`                |
| `checkMarks` | Cell indices from 0 to `size * size - 1`, ascending, no duplicates |
| `rng`        | Safe integer                                                       |

The save does not hold the solution, the dialog state, or the message.

`useTakuzuEffects` writes the save after every state change while a game that is not solved shows. It deletes the save on the picker and when the game is solved. Storage errors, such as a full or blocked `localStorage`, are ignored.

`parseSave` rejects a save in these cases:

- The version is not `1`.
- A field is missing or has the wrong type or length.
- The givens break a rule.
- A player value is on a given cell.

The screen then shows the picker, and the effects hook deletes the rejected save.

### Settings

The settings are JSON in `localStorage` under the key `game-hub:takuzu:settings`: `{ version: 1, size, level }`. `useTakuzuEffects` writes them when a game shows, so they hold the size and level of the last started game. A win does not delete them. `parseSettings` rejects settings with another version, an unsupported size, or an unknown level.
