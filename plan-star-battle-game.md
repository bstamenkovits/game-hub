# Plan: Star Battle game

## Goal

Add the game Star Battle to the game hub, with the look and feature set of Takuzu.
For whom and why: not stated.

## Rules of the game

- The grid is N×N and has N connected regions.
- Each row, column, and region holds exactly K stars.
- Stars do not touch, also not diagonally.
- Each puzzle has exactly one solution.

## Acceptance criteria

1. The home page shows "Star Battle" with an icon. It opens `/games/star-battle`.
2. The picker offers the size (6×6, 8×8, 10×10, 12×12), the star count (1, 2), and the level (Easy, Medium, Hard). On 6×6 and 8×8, 2 stars is disabled.
3. **Start** shows a spinner, "Generating puzzle...", and **Cancel**. The page stays responsive. **Cancel** returns to the picker.
4. Each generated puzzle has one solution and needs the techniques of its level.
5. For each of the 18 combinations of size, star count, and level, 95% of puzzles generate in 10 s or less on the development Mac.
6. A tap cycles a cell: empty → × → star → empty.
7. A drag from an empty cell adds × to empty cells. A drag from a × removes ×. A drag from a star does nothing. A drag never changes a star.
8. Stars that touch, and all stars in a row, column, or region with more than K stars, get a red background immediately. No other cell gets it.
9. A hint first reports a wrong star or a wrong ×. Else it shows the next star step or × step that needs logic, with its reason cells. It does not change the board.
10. The game is solved when all stars are correct, with or without marks. The solved dialog opens.
11. An unsolved game resumes after a reload. The picker remembers the last started size, star count, and level.
12. The board matches the style in **Decisions** in both themes, and fits a 320 px wide screen.
13. The game works offline as an installed PWA, including generation.
14. `npm run check` and `npm run build` pass.

## Decisions

**Puzzles**

- 6×6 and 8×8 have 1 star. 10×10 and 12×12 have 1 or 2 stars. Reason: 2 stars has no valid arrangement on 6×6 and only 2 on 8×8.
- The picker shows the star count for all sizes. The default is 6×6, 1 star, Easy.
- Generation runs on the device only, in a web worker. There is no time-out.
- Gate: if a combination misses the 10 s limit, work stops and the user decides. Possible choices: remove the combination, raise the limit, or ship pre-generated puzzles.
- If the worker fails, the loading view shows an error text and a **Back** button. The text tells the user to close and reopen the app, because a deploy can remove the old worker file while the app is open.

**Levels**: each level includes the techniques of the previous one.

| Level  | Technique          | Rule                                                                                                                                   |
| ------ | ------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| Easy   | `starNeighbors`    | A cell next to a star is ×.                                                                                                            |
| Easy   | `unitFull`         | A row, column, or region has K stars. Its other cells are ×.                                                                           |
| Easy   | `lastCells`        | A unit has as many open cells as missing stars. These cells are stars.                                                                 |
| Easy   | `unitPlacements`   | All possible star positions in a unit block the same cell, which is ×. A cell in all positions is a star.                              |
| Medium | `confinement`      | The open cells of a region are all in one row or column, and both miss the same number of stars. Other cells are ×. Also the opposite. |
| Hard   | `multiConfinement` | The same rule with 2 to 4 adjacent rows or columns and a group of regions.                                                             |

**Input**

- There are no automatic marks.
- Keyboard and VoiceOver cycle a cell with a click.

**Screen**

- Hints do not show the simple × steps `starNeighbors` and `unitFull`. The game applies them internally and shows the next step after them.
- Marks count as player input: **New game** then asks "Discard this game?".
- A hint reason or an error replaces the region color. Region strokes stay visible.
- A canceled or interrupted generation is not saved.

**Style**

- The grid looks like the Takuzu grid. Region boundaries have a slightly thicker stroke.
- About 6 subtle region colors are reused. Regions that share an edge have different colors. No red, orange, or strong blue tint.
- A star is a solid orange circle at 60% of the cell (`#f5a623` dark, `#f0a020` light).
- A mark is a small red × at the cell center.

**Code**

- The id and the route are `star-battle`. The title is "Star Battle".
- `rng.ts`, the dialogs, and the icons are copied from Takuzu, per repo convention.

## Out of scope

- Undo, redo, reset, timer, sound, statistics, and a Check button.
- Automatic marks and pre-generated puzzles.
- Changes to Takuzu, Sudoku, or shared code, except the registry and the routes.
- New dependencies.

## Implementation steps

All files are new unless marked "edit". `SB/` = `src/games/star-battle/`.
After each step: run `npm run format` and `npm run check`, set the step to "In review" in `implementation-status.md` (new, repo root), update `docs/star-battle.md`, and wait for approval.

1. **Board model and checks** | files: `SB/logic/rng.ts`, `board.ts`, `checks.ts`, their tests, `docs/star-battle.md`, `implementation-status.md`
   - `board.ts`: `Size`, `StarCount`, `Cell = 'mark' | 'star' | null`, `RegionMap = readonly number[]`, `isStarCountAllowed(size, starCount)`, row, column, region, and neighbor index helpers.
   - `checks.ts`: `findRuleBreakIdxs` (stars only) and `isBoardSolved` (N×K stars and no rule break; ignores marks).
   - Verify: unit tests.

2. **Solvers** | files: `SB/logic/solver.ts`, `logicSolver.ts`, their tests
   - `solver.ts`: exact solver with propagation and a node limit. It finds a solution that differs from a given one, or proves that none exists. A search that reaches the limit returns "unknown", never "unique".
   - `logicSolver.ts`: `TECHNIQUE_ORDER`, `findNextStep(puzzle, board, techniques)` with `{ technique, value: 'star' | 'mark', cellIdxs, reasonIdxs, unit }`, and `solveByLogic(puzzle, techniques)`, which applies steps until none is left. It returns the solution, or `null`. `puzzle` is `{ size, starCount, regions }`.
   - The solver core works on typed arrays or row bitmasks. It builds `reasonIdxs` only when a hint needs them.
   - Hints and grading use the same `findNextStep`, so the rules exist once.
   - Verify: one row, column, and region test per technique where applicable. A solved result equals the exact solver result. The exact solver confirms 0 arrangements for 2 stars on 6×6, and 2 on 8×8.

3. **Generator and performance gate** | files: `SB/logic/generate.ts`, `generate.test.ts`, `puzzleFixtures.ts`
   - `generatePuzzle({ size, starCount, level }, seed)`:
     1. Make a random valid star arrangement. This is the intended solution. Its star cells never change region.
     2. Grow N connected regions around it, each with K stars.
     3. While the exact solver finds another solution, move one cell to a neighbor region. Use only a cell that is a star in the other solution and not in the intended one. Keep all regions connected. Limit: 400 moves.
     4. Score the map: the number of cells that the logic solver of the level leaves open. Move random cells between neighbor regions. Keep a move if the score does not increase. Stop at score 0. Limit: 150 moves.
     5. For Medium and Hard, reject a puzzle that the lower level solves.
     6. Restart with the next RNG state when a limit is reached, the exact solver returns "unknown", or step 5 rejects the puzzle. There is no unchecked fallback.
   - Score 0 proves one solution, because all techniques are sound. Tests confirm this with the exact solver.
   - This is the algorithm of the prototype, with its limits. Planned changes to make it faster, each kept only if the measurement improves:
     - Typed arrays or bitmasks in the logic solver. The prototype allocates arrays and sets for each check.
     - Score only the units that a move changes, where possible.
     - Skip sub-step 3 and use only the score.
     - Better region growth, for example a minimum region size, and tuned limits.
   - Measure with a temporary Vitest file and config in the scratchpad, outside the repo. Start with 10×10 and 12×12 and 5 seeds each, and stop early if they clearly fail. Then use at least 50 seeds per combination. Stop each run at 60 s and count it as a miss. This limit is not in the app. Record the median, p95, and maximum in `docs/star-battle.md`.
   - **Gate:** show the user the table. If a p95 is more than 10 s, stop. Do not start step 4 without approval.
   - Verify: fixed seeds give the same puzzle twice, connected regions, one solution, and the correct level. Permanent tests generate only combinations that finish well inside the CI time.
   - Save region maps from the measurement in `SB/logic/puzzleFixtures.ts`: all three levels, with at least one 2-star map each for 10×10 and 12×12. The solver, hint, save, and region color tests use them.

4. **Hints** | files: `SB/logic/hint.ts`, `hint.test.ts`
   - Order: wrong star, wrong ×, next logic step, fallback star from the solution, "No hint available.".
   - Text style follows Takuzu, for example "All open cells of region 2 are in row 3. So the other cells of row 3 cannot hold a star."
   - Before the search for a logic step, apply `starNeighbors` and `unitFull` to an internal copy of the board. These steps never show as a hint.
   - A × step returns only cells that are open in that copy.
   - Verify: exact result per technique. Hint-by-hint play solves the fixture puzzles, with and without marks for the simple × steps.

5. **Drag geometry** | files: `SB/logic/drag.ts`, `drag.test.ts`
   - `getCellIdxFromPoint(point, boardRect, size)` returns `null` outside the board.
   - `getCellIdxsBetween(fromIdx, toIdx, size)` fills the cells that a fast move skips.
   - Verify: unit tests for edges, corners, and diagonal moves.

6. **Reducer and save** | files: `SB/logic/game.ts`, `save.ts`, `messages.ts`, `SB/storage.ts`, tests for `game.ts` and `save.ts`
   - States: `picker`, `generating` (`size`, `starCount`, `level`, `seed`, `failed`), `game`.
   - Actions: the Takuzu actions, plus `pickStarCount`, `puzzleReady { seed, regions }`, `generationFailed { seed }`, `cancelGeneration`, and `paintCells { cellIdxs, mode: 'mark' | 'erase' }`. `puzzleReady` and `generationFailed` with an old seed are ignored.
   - A change to 6×6 or 8×8 sets the star count to 1.
   - `requestHint` gets the solution from `solveByLogic` with the regions and all techniques. The solution is not stored. A `null` result gives "No hint available.".
   - A changed cell, by tap or drag, clears the hint.
   - `paintCells` does nothing when the game is solved or the confirm dialog is open. It skips stars and invalid indices.
   - The reducer returns the same object when nothing changes.
   - Save keys: `game-hub:star-battle:save` and `game-hub:star-battle:settings`, version 1. The save holds size, star count, level, regions, and cells.
   - `parseSave` rejects a wrong version, an invalid combination, wrong lengths or values, and a region map without N connected regions.
   - Verify: unit tests, including every rejected save case.

7. **Worker** | files: `SB/generator.worker.ts`, `SB/startGeneration.ts`
   - `startGeneration(request, { onReady, onError })` creates the worker with `new Worker(new URL('./generator.worker.ts', import.meta.url), { type: 'module' })` and returns a cancel function that calls `terminate()`.
   - Verify: `npm run build` writes the worker as a `.js` file, and the service worker precache list contains it.

8. **Region colors, board, and components** | files: `SB/logic/regionColors.ts` and its test, `SB/star-battle.css`, `SB/components/StarBattleBoard.tsx`, `StarBattleCell.tsx`, `StarBattlePicker.tsx`, `GeneratingView.tsx`, `ConfirmDialog.tsx`, `SolvedDialog.tsx`, `icons.tsx`
   - `getRegionColorIdxs(regions, size)` gives one of 6 colors to each region, with backtracking. It is deterministic.
   - Copy the Takuzu board CSS (`gap: 1px`, `overflow: hidden`, 12 px radius, container size).
   - Region strokes: a 3 px `::before` (right) and `::after` (bottom) on boundary cells, centered on the 1 px gap. The cell center does not move. Only the inner boundaries get a stroke. Both pseudo-elements get `z-index: 1` and `pointer-events: none`, and extend 2 px at both ends to close the corners.
   - Start tints and stroke colors. The user reviews them in step 9:

     | Theme | Tints                                                       | Stroke    |
     | ----- | ----------------------------------------------------------- | --------- |
     | Dark  | `#2b3a2e` `#25393b` `#362f45` `#3b3a26` `#333336` `#2b3346` | `#8e8e93` |
     | Light | `#dcefdc` `#d5eeee` `#e6def5` `#f3efcf` `#e9e9ec` `#dde4f2` | `#6c6c70` |

   - Cell label: "Row 1, column 2, region 3, star, rule break, hint: mark, hint reason" (applicable parts only).
   - Components use no hooks.
   - Verify: unit test that regions with a shared edge have different colors, for all fixture puzzles.

9. **Screen, effects, and drag input** | files: `SB/StarBattleScreen.tsx`, `SB/useStarBattleEffects.ts`, `SB/StarBattleScreen.test.tsx`, `src/App.tsx` (edit: route), `src/App.test.tsx` (edit)
   - The one effects hook writes the save and settings, starts and cancels generation, and holds the drag data in a `useRef`. It returns the board pointer handlers and the cell click handler. The generation effect cleanup calls the cancel function, so StrictMode and page exit stop the worker.
   - A drag starts when the pointer enters a second cell. It then also changes the start cell. The mode comes from the start cell.
   - Cells are found from the board rectangle, without `setPointerCapture`.
   - A click that follows a drag is ignored. A keyboard click is never ignored. The next `pointerdown` clears this state.
   - A drag that leaves the board clears the last cell. It continues from the entry cell with no fill.
   - `pointercancel` ends the drag. A second pointer is ignored. A mouse move with no pressed button ends the drag.
   - Props for tests: `createSeed` and `startGeneration`.
   - Verify: integration tests (see **Tests**). The user opens `/games/star-battle` with `npm run dev -- --host` and reviews the tints and strokes in both themes. On an iPhone, the user tests the drag, the click after a drag, and the 12×12 generation time.

10. **Registration and docs** | files: `src/games/registry.ts` (edit), `public/icons/star-battle.svg`, `docs/star-battle.md`, `docs/development.md` (edit: list of finished games), `docs/architecture.md` (edit: worker and drag patterns)
    - Verify: `npm run check` and `npm run build`. Test offline generation on the Mac with `npm run preview`. After the deploy, the user tests the installed PWA offline on an iPhone.

## Tests

- Unit tests are next to each logic file. They use the Takuzu patterns: `parseGrid`, `freezeDeep`, and seeds `1` and `2024`.
- `StarBattleScreen.test.tsx` follows `src/games/takuzu/TakuzuScreen.test.tsx`. Groups: picker, loading (ready, cancel, failure, late result), board, tap, drag, live errors, solved, new game, save, and hint.
- Screen tests inject a fake `startGeneration`, because jsdom has no worker. They use a fixed small puzzle.
- Drag tests mock `getBoundingClientRect`, because jsdom has no layout. They cover: mark, erase, start on a star, skipped cells, leaving the board, `pointercancel`, a second pointer, and the click after a drag.

## Risks

- **12×12 generation can miss the limit.** The prototype found no 12×12 puzzle in 30 s (1 run per level and star count). 10×10 needed 4 to 21 s (median per level, 2 to 9 puzzles). Step 3 finds this out before any screen work.
- **An iPhone can be slower than the Mac.** The gate does not measure this. The user checks it in step 9.
- **iOS pointer behavior is not verified**, especially the click after a drag. jsdom tests cannot prove it.
- **Small cells.** A 12×12 cell is about 24 px on a 320 px screen, below the 44 px guideline. Takuzu 14×14 has about 21 px.

## Open questions

None.
