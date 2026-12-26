# Plan: Aquarium puzzle game

## Goal

Add the puzzle game Aquarium at `/games/aquarium`. Rules as on puzzle-aquarium.com. Grid style and features as Takuzu.

## Rules

- The grid is divided into aquariums: connected regions of cells.
- A row or column clue gives the number of water cells in that line.
- Water settles. If a cell has water, all cells of its aquarium in the same row and in lower rows have water.
- An aquarium can be empty, partly full, or full.
- Every puzzle has exactly one solution and is solvable by logic.

## Acceptance criteria

1. The home page lists "Aquarium" after Takuzu, with a fish tank icon. A tap opens the picker.
2. The picker offers sizes 6, 8, 10, 12 and levels Easy, Medium, Hard. It opens with the last started choice, or 6x6 Easy.
3. A water / X switch sets what a tap places. A tap changes the cells listed under Decisions. An X tap never creates water.
4. A clue is red when its line has more water than the clue, or cannot reach the clue because of X marks. A clue is dimmed when the water count equals the clue.
5. When all clues match, the board locks and the solved dialog opens. X marks are not needed.
6. Every generated puzzle for the test seeds has exactly one solution, is solvable with its level's techniques, and (Medium, Hard) is not solvable with the next-lower level's techniques.
7. **Hint** shows the accepted text and marks. Repeated hints solve every test puzzle.
8. A reload restores an unsolved game.
9. The game is usable at 390 px width. The page does not scroll or zoom during play.
10. `npm run check` passes. `docs/aquarium.md` describes the game.

## Decisions

### Gameplay

- Sizes: 6, 8, 10, 12. Levels: Easy, Medium, Hard.
- All clues always show: column clues above the grid, row clues at the left.
- A two-part switch (water, X) next to **Hint** sets the mode. It starts on water for each new game and after a reload. It is disabled when the game is solved.
- Tap result in one aquarium:

| Mode  | Cell before    | Cells of this aquarium that change               |
| ----- | -------------- | ------------------------------------------------ |
| Water | Empty or X     | This row and all lower rows become water.        |
| Water | Water          | This row and all higher water rows become empty. |
| X     | Empty or water | This row and all higher rows become X.           |
| X     | X              | This row and all lower X rows become empty.      |

- All other marks of the aquarium stay.
- An aquarium has at least 2 cells.
- Solved: every line has exactly its clue count of water. Empty cells count as no water.

### Techniques and levels

| Technique      | Rule                                                                                                          | Level  |
| -------------- | ------------------------------------------------------------------------------------------------------------- | ------ |
| `finishLine`   | The line has its clue count of water, so its open cells are X. Or it needs all open cells, so they are water. | Easy   |
| `lineLimit`    | Water in one aquarium's part exceeds the clue. Or the line cannot reach the clue without that part.           | Medium |
| `combinations` | Only some combinations of aquarium water levels give exactly the clue.                                        | Hard   |
| `whatIf`       | Assume one water level bound. `finishLine` and `lineLimit` then lead to a contradiction.                      | Hard   |

- Each level also uses the techniques of the lower levels.
- A Medium or Hard puzzle must not be solvable with the next-lower level's techniques. A Hard puzzle needs at least one of `combinations` and `whatIf`.

### Features

- As Takuzu: picker with remembered choice, **New game** with discard dialog, saved game, hints, automatic solved detection with dialog.
- No undo, timer, drag input, or statistics.
- Copy the RNG, dialogs, icons, and storage wrapper from Takuzu. Do not change Sudoku or Takuzu.

### Look

- Takuzu grid: 1 px grid lines, 12 px rounded corners, no outer border.
- 3 px walls between aquariums.
- Water fills the full cell. The top water row of each aquarium has a static wave.
- X is a gray cross, 60% of the cell.
- The 480 px maximum width includes the clue column.
- Colors not in this table are the Takuzu values.

| Part        | Dark      | Light     |
| ----------- | --------- | --------- |
| Water       | `#2f7fd1` | `#5aaef0` |
| Wall        | `#a1a1aa` | `#3a3a3c` |
| X           | `#8e8e93` | `#8e8e93` |
| Clue error  | `#ff6b6b` | `#d70015` |
| Dimmed clue | `#6b6b70` | `#a1a1aa` |

- Screen reader labels include the aquarium number: "Row 1, column 2, aquarium 3, water".

### Hints

- Order as Takuzu: solved (no hint), no solution known, wrong mark, simplest technique. There is no fallback hint: if logic solves the puzzle, a technique also finds a step from every correct partial board.
- Target: all cells that the step changes get the outline and a faded preview.
- Wrong mark: the first wrong aquarium by index, water before X. The hint outlines the aquarium's cells in the lowest wrong water row, or in the highest wrong X row. One tap there in the mode of that mark removes all wrong marks of that type.
- Search order: `TECHNIQUE_ORDER`, then lines (rows, then columns), then aquariums by index, then X before water.
- Reason: the clue, empty cells, and X cells of the named line get the hint-reason background. Water does not change.
- On water, the outline uses the text color, because the accent color has low contrast there.
- Texts. "Column" replaces "Row" for a column:

| Case                  | Text                                                                         |
| --------------------- | ---------------------------------------------------------------------------- |
| `finishLine`, X       | "Row N already has its K water cells. So these cells are X."                 |
| `finishLine`, water   | "Row N needs all its open cells to reach K. So these cells are water."       |
| `lineLimit`, X        | "Water here gives row N more than K water cells. So these cells are X."      |
| `lineLimit`, water    | "Without water here, row N cannot reach K. So these cells are water."        |
| `combinations`, X     | "Row N can reach exactly K only without water here. So these cells are X."   |
| `combinations`, water | "Row N can reach exactly K only with water here. So these cells are water."  |
| `whatIf`, X           | "Water here makes row M impossible after a few steps. So these cells are X." |
| `whatIf`, water       | "X here makes row M impossible after a few steps. So these cells are water." |
| Wrong mark            | "This water is wrong." or "This X is wrong."                                 |
| No solution known     | "No hint available."                                                         |

### Generator

- Random aquariums and random water levels. The clues come from the water levels. Retry until the level matches, at most 5,000 attempts.
- After the last attempt, use the last puzzle that the level's techniques can solve. If there is none, throw an error. The app has no error boundary, so step 6 must confirm that this case is negligible.

## Out of scope

- Changes to Sudoku and Takuzu, and extraction of shared code.
- Hidden clues, undo, timer, statistics, drag input, animation.
- Sizes 14 and 15.
- New dependencies.

## Design

All paths below `src/games/aquarium/` are new.

### Data model

- `Puzzle = { size, aquariumIdxs, clues }`. `aquariumIdxs[cellIdx]` is the aquarium of a cell. `clues` holds `2 * size` numbers: rows, then columns. This is the line order of Takuzu `getLineIdxs`.
- `AquariumMark = { waterRowCount, dryRowCount }`, one per aquarium. Water counts rows from the bottom, X counts rows from the top. The invariant is `waterRowCount + dryRowCount <= height`.
- This model cannot hold a state that breaks the settling rule. An aquarium is connected, so its rows are contiguous.
- For the solver, the possible water level of an aquarium is the interval from `waterRowCount` to `height - dryRowCount`. Each technique only makes an interval smaller. A player's marks are thus also a valid solver state.
- Tap on row `p` (0 is the bottom row) of an aquarium with height `h`:

| Mode  | Cell before    | New mark                                                             |
| ----- | -------------- | -------------------------------------------------------------------- |
| Water | Empty or X     | `waterRowCount = p + 1`, `dryRowCount = min(dryRowCount, h - p - 1)` |
| Water | Water          | `waterRowCount = p`                                                  |
| X     | Empty or water | `dryRowCount = h - p`, `waterRowCount = min(waterRowCount, p)`       |
| X     | X              | `dryRowCount = h - p - 1`                                            |

### Generator parameters

Average cells per aquarium, before single cells are merged into a neighbor:

| Size | Easy | Medium | Hard |
| ---- | ---- | ------ | ---- |
| 6    | 5    | 5      | 3    |
| 8    | 6    | 5      | 4    |
| 10   | 7    | 6      | 5    |
| 12   | 8    | 6      | 5    |

A throwaway JavaScript prototype (not in the repo) tested these values with 60 puzzles per size and level. All were found, each in less than 20 ms on the development Mac. It computes the aquariums and line parts once per puzzle. Step 6 measures the TypeScript generator again. The slowest case, 6x6 Hard, needed 238 attempts (median) and 1,587 (maximum).

## Implementation steps

Each group is one pull request. The user makes the commits. The game is not reachable before PR 7. Update `implementation-status.md` (new, repo root) after each step.

### PR 1: board model and checks

1. Copy `rng.ts` and its test. Add `board.ts`: `Size`, `SIZES`, `isSize`, `getCellCount`, `getRowIdx`, `getColIdx`, `getLineIdxs`, `Puzzle`. | files: `logic/rng.ts`, `logic/rng.test.ts`, `logic/board.ts`, `logic/board.test.ts` | verify: unit tests pass
2. Add `aquariums.ts`: `Aquarium` (top row, height, cells), `AquariumMark`, `getAquariums(puzzle)`, `getCellMark`, `tapMark(aquarium, mark, rowFromBottom, mode)`, and `getWallSegments` for the walls. | files: `logic/aquariums.ts`, `logic/aquariums.test.ts` | verify: tests cover all four tap cases, X on an upper row of an empty aquarium (no water appears), U-shaped aquariums, and the invariant
3. Add `checks.ts`: `countLineWater`, `getClueStatus` (`open`, `complete`, `error`), `isBoardSolved`. | files: `logic/checks.ts`, `logic/checks.test.ts` | verify: tests cover too much water, too many X, exact count, and clue 0

### PR 2: solvers

4. Add `solver.ts`: `countSolutions(puzzle, limit)` by backtracking on water levels. After each choice, stop the branch if a line has more water than its clue, or if its water plus undecided cells is less than its clue. Do not use `logicSolver.ts`, so the uniqueness test is independent. | files: `logic/solver.ts`, `logic/solver.test.ts` | verify: tests with 0, 1, and 2 or more solutions, and one 12x12 puzzle
5. Add `logicSolver.ts`: `Technique`, `TECHNIQUE_ORDER`, `createPuzzleGeometry(puzzle)`, `findStep(geometry, marks, technique)`, `solveByLogic`, `isSolvableByLogic`. A step holds the aquarium, the new mark, the line, and the reason case. The solver and the hints both use `findStep`. Build the geometry (aquariums, and the parts of each line) once per puzzle. | files: `logic/logicSolver.ts`, `logic/logicSolver.test.ts` | verify: one test per technique, for row and column, and for water and X; one column that crosses an aquarium in several rows

### PR 3: generator

6. Add `generate.ts`: `Level`, `LEVELS`, `LEVEL_TECHNIQUES`, `MAX_ATTEMPTS` (5000), `generatePuzzle(size, level, rngState)`. Grow aquariums from random start cells, merge single cells into a neighbor, renumber, and pick water levels. Reject a puzzle with no water, because it is solved at the start. | files: `logic/generate.ts`, `logic/generate.test.ts` | verify: generator tests below. Measure 60 seeds per size and level: maximum time, maximum attempts, and attempts to the first solvable puzzle. Report the results to the user before PR 4

### PR 4: hints

7. Add `hint.ts`: `Hint`, `NO_HINT_TEXT`, `getHint(puzzle, marks, solution)`. | files: `logic/hint.ts`, `logic/hint.test.ts` | verify: exact text per case; hint-by-hint play solves every test puzzle, from the empty board and from random correct partial marks

### PR 5: reducer and save

8. Add `game.ts` and `messages.ts`. State and actions as Takuzu. `GameState` holds `puzzle` and `marks` in place of `givens` and `values`, and `tapMode` (`'water'` or `'dry'`). New action: `pickTapMode`. A mode change keeps the shown hint and is not player input. | files: `logic/game.ts`, `logic/game.test.ts`, `logic/messages.ts` | verify: reducer tests with frozen state; no-op actions return the same object
9. Add `save.ts` (version 1). The save holds `size`, `level`, `aquariumIdxs`, `clues`, `marks`, not the mode. `parseSave` rejects a wrong version or shape, an aquarium that is not connected or has fewer than 2 cells, ids with gaps, clues outside 0 to `size`, a marks list with the wrong length, and marks that break the invariant. | files: `logic/save.ts`, `logic/save.test.ts` | verify: round-trip test and one test per rejection

### PR 6: screen

10. Add the storage wrapper and the effects hook. Keys: `game-hub:aquarium:save`, `game-hub:aquarium:settings`. | files: `storage.ts`, `useAquariumEffects.ts` | verify: step 14 tests
11. Add the picker, dialogs, and icons, copied from Takuzu with `aquarium-` classes. Add the mode switch: two buttons with `aria-pressed`, labels "Water" and "X". | files: `components/AquariumPicker.tsx`, `components/ConfirmDialog.tsx`, `components/SolvedDialog.tsx`, `components/TapModeSwitch.tsx`, `components/icons.tsx` | verify: typecheck and lint pass
12. Add the board, cell, and clue components. | files: `components/AquariumBoard.tsx`, `components/AquariumCell.tsx`, `components/AquariumClue.tsx` | verify: step 14 tests
    - The outer grid has one extra row and column for clues. The cell board is one item in it, so its `overflow: hidden` does not clip the clues.
    - Draw the walls as one SVG layer over the board, with `pointer-events: none`. Cell borders do not work, because they leave the 1 px gap open.
    - Draw the wave as an SVG path in the cell. It starts and ends at the same height, so neighbor cells connect.
    - Draw the hint outline as a layer above the water. The Takuzu inset `box-shadow` is behind the cell content, so water hides it.
13. Add the screen and styles. The `createSeed` prop is as in Takuzu. | files: `AquariumScreen.tsx`, `aquarium.css` | verify: step 14 tests
14. Add the screen integration tests. | files: `AquariumScreen.test.tsx` | verify: `npm test`

### PR 7: registration

15. Register the game. | files: `src/games/registry.ts`, `src/App.tsx`, `src/App.test.tsx`, `public/icons/aquarium.svg` (new) | verify: the route test passes and the home page shows the entry
16. Complete the reference and link it. | files: `docs/aquarium.md`, `docs/development.md` | verify: `npm run format:check`
17. Check on an iPhone-size viewport, in both themes, at 6x6 and 12x12. | files: none | verify: walls, wave, clues, and hint marks are readable; taps hit the correct cell; no scroll or zoom; 6x6 Hard and 12x12 Easy start without a visible delay on a real iPhone

At the end of each PR:

- Update `docs/aquarium.md` (new in PR 1) for the parts in that PR. Use the structure of `docs/takuzu.md`.
- Run `npm run format`, then `npm run check`. The format check includes the Markdown files in the repo root.

## Tests

- Follow the Takuzu patterns: Vitest, no React in logic tests, frozen inputs, seeds 1 and 2024 for generator and hints, one fixed seed for the screen.
- Generator, for each size, level, and seed:
  - `countSolutions(puzzle, 2)` is 1.
  - The puzzle is solvable at its level and not at the next-lower level.
  - Every aquarium is connected and has at least 2 cells.
  - The same seed gives the same puzzle.
- Generator time: the slowest measured 6x6 Hard and 12x12 Easy seeds, in less than 500 ms each, the Takuzu budget.
- Screen, as in `src/games/takuzu/TakuzuScreen.test.tsx`: picker, mode switch and taps, clue states, win and dialog, new game, save and reload, hint marks and lifetime. Put near-solved boards in `localStorage`.

## Risks

- **Tap size:** a 12x12 cell is about 29 px on a 390 px screen. The user accepted this size.
- **Generation time on iPhone:** only measured on a Mac. Generation runs on the main thread in the `start` action, as in Takuzu. Step 17 checks it on the device. If it is too slow, ask the user before a change.
- **Hard at 6x6:** about 1 in 350 random puzzles qualifies. A change to the aquarium shapes or techniques can cause fallbacks. The generator tests find this for the test seeds.

## Open questions

None.
