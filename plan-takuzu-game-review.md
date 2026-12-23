# Plan Review: Takuzu game

## Verdict
**APPROVE WITH CHANGES**: the approach follows the Sudoku pattern and can be built, but four spec gaps need fixing before implementation (solver definition, solver rules, the difficulty check, step order).
Issues: 0 HIGH, 4 MID, 5 LOW

## Issues

### [M1] The "Advanced count" definition is wrong, so Medium may never need its own technique
- **Severity:** MID
- **Category:** correctness
- **Plan location:** Decisions, Medium technique; Step 5
- **Problem:** The plan says "cells where it would create three in a row get the other symbol". If X is the symbol with one placement left, putting X where it makes XXX is already handled by Pair and Sandwich. Built as written, the technique adds nothing. Medium puzzles would then always fall back after 20 attempts, and AC 4 fails without anyone noticing.
- **Evidence:** plan line 28: "one remaining placement of a symbol; cells where it would create three in a row get the other symbol".
- **Fix:** Reword in Decisions and Step 5: "The line needs exactly one more X. For each empty cell p: if X goes at p, every other empty cell gets Y. If that makes YYY anywhere in the line, p cannot be X, so p gets Y." Add a Step 5 unit test with a hand-made line that Pair, Sandwich and Count cannot solve but Advanced count can.

### [M2] `countSolutions` and the full-grid fill do not say they enforce the distinct-lines rule
- **Severity:** MID
- **Category:** correctness
- **Plan location:** Steps 5, 6
- **Problem:** A Hard puzzle that needs Unique lines has a unique solution only under rule 3. If `countSolutions` checks only rules 1 and 2, it returns 2 for these puzzles, and the Step 6 check `countSolutions(givens, 2) === 1` fails. The same applies to the soundness check in Step 5. The fill step says only "valid full grid".
- **Evidence:** plan lines 60-61. In Sudoku, `isValidFullGrid` relies on `countSolutions` checking every rule: src/games/sudoku/logic/generate.test.ts:15-19.
- **Fix:** In Step 5, state that `countSolutions` enforces all three rules: no three in a row, at most size/2 of each symbol per line, and no two equal complete rows or complete columns. In Step 6, state the same for the solution fill. Add a `countSolutions` test where only rule 3 makes the solution unique.

### [M3] "Which techniques were used" depends on the order the solver tries them. Use a lower-level solve.
- **Severity:** MID
- **Category:** design / over-engineering
- **Plan location:** Step 5 (`solveByLogic` returns techniques used), Step 6 (acceptance test)
- **Problem:** A technique can be in the "used" list even when a simpler technique would have solved the same step. It is correct only if the solver always tries the simplest technique first, and the plan does not say so. Tracking which techniques were used also adds return-type complexity.
- **Evidence:** plan line 60. Sudoku uses a boolean `isSolvableByLogic` with a fixed `TECHNIQUE_ORDER`, simplest first: src/games/sudoku/logic/logicSolver.ts:33-43, src/games/sudoku/logic/generate.ts:137.
- **Fix:** Make the solver return a boolean: `isSolvableByLogic(grid, size, techniques)`, like Sudoku. In Step 6, accept a Medium puzzle only when `!isSolvableByLogic(givens, size, LEVEL_TECHNIQUES.easy)`, and a Hard puzzle only when `!isSolvableByLogic(givens, size, LEVEL_TECHNIQUES.medium)`. Add to the Step 6 tests: for each Medium or Hard result that is not a fallback, the next-lower level's technique set does not solve it.

### [M4] Step 12 asks for a manual check before the route exists, and the screen has no test until Step 13
- **Severity:** MID
- **Category:** feasibility / testing
- **Plan location:** Steps 12, 13, 14
- **Problem:** Step 12's verify says "manual check on an iPhone-size viewport in `npm run dev`", but `/games/takuzu` is only routed in Step 14, so you cannot open the screen. Step 12 also ends with "check passes and user review" while the new screen has no integration test, which is against the Definition of Done in CLAUDE.md.
- **Evidence:** src/App.tsx:22 (only Sudoku is routed); plan lines 54, 67-69.
- **Fix:** Merge Steps 12 and 13: the screen, hook and CSS ship together with `TakuzuScreen.test.tsx`. Move the manual iPhone-viewport check to the end of Step 14, after the route is added. Alternative: move the route and registry entry (Step 14) before the screen step.

### [L1] `solution` is kept in state and in the save but gameplay never uses it
- **Severity:** LOW
- **Category:** over-engineering
- **Plan location:** Decisions, Storage; Steps 8, 9
- **Problem:** Check and win use the rules only (AC 8, 11), and marking cells that differ from the solution is out of scope. Keeping `solution` in `GameState` means extra save validation, like Sudoku's `isValidFullGrid` and `hasGivensFromSolution` (src/games/sudoku/logic/save.ts:96-104).
- **Fix:** Keep `solution` in `GeneratedPuzzle` for the tests. Drop it from `GameState` and the save. If the user wants it kept, state why.

### [L2] Thirty timing assertions in CI can fail at random
- **Severity:** LOW
- **Category:** testing
- **Plan location:** Step 6 verify, AC 5
- **Problem:** Asserting under 500 ms for 15 pairs x 2 seeds runs in CI and under `test:coverage` instrumentation. That gives 30 chances to fail by timing alone. Sudoku asserts timing once, on the worst case (src/games/sudoku/logic/generate.test.ts:73-78).
- **Fix:** Measure all 30 once during Step 6 to meet the budget decision. Keep timing assertions in the test only for 14x14 Hard with seeds 1 and 2024.

### [L3] The Step 1 verify line names the wrong range
- **Severity:** LOW
- **Category:** requirements
- **Plan location:** Step 1
- **Fix:** Change "file lists steps 2-14" to "steps 2-15", or renumber after the [M4] merge.

### [L4] `implementation-status.md` in the repo root conflicts with the docs rule in CLAUDE.md
- **Severity:** LOW
- **Category:** design
- **Plan location:** Decisions, Docs; Step 1
- **Problem:** CLAUDE.md says "All documentation goes as markdown files in the `/docs/` directory". The plan puts the file in the repo root and does not say whether it gets committed.
- **Fix:** Ask the user: put it in `docs/` or the root, and committed or temporary.

### [L5] When the settings get written is not defined
- **Severity:** LOW
- **Category:** requirements
- **Plan location:** AC 2, Step 12
- **Problem:** "Last pick" can mean the last size or level tapped in the picker, or the last pick used for Start. This changes when `useTakuzuEffects` writes settings and what the picker state starts from. `initFromSave` must also read settings so the picker state can start with a size and level. The plan does not say this.
- **Fix:** Choose one (suggestion: write settings on `start`). State it in Step 12. State that `initFromSave` returns `{ screen: 'picker', size, level }` from `loadSettings()`, or 6 and Easy when there are no settings.

## Edge Cases
| # | Edge case | Likelihood | Impact | Coverage | Action |
|---|-----------|------------|--------|----------|--------|
| E1 | A Hard puzzle is unique only under rule 3, and the test solver ignores rule 3 | common (Hard) | wrong result (test fails or misleads) | missing | see [M2] |
| E2 | Medium never needs Advanced count because of the wording | common | wrong result (difficulty) | missing | see [M1] |
| E3 | 6x6 Hard always falls back | common | degraded (Hard is easier) | covered (accepted risk) | none |
| E4 | 14x14 Hard goes over 500 ms | occasional | degraded (UI freezes) | covered (measure, then ask) | none |
| E5 | A tampered save holds a full board with no rule breaks, so it loads as unsolved | rare | cosmetic | missing | none needed |
| E6 | Auto-win while a fun message shows: the 5 s timer hides "Solved" | occasional | wrong result (AC 11) | partial | In Step 8, the win sets the message to `SOLVED_MESSAGE` with a new id. Add a test: Check, then win within 5 s, then advance timers; "Solved" still shows. |
| E7 | `localStorage` is blocked or full | occasional | degraded | covered (try/catch, `setItem` spy) | none |
| E8 | A fast double tap on a cell triggers iOS zoom | common | degraded | covered by `.game-surface` `touch-action: none` (src/index.css:40-43) | none |

## Simpler Alternative
None at the plan level. [M3] and [L1] are the simplifications.

## Suggested PR Split
The repo shipped Sudoku as one branch and one PR (commit 7089b9c), and the plan has a user review after each step. One PR is consistent with that. If the user wants smaller PRs:
1. PR 1: logic only (Steps 2-9, with the [M1]-[M3] fixes). No UI, deployable. Large because of the solver and tests.
2. PR 2: storage, components, screen, integration test, route, icon, docs (Steps 10-15).

## Unverified Assumptions
- The full-grid fill by randomized backtracking for 14x14, with the distinct-lines rule, fits the budget. Check with the Step 6 measurement.
- `docs/todo.md` has a Sudoku section (docs/todo.md:3). The plan's doc step does not list it. Check if it needs a Takuzu section.
- `HomePage.test.tsx` and `main.tsx` were not read. Check that adding a registry entry does not break a test that counts games.

## Hand-off Instructions
1. Apply fixes: [M1], [M2], [M3], [M4]. Then [L1]-[L5] where the user agrees.
2. Ask the user: [L1] (drop `solution`), [L4] (location of the status file), [L5] (when settings get written). Also ask the open question already in the plan (architecture.md).
3. Add the E6 test to Step 8 or Step 13.
4. Re-review not required (no HIGH).
