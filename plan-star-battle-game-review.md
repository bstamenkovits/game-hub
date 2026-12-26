# Plan Review: Star Battle game

## Verdict

**REVISE**: The plan's own prototype data misses acceptance criterion 5, and step 3 does not say what will be faster. The generator loop also leaves out rules it needs to be correct.
Issues: 1 HIGH, 6 MID, 5 LOW

## Issues

### [H1] Criterion 5 is already contradicted by the prototype, and the gate run has no bound

- **Severity:** HIGH
- **Category:** feasibility
- **Plan location:** Criterion 5, step 3, Risks (first item)
- **Problem:** The prototype's 10×10 medians were 4 to 21 s, and it found no 12×12 puzzle in 30 s. The limit is p95 of 10 s or less. The plan does not say whether step 3 is the prototype algorithm or how it differs. As written, the likely result is that work stops at the gate. The gate also cannot finish reliably: 18 combinations × 50 seeds with no time limit can run without end on 12×12.
- **Evidence:** Plan lines 21, 38, 107-108, and 171. Line 95 defines `findNextStep` on a `Cell` array and returns reason lists. Takuzu uses `Int8Array` work cells in its solver loop instead (`/Users/bela/Developer/projects/game-hub/src/games/takuzu/logic/logicSolver.ts:269`).
- **Fix:**
  1. In step 3, state the prototype algorithm and each change that is expected to make it faster.
  2. Run the solver core on row bitmasks or typed arrays. Build `reasonIdxs` and text only for hints. Keep one rule implementation.
  3. Accept a puzzle when the level's logic solver solves it. Sound techniques already prove one solution. Use the exact solver as a search heuristic only if measurement shows that it helps, and always in tests.
  4. Add a cap per run to the measurement harness (for example 60 s) and count capped runs as misses. Do not add this cap to the app, because the user decided on no time-out.
  5. Measure 10×10 and 12×12 first, with few seeds. Stop early if they clearly fail.
  6. List the options that the user gets if the gate fails: drop combinations, raise the limit, or ship pre-generated puzzles (now out of scope).

### [M1] Generator sub-steps 3 and 4 are underspecified

- **Severity:** MID
- **Category:** correctness
- **Plan location:** Step 3, sub-steps 3, 4, and 6
- **Problem:** "Move one of its star cells" does not exclude stars shared with the intended solution. Moving a shared star gives its region K-1 stars and breaks the intended solution. "Change region edges until..." has no score, no acceptance rule, and no iteration limit, so "restart on failure" has no trigger. The exact solver can return "unknown", but the generator has no rule for it.
- **Evidence:** Plan lines 94, 103, 104, and 106.
- **Fix:**
  - Move only a cell that is a star in the other solution and not in the intended one.
  - Never move an intended star cell in sub-step 4.
  - Define the score (for example, the number of cells the logic solver leaves open), the acceptance rule, and the maximum number of edits before a restart.
  - Treat "unknown" as a failure that causes a restart.

### [M2] The solution source for hints is missing, and the solver signature is incomplete

- **Severity:** MID
- **Category:** under-engineering
- **Plan location:** Steps 2, 4, and 6
- **Problem:** Hints need the solution to find a wrong star, a wrong ×, and the fallback star. `puzzleReady` and the save hold only the regions, and no step says where the solution comes from. `findNextStep(board, techniques)` also has no regions, size, or star count, so it cannot apply the rules.
- **Evidence:** Plan lines 95, 112, 124, and 127. Takuzu recomputes the solution from the givens (`/Users/bela/Developer/projects/game-hub/src/games/takuzu/logic/game.ts:101`).
- **Fix:**
  - In step 6, `requestHint` calls `solveByLogic` on an empty board with the regions and all of `TECHNIQUE_ORDER`. A `null` result gives "No hint available.".
  - In step 2, add a `puzzle` parameter `{ size, starCount, regions }` to `findNextStep` and `solveByLogic`.
  - State that a changed cell, by tap or drag, clears the hint, as in Takuzu.

### [M3] Region strokes will be partly hidden and will have holes at the corners

- **Severity:** MID
- **Category:** correctness
- **Plan location:** Step 8, region strokes
- **Problem:** The copied cell has `position: relative` and no `z-index`. The next cell therefore paints over the part of the stroke that extends onto it. A stroke that is only as long as its cell also leaves the 1 px gap open where strokes meet or continue. The plan gives no stroke color.
- **Evidence:** Plan line 138. `/Users/bela/Developer/projects/game-hub/src/games/takuzu/takuzu.css:186-208`.
- **Fix:**
  - Give both pseudo-elements `z-index: 1` and `pointer-events: none`.
  - Extend each stroke by 2 px at both ends. The board's `overflow: hidden` clips the outer edge.
  - Add a stroke color for each theme to the start tints table.

### [M4] `npm run check` fails from step 1 because of the plan file

- **Severity:** MID
- **Category:** feasibility
- **Plan location:** "After each step: run `npm run check`"
- **Problem:** `prettier --check .` includes Markdown files in the repo root. The plan's levels table and tints table are not aligned as Prettier formats them. The failure has nothing to do with the game code.
- **Evidence:** Plan lines 44-51 (row 50 is wider than its column) and 141-144. `/Users/bela/Developer/projects/game-hub/package.json:14`. `/Users/bela/Developer/projects/game-hub/.prettierignore:1-4` does not list the file.
- **Fix:** Add to step 1: run `npm run format` before the first check. Also format `implementation-status.md` after each update.

### [M5] The user cannot see the UI until step 10

- **Severity:** MID
- **Category:** rollout
- **Plan location:** Steps 8, 9, and 10
- **Problem:** Step 8 asks the user to review the tints in both themes, but no route shows the board until step 10. The two iPhone risks (drag and generation time) are also tested last, after all the work that depends on them.
- **Evidence:** Plan lines 139, 159-160, and 172-173. `/Users/bela/Developer/projects/game-hub/src/App.tsx:23-25`.
- **Fix:**
  - Move the `App.tsx` route and its `App.test.tsx` test to step 9. Keep the registry entry and the icon in step 10.
  - Move the tint review to the step 9 verify line.
  - In step 9, the user tests drag, click after drag, and 12×12 generation time on the iPhone with `npm run dev -- --host` (`/Users/bela/Developer/projects/game-hub/docs/development.md:28`).

### [M6] Slow combinations can end up with no permanent tests

- **Severity:** MID
- **Category:** testing
- **Plan location:** Steps 3, 4, and 8
- **Problem:** Permanent tests use only combinations that generate quickly. The slow ones are likely 12×12 and 2-star, so 2-star solver, hint, and color behavior can go untested. CI also runs with coverage, which already made a Takuzu solver test slow.
- **Evidence:** Plan lines 109, 115, and 148. `/Users/bela/Developer/projects/game-hub/.github/workflows/ci.yml:27`. `/Users/bela/Developer/projects/game-hub/docs/takuzu.md:84`.
- **Fix:** In step 3, save region maps from the measurement run as static test fixtures. Include at least one 10×10 and one 12×12 map with 2 stars, and cover all three levels. Use them in the solver, hint, save, and region color tests. Generate live only for the fast combinations.

### [L1] A drag that leaves and re-enters the board can mark cells it did not touch

- **Severity:** LOW
- **Category:** edge-case
- **Plan location:** Steps 5 and 9
- **Problem:** `getCellIdxsBetween` fills a straight line between the exit cell and the entry cell.
- **Evidence:** Plan lines 118-119 and 153.
- **Fix:** When `getCellIdxFromPoint` returns `null`, clear the last cell. Continue from the entry cell with no fill. Add this to the "leaving the board" test.

### [L2] `paintCells` has no rule for a locked board

- **Severity:** LOW
- **Category:** correctness
- **Plan location:** Step 6
- **Problem:** Disabled cells block clicks, but the drag handlers are on the board.
- **Evidence:** Plan lines 124 and 151.
- **Fix:** The reducer ignores `paintCells` when `solved` or `confirmOpen` is true, and it skips stars and invalid indices. Add unit tests.

### [L3] The worker file can disappear after a deploy while the app is open

- **Severity:** LOW
- **Category:** rollout
- **Plan location:** Decisions (worker failure), step 7
- **Problem:** The service worker updates at once and removes old caches. A page that is still open then requests an old worker file name, and each **Start** fails until a reload.
- **Evidence:** `/Users/bela/Developer/projects/game-hub/vite.config.ts:31`. `/Users/bela/Developer/projects/game-hub/node_modules/vite-plugin-pwa/dist/index.js:835,875-876`.
- **Fix:** Make the error text tell the user to close and reopen the app. Add no retry code.

### [L4] The offline PWA test on the iPhone is not possible before a deploy

- **Severity:** LOW
- **Category:** testing
- **Plan location:** Step 10, verify line
- **Problem:** A service worker needs HTTPS or localhost. The site deploys on a push to `main` or by manual dispatch.
- **Evidence:** Plan line 160. `/Users/bela/Developer/projects/game-hub/.github/workflows/deploy.yml:3-6`.
- **Fix:** Before the merge, test offline generation on the Mac with `npm run build` and `npm run preview`. List the iPhone PWA test as a check after the deploy.

### [L5] No PR split is stated

- **Severity:** LOW
- **Category:** reviewability
- **Plan location:** Implementation steps
- **Problem:** The whole game is too large to review in one sitting. The approval after each step reduces this risk.
- **Evidence:** Plan lines 83-160.
- **Fix:** Offer the user the split below. The user decides and makes the commits.

## Edge Cases

| #   | Edge case                                                           | Likelihood | Impact       | Coverage | Action                                                                  |
| --- | ------------------------------------------------------------------- | ---------- | ------------ | -------- | ----------------------------------------------------------------------- |
| E1  | 10×10 or 12×12 generation takes more than 10 s                      | common     | degraded     | partial  | see [H1]                                                                |
| E2  | The other solution shares stars with the intended one               | common     | wrong result | missing  | see [M1]                                                                |
| E3  | The exact solver returns "unknown" during generation                | occasional | wrong result | partial  | see [M1]                                                                |
| E4  | Player places stars without ×, so hints keep showing simple × steps | common     | degraded     | partial  | Ask the user whether star steps come first when the player has no marks |
| E5  | Drag leaves the board and re-enters                                 | occasional | wrong result | partial  | see [L1]                                                                |
| E6  | Click after a drag on iOS                                           | common     | wrong result | covered  | Test on the iPhone in step 9, see [M5]                                  |
| E7  | Mouse button released outside the board                             | occasional | wrong result | covered  | none                                                                    |
| E8  | Late worker result after **Cancel**                                 | occasional | wrong result | covered  | none                                                                    |
| E9  | StrictMode runs the generation effect twice in development          | common     | degraded     | partial  | Effect cleanup calls the cancel function                                |
| E10 | Deploy while the app is open                                        | occasional | degraded     | partial  | see [L3]                                                                |
| E11 | Drag on a solved board                                              | occasional | cosmetic     | missing  | see [L2]                                                                |

## Suggested PR Split

1. PR 1: board model, solvers, generator, gate result | steps: 1-3 | ~1,000 lines with tests
2. PR 2: hints, drag geometry, reducer, save | steps: 4-6 | ~1,200 lines with tests
3. PR 3: worker, components, screen, route, registration, docs | steps: 7-10 | ~1,500 lines with tests

PR 1 and PR 2 add code that no route uses, so `main` stays deployable. Each is still above 400 lines. Split by step if the user wants smaller PRs.

## Unverified Assumptions

- **Prototype timings and algorithm:** The prototype is not in the repo. Get its code or description before you revise step 3.
- **2-star arrangement counts (none on 6×6, two on 8×8):** Not checked. Count them with the exact solver in step 2.
- **Medium and Hard puzzles are common enough on 6×6:** Not checked. The step 3 table shows this.
- **Worker output is a precached `.js` file:** The glob in `/Users/bela/Developer/projects/game-hub/vite.config.ts:53` matches `.js`. The build output was not checked. Step 7 checks it.
- **iOS pointer and click order after a drag:** Needs a real iPhone.
- **[M4]:** Based on the table alignment and the Prettier config. Prettier was not run. Confirm with `npm run format:check`.
- **PR sizes:** Estimates only.

## Hand-off Instructions

1. Get the prototype algorithm and its results. Use them to fix [H1] and [M1].
2. Apply [M2], [M3], [M4], [M5], and [M6].
3. Apply [L1] to [L4]. They are one-line plan changes.
4. Ask the user about the gate-failure options in [H1], the hint order in E4, and the PR split in [L5]. Do not decide these.
5. Run this review again after the revision, because [H1] is HIGH.
