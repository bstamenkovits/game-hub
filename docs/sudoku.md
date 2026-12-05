# Sudoku reference

The Sudoku game is at `/games/sudoku`. Its code is in `src/games/sudoku/`.

## Files

| Path                      | Contents                                                                                                          |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `logic/rng.ts`            | Seeded PRNG (mulberry32): `getNextRandom`, `getRandomInt`, `shuffle`.                                             |
| `logic/board.ts`          | Types `Digit`, `Cell`, `Grid`. `getRowIdx`, `getColIdx`, `getBoxIdx`, `getPeerIdxs`.                              |
| `logic/solver.ts`         | `countSolutions(grid, limit)`.                                                                                    |
| `logic/logicSolver.ts`    | `Technique`, `isSolvableByLogic(grid, techniques)`.                                                               |
| `logic/generate.ts`       | `Level`, `LEVEL_GIVENS`, `LEVEL_TECHNIQUES`, `generatePuzzle(level, rngState)`.                                   |
| `logic/checks.ts`         | `mergeBoard`, `isCellCorrect`, `isBoardFull`, `isBoardCorrect`, `findConflicts`, `findWrongCells`.                |
| `logic/messages.ts`       | `FUN_MESSAGES`, `SOLVED_MESSAGE`, `NOT_CORRECT_MESSAGE`.                                                          |
| `logic/game.ts`           | State types, actions, `createGame`, `hasUserInput`, `reduceSudoku`.                                               |
| `logic/save.ts`           | `SAVE_VERSION`, `createSave`, `parseSave`.                                                                        |
| `storage.ts`              | `SAVE_KEY`, `loadSave`, `writeSave`, `clearSave`.                                                                 |
| `useSudokuEffects.ts`     | The effects hook: save writes and the message timer.                                                              |
| `SudokuScreen.tsx`        | The screen. Holds `useReducer` and calls `useSudokuEffects`. Gets the app theme in the `theme` prop.              |
| `components/*.tsx`        | `LevelPicker`, `SudokuBoard`, `SudokuCell`, `NumberPad`, `SudokuControls`, `CheckButton`, `ConfirmDialog`, icons. |
| `sudoku.css`              | Screen styles. Every class starts with `sudoku-`.                                                                 |
| `public/icons/sudoku.svg` | Home page icon.                                                                                                   |

## Grid model

A `Grid` is an array of 81 cells in row-major order. Cell index 0 is row 1, column 1. Cell index 80 is row 9, column 9.

A cell holds 0 for empty, or a digit from 1 to 9. Rows, columns, and boxes have indices from 0 to 8. Boxes are numbered row-major, so box 0 is the top-left box.

The game state keeps the givens and the user values in two separate grids. `mergeBoard(givens, values)` builds one board from them for the checks. `mergeBoard` throws an error if a user value is on a given cell.

## Levels

| Level  | Givens | Techniques                                                  |
| ------ | ------ | ----------------------------------------------------------- |
| Easy   | 40     | Naked single, hidden single                                 |
| Medium | 32     | Easy techniques, locked candidates, naked pair, hidden pair |
| Hard   | 26     | Medium techniques, naked triple, hidden triple, X-Wing      |

Every puzzle is solvable by logic alone, without guessing. The techniques of its level are sufficient.

`generatePuzzle` works in these steps:

1. Fill a full grid by backtracking. Try the digits for each cell in a shuffled order.
2. Remove cells in a shuffled order. Keep a removal only if `isSolvableByLogic(puzzle, LEVEL_TECHNIQUES[level])` returns true.
3. Stop when the number of givens equals the target for the level.

If an attempt does not reach the target, `generatePuzzle` tries again, up to 20 attempts. After 20 failed attempts, it returns the attempt with the fewest givens. That puzzle is also solvable by logic alone.

### Logic solver

`isSolvableByLogic(grid, techniques)` keeps a candidate set for each empty cell. In each step, it applies the simplest technique in `techniques` that makes progress. It returns true when all cells are filled. It returns false when no technique makes progress, or when an empty cell has no candidates.

All techniques are sound. Thus a filled grid is the only solution, and every puzzle has exactly one solution.

| Technique          | Rule                                                                                                          |
| ------------------ | ------------------------------------------------------------------------------------------------------------- |
| `nakedSingle`      | A cell has one candidate. Put that digit in the cell.                                                         |
| `hiddenSingle`     | A digit fits in one cell of a row, column, or box. Put the digit in that cell.                                |
| `lockedCandidates` | A digit in a box fits only in one row or column: remove it from the rest of that line. And the reverse.       |
| `nakedPair`        | Two cells of a unit have the same two candidates. Remove those digits from the other cells of the unit.       |
| `hiddenPair`       | Two digits of a unit fit only in the same two cells. Remove all other candidates from those cells.            |
| `nakedTriple`      | Three cells of a unit have three candidates together. Remove those digits from the other cells.               |
| `hiddenTriple`     | Three digits of a unit fit only in the same three cells. Remove all other candidates from those cells.        |
| `xWing`            | A digit fits in the same two columns in two rows. Remove it from those columns in other rows. Also by column. |

The screen makes the seed for a new game with `crypto.getRandomValues`. The `createSeed` prop of `SudokuScreen` replaces that source. Tests use `createSeed` to get a fixed puzzle.

## Screen behavior

| Input                     | Result                                                                                               |
| ------------------------- | ---------------------------------------------------------------------------------------------------- |
| Tap a level               | Starts a new game in Edit mode, with no cell selected.                                               |
| Tap a cell                | Selects the cell. A tap on the selected cell keeps it selected.                                      |
| Tap a digit in Edit mode  | Sets the value of the selected cell. A tap on the same digit clears the value.                       |
| Tap a digit in Draft mode | Adds or removes that draft digit on the selected cell. A cell with a value ignores the tap.          |
| Tap **Erase**             | Clears the value of the selected cell. If the cell has no value, clears its drafts.                  |
| Tap **Check**             | See [Check results](#check-results).                                                                 |
| Tap **New game**          | Opens the discard dialog if the board has a user value or a draft. Otherwise opens the level picker. |

Given cells do not change. A digit tap or an erase on a given cell does nothing. On a solved board, the number pad, **Erase**, **Check**, and the mode toggle are disabled.

### Layout

From top to bottom:

1. Header: the round **Back to games** button (`<` icon) on the left, the title in the center, the round **New game** button (`+` icon) on the right.
2. Message: centered in the space between the header and the board.
3. Board: square, with rounded outer corners, in the vertical center of the screen. The board gets smaller when the screen is too short for the board and the controls.
4. Input area, centered in the space below the board:
   1. Control row (dark theme): the round **Draft mode** toggle (pencil icon), the round **Erase** button (trashcan icon) and the round **Check** button (checkmark icon).
   2. Number pad: nine round digit buttons with no background.

The **Draft mode** toggle has a blue icon in Draft mode and a gray icon in Edit mode. The icon buttons have the accessible names "Back to games", "New game", "Draft mode", "Erase" and "Check". "Draft mode" sets `aria-pressed`.

The page background is a vertical gradient from `#111111` at the top to `#2a2a30` at the bottom.

### Light theme

The app theme comes from the home page toggle. See [Theme](architecture.md#theme). In the light theme, the screen has these differences:

| Part        | Light theme style                                                                                   |
| ----------- | --------------------------------------------------------------------------------------------------- |
| Background  | White (`#ffffff`). No gradient.                                                                     |
| Board       | White. No outer border and no cell lines. Only the 3x3 box lines show, 2px gray (`#c7c7cc`).        |
| Control row | Icon-only buttons with no background and a 1.6 stroke. Pencil, eraser, and checkmark icons. Gray.   |
| Draft mode  | The pencil icon is blue (`#0a66e8`) in Draft mode.                                                  |
| Highlights  | Selected `#b9d3fa`, same value `#dbe8fc`, peer `#f2f2f7`, conflict `#d70015`, check mark `#c2410c`. |

The light theme uses the eraser icon for **Erase**. The dark theme uses the trashcan icon. The header buttons, the number pad, and the level picker keep their layout in both themes.

Drafts show as a 3x3 grid in the cell, with 1 at the top left and 9 at the bottom right. A value hides the drafts of its cell. The drafts show again when the value is cleared.

### Highlights

| Highlight  | Cells                                                                                        | Style                        |
| ---------- | -------------------------------------------------------------------------------------------- | ---------------------------- |
| Selected   | The selected cell.                                                                           | Blue background.             |
| Peer       | Cells in the row, column, or box of the selected cell.                                       | Light gray background.       |
| Same value | Cells with the same value as the selected cell. Givens and user values count. Drafts do not. | Dark blue background.        |
| Conflict   | Cells whose value repeats in their row, column, or box. Givens count.                        | Red digit.                   |
| Check mark | Cells that the last check found wrong.                                                       | Orange frame and orange dot. |

Conflicts update after each change. A conflict does not show a message.

### Check results

| Board                       | Result                                                                            |
| --------------------------- | --------------------------------------------------------------------------------- |
| Not full, with wrong values | Marks each wrong cell. Hides the current message.                                 |
| Not full, no wrong values   | Shows one of the 14 messages in `FUN_MESSAGES`. The seeded RNG picks the message. |
| Full and wrong              | Marks each wrong cell. Shows "Not correct".                                       |
| Full and correct            | Shows "Solved". Locks the board.                                                  |

A check mark on a cell clears when the value of that cell changes or is erased.

"Not correct" and the fun messages hide after 5 seconds. A new check restarts the 5 seconds, also when the text is the same. "Solved" does not hide.

## State and actions

`reduceSudoku(state, action)` is the reducer. The state is `{ screen: 'picker' }` or `{ screen: 'game', game }`. When an action changes nothing, the reducer returns the same state object.

| Action           | Fields          | Handled on |
| ---------------- | --------------- | ---------- |
| `pickLevel`      | `level`, `seed` | Picker     |
| `select`         | `cellIdx`       | Game       |
| `digit`          | `digit`         | Game       |
| `erase`          |                 | Game       |
| `toggleMode`     |                 | Game       |
| `check`          |                 | Game       |
| `hideMessage`    |                 | Game       |
| `requestNewGame` |                 | Game       |
| `confirmNewGame` |                 | Game       |
| `cancelNewGame`  |                 | Game       |

The reducer ignores an action on the screen that does not handle it.

## Save format

The save is JSON in `localStorage` under the key `game-hub:sudoku:save`.

| Field        | Type                                                      |
| ------------ | --------------------------------------------------------- |
| `version`    | `1`                                                       |
| `level`      | `'easy'`, `'medium'`, or `'hard'`                         |
| `givens`     | 81 integers from 0 to 9                                   |
| `solution`   | 81 integers from 1 to 9                                   |
| `values`     | 81 integers from 0 to 9                                   |
| `drafts`     | 81 arrays of digits from 1 to 9, ascending, no duplicates |
| `mode`       | `'edit'` or `'draft'`                                     |
| `checkMarks` | Cell indices from 0 to 80, ascending, no duplicates       |
| `rng`        | Safe integer                                              |

The save does not hold the selected cell, the dialog state, or the message.

`useSudokuEffects` writes the save after every state change while a game that is not solved shows. It deletes the save on the level picker and when the game is solved. Storage errors, such as a full or blocked `localStorage`, are ignored.

When the screen opens, `loadSave` reads the save. A valid save opens the saved game. `parseSave` rejects a save in these cases:

- The version is not `1`.
- A field is missing or has the wrong type or length.
- The solution is not a full grid without conflicts.
- A given differs from the solution at the same cell.
- A user value is on a given cell.

The screen then shows the level picker, and the effects hook deletes the rejected save.
