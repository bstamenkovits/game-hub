# Plan Review: Tents and Trees

## Verdict

**APPROVE WITH CHANGES**: the approach is sound and matches the Takuzu code. Three MID gaps need direct edits to the plan, not a redesign.
Issues: 0 HIGH, 3 MID, 4 LOW

## Issues

### [M1] `null` semantics are not specified for trees or the solver result

- **Severity:** MID
- **Category:** correctness
- **Plan location:** Data; Techniques; Live marks; Drag; Hints, order 1; steps 2, 4, 6, 12
- **Problem:** `values` is `null` on trees, so "empty" and "tree" look the same in the grid. The plan defines "free" (empty and not a tree) only for the techniques, but uses "empty" in `findBlockedTreeIdxs`, `getClueStates` and the drag rules.
  - A literal implementation counts trees as available cells. In a drag it marks trees as grass, and `parseSave` then rejects that save, so the game is lost on reload.
  - The plan does not say when `solveByLogic` stops or what its result holds. `isBoardSolved` ignores grass. If the solver stops there, the remaining free cells stay `null`, and a Takuzu-style comparison reports correct grass as wrong.
- **Evidence:**
  - Plan: "`values: Grid` (null on trees)", "no adjacent empty cell", "tents + empty cells < clue", "a mark on a tree" (rejected by `parseSave`).
  - `/Users/bela/.t3/worktrees/game-hub/t3-dce7b54e-c2afdf8f28d7e632/src/games/takuzu/logic/hint.ts:334-338` compares each non-null cell with `solution[cellIdx]`.
  - `/Users/bela/.t3/worktrees/game-hub/t3-dce7b54e-c2afdf8f28d7e632/src/games/takuzu/logic/logicSolver.ts:272-280` loops until no cell is `EMPTY`. That condition is never true here if trees stay `null`.
- **Fix:**
  1. Move the "free" definition to "Data". Use "free" in the checks, drag and hint sections. Add one shared helper in `board.ts`, for example `isFreeCell(puzzle, values, cellIdx)`.
  2. State that `solveByLogic` runs until every free cell has a mark, then checks `isBoardSolved`. The result has `tent` or `grass` on each non-tree cell and `null` on trees. `lineFull` always completes the grass after the last tent.
  3. Add tests: a drag path across a tree leaves it `null`; a tree next to a trapped tree does not count as an empty cell; the solver result has no `null` outside trees.

### [M2] The `segments` hint text is false when the line has an even run

- **Severity:** MID
- **Category:** correctness
- **Plan location:** Hints, text table, row `segments`
- **Problem:** The step marks only odd runs, but K counts the missing tents of the full line. Example: runs of 3 and 2 with 3 missing tents. The step marks `tent, grass, tent`, and the text says "Row N needs 3 more tents. They fit in the marked cells in only one way." The marked cells hold only 2 tents, and the third goes in the unmarked run, which has two options.
- **Evidence:** Plan: "each odd run alternates tent, grass, tent" and "They fit in the marked cells in only one way."
- **Fix:** Use a text that is true in both cases, for example: `Row N needs K more tents. That is the most that fit, so the marked cells are fixed.` Show the text to the user for approval. In `hint.test.ts`, add a line with one odd run and one even run.

### [M3] Parts 5 and 6 are too large for one review

- **Severity:** MID
- **Category:** reviewability
- **Plan location:** Implementation steps, parts 1, 2, 4, 5, 6
- **Problem:** The plan calls each part "one reviewable PR", but part 5 is about 900 lines and part 6 about 1,350. Parts 1, 2 and 4 are 600 to 800. Part 5 joins two separate concerns: the reducer and persistence.
- **Evidence:** Plan estimates. They agree with the equivalent Takuzu files: about 800 non-blank lines for state and save, and about 1,200 for the screen.
- **Fix:** Split on the existing step boundaries. See "Suggested PR Split". No step content changes.

### [L1] A drag that leaves the board from its start cell marks nothing

- **Severity:** LOW
- **Category:** edge-case
- **Plan location:** Drag, `dragTo`
- **Problem:** If the first qualifying move is outside the board, `hasMoved` becomes true and `lastCellIdx` becomes null. The start cell is never marked, also when the finger comes back, and the tap is blocked. This conflicts with acceptance criterion 5.
- **Evidence:** Plan: "Outside the board: sets `lastCellIdx` to null. The path starts again at the next cell."
- **Fix:** State that when `hasMoved` becomes true and `isMarking` is true, the start cell becomes grass, also if the point is outside the board. Add this case to `game.test.ts`.

### [L2] The grass preview is almost invisible in the dark theme

- **Severity:** LOW
- **Category:** design
- **Plan location:** Hints, "Marks"; Icons and colors
- **Problem:** Grass has no icon, so its preview is only a fill. `#24402c` at 40% on the Takuzu empty color `#2c2c2e` gives about `#29342d`. In a hint with tents and grass, the grass targets look like empty cells with a frame.
- **Evidence:** Plan color table; `/Users/bela/.t3/worktrees/game-hub/t3-dce7b54e-c2afdf8f28d7e632/src/games/takuzu/takuzu.css:6`
- **Fix:** Show the grass preview as the full grass fill plus the accent frame. Keep 40% for the tent icon. Ask the user to confirm.

### [L3] Verify lines of the parts do not match the CI gate

- **Severity:** LOW
- **Category:** testing
- **Plan location:** Steps 1 to 14
- **Problem:** `npm run check` runs only in step 15. CI runs typecheck, lint, format check, coverage tests and build on every PR, so lint or format errors show late.
- **Evidence:** `/Users/bela/.t3/worktrees/game-hub/t3-dce7b54e-c2afdf8f28d7e632/.github/workflows/ci.yml:24-34`
- **Fix:** Add one sentence before part 1: "Each part ends with `npm run check`."

### [L4] Documentation comes only in the last part

- **Severity:** LOW
- **Category:** requirements
- **Plan location:** Step 14
- **Problem:** The project rule is "Always add or update documentation whenever a change is made". Parts 1 to 7 have no docs, and part 6 makes the route reachable.
- **Evidence:** `Claude.md`, section "Docs"
- **Fix:** Create `docs/tents.md` with the screen part and add drag in the drag part. Or get the user's explicit approval to keep the docs last.

## Edge Cases

| #   | Edge case                                                                                       | Likelihood                                         | Impact                                          | Coverage                                                            | Action   |
| --- | ----------------------------------------------------------------------------------------------- | -------------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------- | -------- |
| E1  | Drag path crosses a tree                                                                        | common                                             | data loss (save rejected) if a tree gets a mark | partial: criterion 5 forbids it, the reducer text says only "empty" | see [M1] |
| E2  | Hint with correct grass on the board                                                            | common                                             | wrong result if the solver result is incomplete | partial                                                             | see [M1] |
| E3  | `segments` step in a line with an even run                                                      | occasional                                         | wrong result (text)                             | missing                                                             | see [M2] |
| E4  | Drag starts in an edge cell and leaves the board                                                | occasional                                         | degraded                                        | missing                                                             | see [L1] |
| E5  | Fast drag skips cells                                                                           | common                                             | degraded                                        | covered (Bresenham)                                                 | none     |
| E6  | Click after a drag that returns to its start cell                                               | occasional (mouse)                                 | wrong result                                    | covered (`hasMoved`)                                                | none     |
| E7  | Second finger on the board                                                                      | occasional                                         | wrong result                                    | covered (`isPrimary`)                                               | none     |
| E8  | Mouse press starts on a clue, then moves into the cells: `dragTo` uses the old `drag`           | rare (desktop only; touch events stay on the clue) | degraded                                        | missing                                                             | none     |
| E9  | Click without a pointer event (keyboard, screen reader) after a drag: one activation is ignored | rare                                               | degraded                                        | missing                                                             | none     |
| E10 | Generator reaches `MAX_ATTEMPTS` and throws in the reducer                                      | rare (prototype maximum 429 of 5,000)              | outage of the game screen                       | covered by measurement in step 5                                    | none     |
| E11 | Valid save shape, but the puzzle is not solvable by logic                                       | rare (hand-edited save)                            | degraded                                        | covered (`No hint available.`)                                      | none     |

## Suggested PR Split

Sizes are estimates, with tests.

1. PR 1: board model and RNG | steps: 1 | ~300 lines
2. PR 2: live checks | steps: 2 | ~300 lines
3. PR 3: `countSolutions` | steps: 3 | ~250 lines
4. PR 4: logic solver | steps: 4 | ~550 lines
5. PR 5: generator | steps: 5 | ~250 lines
6. PR 6: hints | steps: 6 | ~750 lines, mostly tests and texts; keep together
7. PR 7: state and reducer | steps: 7 | ~550 lines
8. PR 8: save, settings, storage | steps: 8 | ~350 lines
9. PR 9: effects hook, components, styles | steps: 9, 10 | ~700 lines, mostly renamed copies
10. PR 10: screen, route, integration tests | steps: 11 | ~650 lines
11. PR 11: drag input | steps: 12 | ~300 lines
12. PR 12: home page entry, docs, final check | steps: 13, 14, 15 | ~250 lines

## Unverified Assumptions

- **Prototype results** (1,800 unique puzzles, maximum 429 attempts, maximum 5 ms). The prototype is not in the repo. Check: the step 5 measurement with the real code.
- **Tap reliability on iPhone Safari.** `tapCell` depends on the browser `click`. If Safari sends no click after a small finger movement inside one cell, the press is neither a tap nor a drag. A change of `DRAG_THRESHOLD` does not correct this, because a drag also needs a different cell. Check in step 12: tap with a small slide inside a 6x6 cell.
- **Touch capture and event bubbling to the cells container on iPhone Safari.** jsdom cannot test it. Check: step 12 on the device.
- **User approvals** in "Decisions" and "Icons and colors". I took them as stated.
- **No commands were run.** This review is read-only, so typecheck, lint and tests are not confirmed.

## Hand-off Instructions

1. Apply fixes: [M1], [M2], [M3], then [L1], [L3].
2. Ask the user to decide: the new `segments` text [M2], the PR split [M3], the grass preview [L2], and the docs timing [L4]. `Claude.md` does not permit you to make these decisions alone.
3. Add the "small slide inside one cell" check to step 12.
4. During implementation, keep `implementation-status.md` in the repo root up to date after each step. This is a saved user preference that the plan does not mention.
5. Do not re-run this review after these edits. There is no HIGH issue.
