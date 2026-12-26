# Plan: Tents and Trees

## Goal

Add the puzzle game "Tents and Trees" to Game Hub, based on https://www.puzzle-tents.com/. Use the same structure and game flow as Takuzu (`src/games/takuzu/`).

Rules of the puzzle:

1. Each tree pairs with one tent that is directly above, below, left or right of it. Each tent pairs with one tree.
2. Tents never touch each other, not even diagonally.
3. The clue of a row or column is the exact number of tents in it.

## Acceptance criteria

1. The home page shows "Tents and Trees" with an icon. The entry opens `/games/tents`.
2. The picker offers 6x6, 8x8, 10x10, 12x12 and Easy, Medium, Hard. `Start` opens a game. The picker remembers the last started size and level.
3. Each generated puzzle has exactly one solution, has 7 / 13 / 20 / 29 tents, and is solvable with the techniques of its level. Medium and Hard puzzles are not solvable with the techniques of the level below.
4. A tap cycles a cell: empty → grass → tent → empty. A tap on a tree does nothing.
5. A drag from an empty cell marks each empty cell that it crosses as grass, while the finger moves. It does not change tents, grass or trees. A drag from any other cell does nothing.
6. The rule breaks in "Live marks" turn red immediately. A clue with the correct tent count is dim.
7. The tap that completes a correct set of tents locks the board and opens the "Solved" dialog. Grass is not necessary.
8. `Hint` shows one step with an explanation and marks all cells of that step. It never changes the board.
9. An unsolved game restores after a reload. `New game` asks "Discard this game?" when the board has a tent or a grass mark.
10. The board works by touch at 320 px and 375 px width, in the dark and the light theme, without page scroll.
11. `npm run check` passes with zero warnings. `docs/tents.md` exists.

## Decisions

Confirmed by the user:

- Id `tents`. Title "Tents and Trees" on the home page and the picker. In-game header: `Tents · 12x12 · Medium`.
- Sizes 6, 8, 10, 12. Tent counts 7, 13, 20, 29.
- Levels Easy, Medium, Hard, defined by techniques. See "Techniques".
- Tap order: empty → grass → tent → empty. Drag marks grass only.
- Live rule check. No Check button.
- Too many tents in a line: only the clue turns red, not the tents.
- Same flow as Takuzu: picker, settings, one save slot, automatic solve, solved dialog, board lock, discard dialog.
- Hints as in Takuzu, but one hint covers all cells of the step. Wrong tents and wrong grass are reported first, one at a time. The fallback shows the first unsolved tent.
- A changed cell clears the hint, as in Takuzu, also when the hint has more cells.
- Hints always show the first open step. A player who marks no grass gets the `noTree` hint until those cells are marked.
- Tree and tent icons as inline SVG: a round tree with a brown trunk, and a triangular tent with a dark door. See "Icons and colors".
- Grass is a muted green cell fill. Tree and tent cells have the same fill. Only empty cells have the neutral color.
- Clues at the top and left. All clues always show, also 0. A 0 clue is thus dim from the start.
- One PR for the full game.
- Copy the RNG, dialogs and icons into the new folder. Do not import from other games. Do not change Sudoku or Takuzu.

## Out of scope

- Timer, undo, restart, Check button.
- Daily, Weekly and Monthly puzzles.
- A shared folder for code of all games.
- Drag to erase grass or to place tents.
- Changes to Sudoku and Takuzu.

## Design

All paths are new unless marked "existing". Logic files follow the file split of `src/games/takuzu/logic/`.

### Data

```ts
type Size = 6 | 8 | 10 | 12;
type Mark = 'grass' | 'tent';
type Cell = Mark | null;
type Grid = readonly Cell[]; // row-major

interface Puzzle {
  readonly size: Size;
  readonly treeIdxs: readonly number[]; // ascending
  readonly lineCounts: readonly number[]; // rows, then columns: same order as getLineIdxs
}
```

`GameState` has `level`, `puzzle`, `values: Grid` (null on trees), `solved`, `confirmOpen`, `solvedDialogOpen`, `hint` and `drag`. The state does not hold the solution. `hint`, `drag` and the dialog flags are not saved.

"Free" means: no mark and no tree. `values` is null on free cells and on trees, so code must never use `null` alone as a test for a free cell. `isFreeCell(puzzle, values, cellIdx)` in `logic/board.ts` is the only test. The solver, checks, drag and hints all use it.

### Techniques

One function finds steps for the solver, the generator and the hints, so there is only one implementation of each technique:

```ts
interface Step {
  readonly technique: Technique;
  readonly marks: readonly { readonly cellIdx: number; readonly mark: Mark }[];
  readonly reasonIdxs: readonly number[]; // trees, tents or cells the step refers to
  readonly lineIdx: number | null; // the clue the step refers to
}
findStep(puzzle: Puzzle, values: Grid, technique: Technique): Step | null
```

A technique returns a step only when it marks at least one empty cell. "Missing" means the clue minus the tents in the line.

| Level  | Technique          | Step                                                                                                                                                                                                                                                            | Size of one step                  |
| ------ | ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| Easy   | `noTree`           | Free cells with no orthogonal tree are grass.                                                                                                                                                                                                                   | All such cells                    |
| Easy   | `aroundTent`       | Free cells that touch a tent are grass.                                                                                                                                                                                                                         | One tent                          |
| Easy   | `lineFull`         | No tent is missing in the line: its free cells are grass.                                                                                                                                                                                                       | One line                          |
| Easy   | `lineRest`         | Missing tents = free cells: all are tents.                                                                                                                                                                                                                      | One line                          |
| Easy   | `lastCell`         | A tree with no adjacent tent and one adjacent free cell: that cell is a tent.                                                                                                                                                                                   | One tree                          |
| Medium | `pairing`          | Pair tents and trees until nothing changes: a tent with one unpaired adjacent tree, or a tree with one option (free cell or unpaired tent). If the single option is a free cell, it is a tent. Free cells next to a paired tree and no unpaired tree are grass. | One tree                          |
| Medium | `corner`           | A tree with no adjacent tent and two or more adjacent free cells: a free cell that touches all of them is grass.                                                                                                                                                | One tree                          |
| Medium | `segments`         | Split the free cells of a line into runs. A run of length `n` holds at most `ceil(n / 2)` tents. If the sum of the maximums = missing tents, each odd run alternates tent, grass, tent.                                                                         | One line                          |
| Hard   | `lineCombinations` | List all placements of the missing tents in the line without touching tents. Cells equal in all placements get that mark. Free cells outside the line that touch a tent in every placement are grass.                                                           | One line, with its adjacent cells |

`solveByLogic(puzzle, techniques)` starts with no marks and stops when no free cell is left or no technique finds a step. It returns the grid only when no free cell is left and `isBoardSolved` is true. Else it returns null. The grid has `tent` or `grass` on each cell without a tree, and null on each tree. It does not stop at the last tent, because the hints compare grass marks with this grid.

`TECHNIQUE_ORDER` is the table order. All techniques are sound, so a puzzle that they solve has exactly one solution.

### Generator

`generatePuzzle(size, level, rngState)` in `logic/generate.ts`:

1. Shuffle the cells. Visit them in order. Skip a cell that holds a tree. Place a tent if it touches no tent and has a free orthogonal neighbor (no tree, no tent). Put its tree on a random free neighbor. Stop at the tent count. If the count is not reached, the attempt fails.
2. Calculate `lineCounts`.
3. Reject the board if the techniques of the lower level solve it, or if the techniques of its level do not.
4. Repeat up to `MAX_ATTEMPTS = 5000`. Then throw an error.

Trees and counts follow from the solution, so there are no givens to remove as in Takuzu. The last attempt is not a usable fallback, because it can have more than one solution.

A throwaway prototype of this algorithm, which also restarts at the first technique after each step, ran 150 seeds for each size and level on the development computer. All 1,800 puzzles had one solution, checked with an independent solver. The most attempts for one puzzle was 429 (6x6 Hard). The longest time was 5 ms (12x12 Hard). Generation thus stays synchronous in the reducer, as in Takuzu.

### Live marks

In `logic/checks.ts`:

| Function                              | Result                                                                                                                                                                                                                                     |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `findTentBreakIdxs(puzzle, values)`   | Tents that touch a tent, and tents that cannot pair. Find a maximum tent-tree matching. Mark each tent that an alternating path connects to an unmatched tent. This includes tents with no tree and does not depend on the matching found. |
| `findBlockedTreeIdxs(puzzle, values)` | Trees with no adjacent tent and no adjacent free cell.                                                                                                                                                                                     |
| `getClueStates(puzzle, values)`       | For each line: `'error'` if tents > clue or tents + free cells < clue. `'complete'` if tents = clue. Else `'open'`.                                                                                                                        |
| `isBoardSolved(puzzle, values)`       | All line counts are exact, no tents touch, and the matching pairs every tent and every tree.                                                                                                                                               |

### Drag

The drag rules are in the reducer, so the components need no hooks:

```ts
/** Position on the cells container, in cell units. Can be outside 0 to size. */
interface BoardPoint {
  readonly x: number;
  readonly y: number;
}

interface Drag {
  readonly startPoint: BoardPoint;
  readonly startCellIdx: number;
  readonly lastCellIdx: number | null; // null while the pointer is outside the board
  readonly isMarking: boolean; // the start cell was empty
  readonly hasMoved: boolean; // the press is a drag, not a tap
}
```

- `startDrag { point }`: replaces `drag`, so each press on the board removes the data of the press before it. Sets `drag` to null if the point is outside the board. Ignored if solved. Does not change marks or the hint.
- `dragTo { point }`: returns the same state if the board is solved, there is no drag, or the cell is `lastCellIdx`.
  - While `hasMoved` is false: ignored until the pointer is in another cell or outside the board, and more than `DRAG_THRESHOLD = 0.5` cell from `startPoint`. A small movement across a cell edge thus stays a tap.
  - If `isMarking`: marks the free cells on the path from the last cell as grass. When `hasMoved` becomes true, the start cell also becomes grass, even if the pointer went directly off the board. Clears the hint if a mark changed.
  - Outside the board: sets `lastCellIdx` to null. The path starts again at the next cell.
- `tapCell { cellIdx }`: if `drag.hasMoved`, clears `drag` and does nothing else. This blocks the click that a mouse can send when a drag returns to its start cell. Else cycles the cell as in Takuzu.

Helpers and event handling:

- `getCellIdxsOnPath(fromIdx, toIdx, size)` in `logic/board.ts` returns the cells on a straight line (Bresenham). A fast drag thus skips no cells.
- `getCellIdxAtPoint(point, size)` in `logic/board.ts` returns a cell index, or null outside the board.
- The cells container in `TentsBoard` handles `onPointerDown` and `onPointerMove`. It calculates the point from `getBoundingClientRect` of `event.currentTarget`. It sends nothing if the rectangle has no size. `TentsCell` handles only `onClick`.
- The container handles both events, because a press on the 1 px gap between cells does not reach a cell. On touch, the browser captures the pointer to the start element and the move events bubble to the container.
- Ignore pointers with `isPrimary === false` and moves with `buttons === 0`.
- The icons have `pointer-events: none`, so a press never targets an SVG that a new mark can remove.
- `.game-surface` (existing, `src/index.css`) already sets `touch-action: none`.

### Hints

`getHint(puzzle, values, solution)` in `logic/hint.ts`. The reducer calculates the solution with `solveByLogic`, as Takuzu does. Order:

1. The first mark (row-major) that is wrong: `This tent is wrong.` or `This grass mark is wrong.`
2. The first step in `TECHNIQUE_ORDER`.
3. Fallback, the first unsolved tent: `No simple step found. This cell must be a tent.`
4. If there is no solution: `No hint available.`

Texts (`Row N` or `Column N`; use the singular form for one cell or one tent):

| Technique          | Text                                                                                                   |
| ------------------ | ------------------------------------------------------------------------------------------------------ |
| `noTree`           | `These cells are not next to a tree, so they are grass.`                                               |
| `aroundTent`       | `Tents cannot touch. The cells around this tent are grass.`                                            |
| `lineFull`         | `Row N has all its tents. Its other cells are grass.`                                                  |
| `lineRest`         | `Row N needs K more tents and has K empty cells. They are all tents.`                                  |
| `lastCell`         | `This tree has only one free cell. That cell is a tent.`                                               |
| `pairing`, grass   | `This tree already has its tent. Its other free cells are grass.`                                      |
| `pairing`, tent    | `The other tents next to this tree belong to other trees. This cell is its tent.`                      |
| `corner`           | `The tent of this tree goes in one of its free cells. Each of them touches this cell, so it is grass.` |
| `segments`         | `Row N needs K more tents. That is the maximum that fits, so the marked cells are certain.`            |
| `lineCombinations` | `Row N needs K more tents. The marked cells are the same for each way to place them.`                  |

Marks: target cells get the accent frame and a preview of the mark. A grass preview is the full grass fill. A tent preview is the tent icon at 40% opacity on the neutral color. Reason cells and the reason clue get the `selected` background. A changed cell clears the hint. For `noTree`, `reasonIdxs` is empty.

For `pairing`, grass: a cell next to the paired tree can stay out of the step when it is also next to an unpaired tree. If so, the text says `Its marked cells are grass.` instead of `Its other free cells are grass.`

### Layout

The board square is `min(100cqw, 100cqh, 480px)`, as in Takuzu. It holds a grid with tracks `1fr` and `<size>fr`: an empty corner, column clues, row clues, and the cells container. A 12x12 cell is about 27 px at 375 px width and 22 px at 320 px. The smallest existing cell (Takuzu 14x14) is about 25 px and 21 px.

### Icons and colors

The user approved these icons and values. All other colors have the values of `src/games/takuzu/takuzu.css`.

```html
<!-- Tree -->
<svg viewBox="0 0 24 24">
  <circle cx="12" cy="9.5" r="7.5" fill="tree" />
  <path d="M10.5 15h3v7h-3z" fill="trunk" />
</svg>
<!-- Tent -->
<svg viewBox="0 0 24 24">
  <path d="M12 4 2 20h20z" fill="tent" />
  <path d="M12 11 8 20h8z" fill="door" />
</svg>
```

| Token `--tents-*` | Use                                | Dark      | Light     |
| ----------------- | ---------------------------------- | --------- | --------- |
| `tree`            | Tree crown                         | `#4cc26a` | `#2e8b47` |
| `trunk`           | Tree trunk                         | `#a9784f` | `#7a4e2b` |
| `tent`            | Tent                               | `#f5a623` | `#d97a00` |
| `door`            | Tent door                          | `#a85f0c` | `#8a4a00` |
| `grass`           | Fill of grass, tree and tent cells | `#24402c` | `#cfe8d3` |
| `clue-complete`   | Clue with the correct tent count   | `#6e6e73` | `#a0a0a8` |
| `clue-error`      | Clue with an error                 | `#ff6b6b` | `#d70015` |

An icon fills 72% of its cell. The fill order is: rule break, then hint reason, then grass.

Accessible names:

- Cell: `Row R, column C, empty|grass|tent|tree[, rule break][, hint: grass|tent][, hint][, hint reason]`
- Clue: `Row N: K tents[, complete|, error][, hint reason]`, with `role="img"`.

## Implementation steps

Prerequisite: this worktree has no `node_modules`. The user runs `npm install` before step 1.

All steps go into one PR, as the user decided. The user reviews after each step and makes all commits. The parts only group the steps. The game is not on the home page until part 8.

After each step:

1. Run `npm run check`, in addition to the verify line of the step.
2. Update `implementation-status.md` in the repo root (new): status Pending, In review or Complete, and notes on deviations.

**Part 1: board and checks**

1. Create the board model: `Size`, `Mark`, `Cell`, `Grid`, `Puzzle`, `TENT_COUNTS`, index helpers, `getLineIdxs`, orthogonal and touching neighbor lookups, `isFreeCell`. Copy the RNG from `src/games/takuzu/logic/rng.ts`. | files: `src/games/tents/logic/board.ts`, `board.test.ts`, `rng.ts`, `rng.test.ts` | verify: `npx vitest run src/games/tents`
2. Create the live checks and the solved test. | files: `src/games/tents/logic/checks.ts`, `checks.test.ts` | verify: unit tests

**Part 2: solvers**

3. Create `countSolutions(puzzle, limit)`: backtracking over the cells next to trees, with pruning on line counts and touching tents, and a full matching at the end. As in Takuzu, only tests use it. | files: `src/games/tents/logic/solver.ts`, `solver.test.ts` | verify: unit tests
4. Create `Technique`, `Step`, `TECHNIQUE_ORDER`, `findStep`, `solveByLogic`, `isSolvableByLogic`. | files: `src/games/tents/logic/logicSolver.ts`, `logicSolver.test.ts` | verify: unit tests

**Part 3: generator**

5. Create `Level`, `LEVELS`, `LEVEL_TECHNIQUES`, `MAX_ATTEMPTS`, `generatePuzzle`. Then measure 150 seeds for each size and level with this code, and add the slowest 6x6 Hard seed to the budget test. | files: `src/games/tents/logic/generate.ts`, `generate.test.ts` | verify: unit tests, including the 500 ms budget

**Part 4: hints**

6. Create `getHint` and the hint texts. | files: `src/games/tents/logic/hint.ts`, `hint.test.ts` | verify: unit tests

**Part 5: state and save**

7. Create `GameState`, `TentsState`, `TentsAction`, `createGame`, `hasPlayerInput`, `reduceTents` with the Takuzu actions. No drag yet. | files: `src/games/tents/logic/game.ts`, `game.test.ts`, `messages.ts` | verify: unit tests
8. Create save and settings, version 1, keys `game-hub:tents:save` and `game-hub:tents:settings`. `parseSave` rejects: other versions; wrong shapes; tree indexes that are out of range, not ascending or not `TENT_COUNTS[size]` in number; counts that are not integers from 0 to `size`; row or column sums that differ from the tree count; a mark on a tree. | files: `src/games/tents/logic/save.ts`, `save.test.ts`, `src/games/tents/storage.ts` | verify: unit tests

**Part 6: screen with tap input**

9. Create the effects hook and the components. Copy `ConfirmDialog`, `SolvedDialog`, the picker and the icons from Takuzu and rename them. Add `TreeIcon` and `TentIcon`. | files: `src/games/tents/useTentsEffects.ts`, `src/games/tents/components/{ConfirmDialog,SolvedDialog,TentsPicker,TentsBoard,TentsCell,TentsClue,icons}.tsx` | verify: `npm run typecheck`, `npm run lint`
10. Create the styles with the prefix `tents-`, based on `src/games/takuzu/takuzu.css`, with the colors of "Icons and colors". | files: `src/games/tents/tents.css` | verify: `npm run format:check`; visual check together with step 11
11. Create `TentsScreen({ createSeed? })`, its integration tests, and the route `/games/tents`. | files: `src/games/tents/TentsScreen.tsx`, `TentsScreen.test.tsx`, `src/App.tsx` (existing), `src/App.test.tsx` (existing) | verify: `npx vitest run src`; open the URL at 320 px and 375 px in both themes

**Part 7: drag input**

12. Add `getCellIdxsOnPath`, `getCellIdxAtPoint`, `Drag`, `startDrag`, `dragTo`, the tap block, and the pointer handlers. | files: `board.ts`, `game.ts`, `TentsBoard.tsx`, `TentsCell.tsx` and their tests | verify: unit and integration tests. The user tests on an iPhone (`npm run dev -- --host`): tap near a cell edge, tap with a small slide inside a 6x6 cell, slow drag, fast drag, drag off the board and back. Adjust `DRAG_THRESHOLD` if necessary.

**Part 8: home page and docs**

13. Add the icon (512x512 viewBox, rounded background `rx="96"`, same as `public/icons/takuzu.svg`) and the registry entry. | files: `public/icons/tents.svg`, `src/games/registry.ts` (existing) | verify: the home page shows the game and opens it
14. Write the reference page with the structure of `docs/takuzu.md`. Include the repeated `noTree` hint. Add the link to `docs/development.md`. Use the technical-writing skill. | files: `docs/tents.md`, `docs/development.md` (existing) | verify: `npm run format:check`
15. Run `npm run check` and `npm run build`. The user plays a 12x12 game on an iPhone. | verify: zero errors and zero warnings; acceptance criteria 1 to 11

## Tests

Tests sit next to the source files. Follow the Takuzu tests: inline ASCII grids with a local `parseGrid`, fixed seeds, a local `freezeDeep` for reducer purity.

- `board.test.ts`: neighbors at corners and edges; path in a row, a column and a diagonal, and for one cell; point to cell, including outside the board.
- `checks.test.ts`: each rule break alone; touching on a diagonal; two tents that share one tree; a chain of tents and trees where a local check is not sufficient but a matching is; clue states; trees do not count as free cells for the clue states; blocked tree, also with a tree next to it; solved with and without grass; correct counts with a wrong pairing is not solved.
- `solver.test.ts`: puzzles with zero, one and two solutions; the limit.
- `logicSolver.test.ts`: for each technique, one board where it finds the expected step and one where it finds nothing. The solved grid has null only on trees.
- `generate.test.ts`: `SIZES` × `LEVELS` × seeds `[1, 2024]`: tent count, rules, `countSolutions(puzzle, 2) === 1`, solvable at its level and not at the level below, same output for the same seed. Budget: 12x12 Hard, 6x6 Hard and the slowest measured 6x6 Hard seed in less than 500 ms.
- `hint.test.ts`: order of checks, each text with singular and plural, row and column names. Correct grass is never reported as wrong. A `segments` step in a line with one odd and one even run. Play each size and level hint by hint to the solution.
- `game.test.ts`: tap cycle, tree tap, win, lock, discard flow, hint lifetime. Drag: start on each cell type, small movement in the start cell or across its edge stays a tap (empty and grass start cell), fast drag, off the board and back, suppressed click, no change to tents, no change on a solved board, a new press replaces the old drag, a path across a tree leaves the tree null, and a drag from an edge cell directly off the board marks the start cell.
- `save.test.ts`: round trip and each rejection.
- `TentsScreen.test.tsx`: the groups of `TakuzuScreen.test.tsx` (picker, board, live check, win, new game, save, hint), plus clues and drag. For drag, use `fireEvent.pointerDown` and `fireEvent.pointerMove` with `isPrimary: true` and `buttons: 1`, and mock `getBoundingClientRect`, because jsdom has no layout. Include: tap a cell, then press and move at a distant point with the container as target. No cell between the two points changes.

## Risks

- **Drag on iPhone Safari.** No game in the repo uses pointer events now, and jsdom cannot test real touch capture. Mitigation: the iPhone check in step 12.
- **Taps on iPhone Safari.** `tapCell` uses the browser click. If Safari sends no click after a small slide inside one cell, the press has no effect. Mitigation: the iPhone check in step 12.
- **Small cells.** A 12x12 cell is about 22 to 27 px, below the 44 px touch guideline. Takuzu 14x14 already has smaller cells.
- **Third copy of shared code.** A fix in the RNG, dialogs or icons must be made in three games. The user accepted this.

## Open questions

None.
