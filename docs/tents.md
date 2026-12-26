# Tents and Trees reference

The Tents and Trees game is at `/games/tents`. Its code is in `src/games/tents/`.

## Rules

The board shows trees and one clue for each row and column. The player places tents. A solved board follows three rules:

1. Each tree pairs with one tent that is directly above, below, left, or right of it. Each tent pairs with one tree.
2. Tents never touch, not even diagonally.
3. Each row and each column has the number of tents of its clue.

Every puzzle has exactly one solution.

## Files

| Path                     | Contents                                                                                                                                                                                                     |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `logic/rng.ts`           | Seeded PRNG (mulberry32): `getNextRandom`, `getRandomInt`, `shuffle`. A copy of the Takuzu file.                                                                                                             |
| `logic/board.ts`         | Types `Size`, `Mark`, `Cell`, `Grid`, `Puzzle`, `BoardPoint`. `SIZES`, `TENT_COUNTS`, `isTree`, `isFreeCell`, `getLineIdxs`, `getAdjacentIdxs`, `getTouchingIdxs`, `getCellIdxAtPoint`, `getCellIdxsOnPath`. |
| `logic/checks.ts`        | `ClueState`, `countTents`, `findTentBreakIdxs`, `findBlockedTreeIdxs`, `getClueStates`, `isBoardSolved`.                                                                                                     |
| `logic/solver.ts`        | `countSolutions(puzzle, limit)`. Only the tests use it.                                                                                                                                                      |
| `logic/logicSolver.ts`   | `Technique`, `TECHNIQUE_ORDER`, `Step`, `CellMark`, `findStep`, `findSimplestStep`, `solveByLogic(puzzle, techniques)`, `isSolvableByLogic(puzzle, techniques)`.                                             |
| `logic/generate.ts`      | `Level`, `LEVELS`, `LEVEL_TECHNIQUES`, `MAX_ATTEMPTS`, `generatePuzzle(size, level, rngState)`.                                                                                                              |
| `logic/hint.ts`          | `Hint`, `NO_HINT_TEXT`, `getLineName`, `createStepText`, `findWrongMarkIdx`, `getHint(puzzle, values, solution)`. See [Hints](#hints).                                                                       |
| `logic/messages.ts`      | `SOLVED_MESSAGE`.                                                                                                                                                                                            |
| `logic/game.ts`          | State types, actions, `DRAG_THRESHOLD`, `createGame`, `createPickerState`, `hasPlayerInput`, `reduceTents`.                                                                                                  |
| `logic/save.ts`          | `SAVE_VERSION`, `createSave`, `parseSave`, `SETTINGS_VERSION`, `createSettings`, `parseSettings`.                                                                                                            |
| `storage.ts`             | `SAVE_KEY`, `SETTINGS_KEY`, `loadSave`, `writeSave`, `clearSave`, `loadSettings`, `writeSettings`.                                                                                                           |
| `useTentsEffects.ts`     | The effects hook: save writes and settings writes.                                                                                                                                                           |
| `TentsScreen.tsx`        | The screen. Holds `useReducer` and calls `useTentsEffects`.                                                                                                                                                  |
| `components/*.tsx`       | `TentsPicker`, `TentsBoard`, `TentsCell`, `TentsClue`, `ConfirmDialog`, `SolvedDialog`, icons. The picker, the dialogs, and the button icons are copies of the Takuzu components.                            |
| `tents.css`              | Screen styles. Every class starts with `tents-`.                                                                                                                                                             |
| `public/icons/tents.svg` | Home page icon: a 3x3 board with two trees and two tents.                                                                                                                                                    |

The Tents and Trees code does not import from other games.

## Board model

| Size  | Tents and trees |
| ----- | --------------- |
| 6x6   | 7               |
| 8x8   | 13              |
| 10x10 | 20              |
| 12x12 | 29              |

A `Puzzle` holds `size`, `treeIdxs`, and `lineCounts`. `treeIdxs` lists the tree cells in ascending order. `lineCounts` holds the clues in `getLineIdxs` order: the rows first, then the columns.

The player marks are in a separate `Grid` of `size * size` cells in row-major order. A cell holds `'grass'`, `'tent'`, or `null`.

A tree cell is also `null` in the grid. A free cell has no mark and no tree. Use `isFreeCell(puzzle, values, cellIdx)` to find free cells. Do not compare with `null`.

## Levels

| Level  | Techniques                                                 |
| ------ | ---------------------------------------------------------- |
| Easy   | `noTree`, `aroundTent`, `lineFull`, `lineRest`, `lastCell` |
| Medium | Easy techniques and `pairing`, `corner`, `segments`        |
| Hard   | Medium techniques and `lineCombinations`                   |

Every puzzle is solvable by logic alone, without guessing. The techniques of its level are sufficient. The Easy techniques alone do not solve a Medium puzzle. The Medium techniques alone do not solve a Hard puzzle.

`generatePuzzle` works in these steps:

1. Visit all cells in a shuffled order. Put a tent on a cell if the cell has no tree, touches no tent, and has an adjacent cell without a tree. Put the tree of the tent on a random adjacent cell without a tree. Stop at the tent count of the size.
2. Count the tents in each line. These counts are the clues.
3. Accept the puzzle if the techniques of its level solve it and the techniques of the next-lower level do not. Otherwise, start again from step 1.

`generatePuzzle` throws an error after `MAX_ATTEMPTS` (5000) attempts.

For seeds 1 to 150, each size and level generated a puzzle with one solution. The slowest puzzle took 42 ms on a development machine (12x12 Hard). The test suite checks a budget of 500 ms for 12x12 Hard and 6x6 Hard.

### Logic solver

`findStep(puzzle, values, technique)` returns the first step that the technique finds, or `null`. A step lists the cells to mark, the cells that explain it (`reasonIdxs`), and the line whose clue explains it (`lineIdx`). The solver, the generator, and the hints use the same function.

`solveByLogic(puzzle, techniques)` starts with an empty grid and applies the simplest step in `TECHNIQUE_ORDER` again and again. It returns the grid when every cell without a tree has a mark and the board is solved. Otherwise, it returns `null`.

All techniques are sound. Thus a full grid is the only solution.

In the table, the missing tents of a line are its clue minus the tents that it has.

| Technique          | Rule                                                                                                                                                                                                                                                                    | One step covers       |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| `noTree`           | A free cell without an adjacent tree is grass.                                                                                                                                                                                                                          | All such cells        |
| `aroundTent`       | A free cell that touches a tent is grass.                                                                                                                                                                                                                               | One tent              |
| `lineFull`         | A line has no missing tents. Its free cells are grass.                                                                                                                                                                                                                  | One line              |
| `lineRest`         | A line has as many free cells as missing tents. All its free cells are tents.                                                                                                                                                                                           | One line              |
| `lastCell`         | A tree without an adjacent tent has one adjacent free cell. That cell is a tent.                                                                                                                                                                                        | One tree              |
| `pairing`          | Pair a tent that has one unpaired adjacent tree, and a tree that has one possible tent. Repeat until no pair is left. If the only option of a tree is a free cell, that cell is a tent. A free cell next to a paired tree is grass if it has no unpaired adjacent tree. | One tree              |
| `corner`           | A tree without an adjacent tent has two or more adjacent free cells. A free cell that touches all of them is grass.                                                                                                                                                     | One tree              |
| `segments`         | A run of `n` free cells holds at most `ceil(n / 2)` tents. If the maximum of all runs in a line equals the missing tents, each run with an odd length is tent, grass, tent.                                                                                             | One line              |
| `lineCombinations` | List every way to place the missing tents of a line. A cell with the same mark in every way gets that mark. A free cell outside the line that touches a tent in every way is grass.                                                                                     | One line and its side |

`countSolutions(puzzle, limit)` counts solutions by backtracking. The tests use it to check that each puzzle has exactly one solution.

The screen makes the seed for a new game with `crypto.getRandomValues`. The `createSeed` prop of `TentsScreen` replaces that source. Tests use `createSeed` to get a fixed puzzle.

## Screen behavior

| Input                    | Result                                                                                         |
| ------------------------ | ---------------------------------------------------------------------------------------------- |
| Tap a size or a level    | Selects that size or level on the picker.                                                      |
| Tap **Start**            | Starts a new game with the selected size and level.                                            |
| Tap a cell               | Cycles the cell: empty, grass, tent, empty. A tap on a tree does nothing.                      |
| Drag from an empty cell  | Marks the empty cells that the finger crosses as grass. See [Drag](#drag).                     |
| Drag from any other cell | Does nothing.                                                                                  |
| Tap **New game**         | Opens the discard dialog if the board has a tent or a grass mark. Otherwise, opens the picker. |
| Tap **Hint**             | Shows one hint. See [Hints](#hints). The board does not change.                                |

The picker opens with the size and level of the last started game. Without saved settings, it opens with 6x6 Easy.

The tap that completes a correct set of tents solves the game. Grass is not necessary. The cells and the **Hint** button are disabled, and the solved dialog opens with two buttons:

- **Close**: closes the dialog. The solved board stays visible and locked.
- **New game**: opens the picker.

A save that loads as solved does not open the dialog.

### Drag

The cells container in `TentsBoard` handles `onPointerDown` and `onPointerMove`. It converts the pointer position to cell units and dispatches `startDrag` and `dragTo`. The reducer holds the press in `GameState.drag`.

- A press becomes a drag when the pointer is in another cell or outside the board, and is more than `DRAG_THRESHOLD` (0.5) cell from its start. Until then, it is a tap.
- A drag marks cells while the finger moves. It does not change tents, grass, or trees, so it cannot solve the game.
- `getCellIdxsOnPath` returns the cells between two pointer positions, so a fast drag skips no cells.
- When the finger leaves the board and comes back, the path starts again at the cell where it comes back.
- The next press replaces `drag`. The click that a mouse sends at the end of a drag does not cycle the cell.
- Only the first finger counts.

### Layout

From top to bottom:

1. Header: the **Back to games** button on the left, the title (for example "Tents · 8x8 · Medium") in the center, and the **New game** button on the right.
2. Message: the hint text, centered in the space between the header and the board.
3. Board: square, at most 480 px wide, in the vertical center of the screen. The column clues are at the top and the row clues at the left.
4. The bottom area: the **Hint** button in its center.

The clue track is as wide as one cell. On a 375 px screen, a cell of a 12x12 board is about 27 px. On a 320 px screen, it is about 23 px.

### Colors

| Part                        | Dark theme | Light theme |
| --------------------------- | ---------- | ----------- |
| Background                  | `#111111`  | `#ffffff`   |
| Empty cell                  | `#2c2c2e`  | `#f2f2f7`   |
| Grass, tree, and tent cells | `#24402c`  | `#cfe8d3`   |
| Grid line                   | `#1a1a1a`  | `#d4d4dc`   |
| Tree crown                  | `#4cc26a`  | `#2e8b47`   |
| Tree trunk                  | `#a9784f`  | `#7a4e2b`   |
| Tent                        | `#f5a623`  | `#d97a00`   |
| Tent door                   | `#a85f0c`  | `#8a4a00`   |
| Rule break                  | `#6e2a2e`  | `#f6c9cb`   |
| Complete clue               | `#6e6e73`  | `#a0a0a8`   |
| Clue with an error          | `#ff6b6b`  | `#d70015`   |
| Hint frame                  | `#6cb6ff`  | `#0a66e8`   |
| Hint reason                 | `#3f5f91`  | `#b9d3fa`   |

The app theme comes from the home page toggle. See [Theme](architecture.md#theme).

### Rule check

The board checks the rules live. There is no **Check** button. `TentsBoard` calculates the marks on every render. The state does not hold them.

| Mark          | Case                                                                      | Function              |
| ------------- | ------------------------------------------------------------------------- | --------------------- |
| Red tent cell | The tent touches another tent.                                            | `findTentBreakIdxs`   |
| Red tent cell | The tent has no adjacent tree.                                            | `findTentBreakIdxs`   |
| Red tent cell | The tent is in a group of tents that share too few trees.                 | `findTentBreakIdxs`   |
| Red tree cell | The tree has no adjacent tent and no adjacent free cell.                  | `findBlockedTreeIdxs` |
| Red clue      | The line has too many tents. The tents do not turn red.                   | `getClueStates`       |
| Red clue      | The line has too few free cells for its missing tents.                    | `getClueStates`       |
| Dim clue      | The line has the correct number of tents. A 0 clue is dim from the start. | `getClueStates`       |

A tent that differs from the solution but breaks no rule is not marked.

## Hints

A tap on **Hint** dispatches `requestHint`. The reducer solves the puzzle with `solveByLogic(puzzle, TECHNIQUE_ORDER)` and calls `getHint`. The state does not hold the solution.

`getHint` returns the first match in this order:

| Order | Case                              | `kind`        | Target                                              |
| ----- | --------------------------------- | ------------- | --------------------------------------------------- |
| 1     | The board is solved.              | none (`null`) | none                                                |
| 2     | The solution is `null`.           | `unavailable` | none                                                |
| 3     | A mark differs from the solution. | `wrongMark`   | The first wrong tent or grass mark, row-major       |
| 4     | A technique finds a step.         | `step`        | All cells of the step                               |
| 5     | No technique finds a step.        | `fallback`    | The first tent, row-major, that is not on the board |

For case 4, `getHint` tries all techniques in `TECHNIQUE_ORDER`, for every level. The hint is always the first open step. A player who marks no grass thus gets the `noTree` hint again until those cells have a mark.

The texts name rows and columns from 1. K is the number of missing tents. The texts use the singular form for one cell or one tent.

| Case               | Text                                                                                                   | Reason cells                |
| ------------------ | ------------------------------------------------------------------------------------------------------ | --------------------------- |
| `noTree`           | "These cells are not next to a tree, so they are grass."                                               | none                        |
| `aroundTent`       | "Tents cannot touch. The cells around this tent are grass."                                            | The tent                    |
| `lineFull`         | "Row N has all its tents. Its other cells are grass."                                                  | The clue and the tents      |
| `lineRest`         | "Row N needs K more tents and has K empty cells. They are all tents."                                  | The clue                    |
| `lastCell`         | "This tree has only one free cell. That cell is a tent."                                               | The tree                    |
| `pairing`, grass   | "This tree already has its tent. Its other free cells are grass."                                      | The tree and its tent       |
| `pairing`, tent    | "The other tents next to this tree belong to other trees. This cell is its tent."                      | The tree                    |
| `corner`           | "The tent of this tree goes in one of its free cells. Each of them touches this cell, so it is grass." | The tree and its free cells |
| `segments`         | "Row N needs K more tents. That is the maximum that fits, so the marked cells are certain."            | The clue                    |
| `lineCombinations` | "Row N needs K more tents. The marked cells are the same for each way to place them."                  | The clue                    |
| `wrongMark`, tent  | "This tent is wrong."                                                                                  | none                        |
| `wrongMark`, grass | "This grass mark is wrong."                                                                            | none                        |
| `fallback`         | "No simple step found. This cell must be a tent."                                                      | none                        |
| `unavailable`      | "No hint available."                                                                                   | none                        |

A `pairing` grass step can leave out a free cell that is also next to an unpaired tree. The text then says "Its marked cells are grass."

`hint.test.ts` plays every size and level for seeds 1 and 2024 hint by hint, until the board is solved. All hints in these games are `step` hints.

### Hint marks

| Mark          | Cells                                                    | Look                                                      |
| ------------- | -------------------------------------------------------- | --------------------------------------------------------- |
| Hint target   | The targets of a `step`, `wrongMark`, or `fallback` hint | A 2 px inset frame in the hint frame color                |
| Grass preview | The grass cells of a `step` hint                         | The grass color                                           |
| Tent preview  | The tent cells of a `step` or `fallback` hint            | The tent icon at 40% opacity                              |
| Hint reason   | The reason cells and the reason clue of a `step` hint    | A background in the hint reason color. A rule break wins. |

### Hint lifetime

- A tap or a drag that changes a cell clears the hint, also when the hint has more cells.
- A tap on a tree keeps the hint.
- A reload does not restore the hint.

### Labels for screen readers

- Cell: "Row 1, column 2, " and `empty`, `grass`, `tent`, or `tree`. Then, if they apply: `rule break`, `hint: grass`, `hint: tent`, `hint`, and `hint reason`.
- Clue: "Row 1: 2 tents". Then, if they apply: `complete`, `error`, and `hint reason`.

## State and actions

`reduceTents(state, action)` is the reducer. The state is `{ screen: 'picker', size, level }` or `{ screen: 'game', game }`. When an action changes nothing, the reducer returns the same state object.

| Action              | Fields    | Handled on |
| ------------------- | --------- | ---------- |
| `pickSize`          | `size`    | Picker     |
| `pickLevel`         | `level`   | Picker     |
| `start`             | `seed`    | Picker     |
| `tapCell`           | `cellIdx` | Game       |
| `startDrag`         | `point`   | Game       |
| `dragTo`            | `point`   | Game       |
| `requestHint`       |           | Game       |
| `requestNewGame`    |           | Game       |
| `confirmNewGame`    |           | Game       |
| `cancelNewGame`     |           | Game       |
| `closeSolvedDialog` |           | Game       |

The reducer ignores an action on the screen that does not handle it.

## Save format

The game save is JSON in `localStorage` under the key `game-hub:tents:save`.

| Field        | Type                                                |
| ------------ | --------------------------------------------------- |
| `version`    | `1`                                                 |
| `size`       | `6`, `8`, `10`, or `12`                             |
| `level`      | `'easy'`, `'medium'`, or `'hard'`                   |
| `treeIdxs`   | The tree cells, ascending                           |
| `lineCounts` | `2 * size` clues: the rows, then the columns        |
| `values`     | `size * size` cells: `'grass'`, `'tent'`, or `null` |

The save does not hold the solution, the dialog state, the hint, or the drag.

`useTentsEffects` writes the save after every state change while an unsolved game shows. It deletes the save on the picker and when the game is solved. The game ignores storage errors, such as a full or blocked `localStorage`.

`parseSave` rejects a save in these cases:

- The version is not `1`.
- A field is missing or has the wrong type or length.
- The trees are not in ascending order, are outside the board, or do not have the number for the size.
- A clue is not an integer from 0 to `size`.
- The sum of the row clues or of the column clues is not the number of trees.
- A mark is on a tree.

The screen then shows the picker, and the effects hook deletes the rejected save.

### Settings

The settings are JSON in `localStorage` under the key `game-hub:tents:settings`: `{ version: 1, size, level }`. They hold the size and level of the last started game. `parseSettings` rejects settings with another version, an unsupported size, or an unknown level.
