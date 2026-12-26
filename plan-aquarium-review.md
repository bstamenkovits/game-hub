# Plan Review: Aquarium puzzle game

## Verdict

**APPROVE WITH CHANGES**: The data model and approach are sound and match the Takuzu structure. Five MID issues need plan edits, and [M1] needs a user decision before step 2.

Issues: 0 HIGH, 5 MID, 5 LOW

## Issues

### [M1] Marking X also creates water that the player did not claim

- **Severity:** MID
- **Category:** design
- **Plan location:** Decisions > Gameplay (tap cycle), Design > Data model, steps 2 and 7
- **Problem:** X is only reachable through water, and the first tap fills all lower rows. The second tap leaves that water in place.
  - From an empty aquarium, marking X at row `p > 0` always ends with `waterRowCount = p`. That is often wrong.
  - A player who follows a correct X hint can get a wrong board, red clues, and then a "This water is wrong." hint.
  - Three taps on a cell do not restore the aquarium, and there is no undo.
- **Evidence:**
  - Plan: "Empty: `waterRowCount = p + 1`", then "Water: `waterRowCount = p`, `dryRowCount = h - p`".
  - Example: `h = 4`, marks (0, 0), two taps on `p = 2` give (2, 2). The deduction was only (0, 2).
  - The hint-by-hint test would not catch this if it applies marks directly, as `src/games/takuzu/logic/hint.test.ts:339` does.
- **Fix:** Ask the user to choose. CLAUDE.md forbids deciding this alone.
  - (a) Recommended: a water/X mode toggle. Each tap changes only one bound, so no information is lost. Cost: one extra control and one state field.
  - (b) A tap on water sets `waterRowCount = 0`, `dryRowCount = h - p`. No new control and no false water, but earlier water in that aquarium is lost.
  - (c) Keep the current rule, and document the side effect.
  - For all options, add a `tapMark` test for "mark X on an upper row of an empty aquarium", and update acceptance criterion 3.

### [M2] The generation speed claim is not reproducible, and the specified API is likely slower

- **Severity:** MID
- **Category:** feasibility
- **Plan location:** Generator parameters, steps 5 and 6, Tests (500 ms budget)
- **Problem:** The plan reports up to 1,587 attempts in under 20 ms. That is about 13 µs per attempt for region growth plus logic solving, which is suspiciously low. The specified `findStep(puzzle, marks, technique)` returns one step at a time with hint data. It also has no precomputed geometry, so a direct implementation rebuilds aquariums and line parts on every call. The generator runs on the main thread.
- **Evidence:**
  - The prototype is not in the repo.
  - Takuzu caches its line geometry (`src/games/takuzu/logic/board.ts:52`) and allows only 20 attempts (`src/games/takuzu/logic/generate.ts:32`). This plan allows 5,000.
  - CI runs the tests with coverage (`.github/workflows/ci.yml:27`). That already forced a 20 s timeout in Takuzu (`src/games/takuzu/logic/solver.test.ts:10-11`).
- **Fix:**
  - Step 5: build the aquariums and the per-line parts once per puzzle, and pass them to `findStep`.
  - Step 6: measure the TypeScript generator over at least 60 seeds per size and level. Record the maximum time and attempts, and use the slowest 6x6 Hard seed in the budget test.
  - Move the iPhone timing check to the first PR that has a Start button. If it is too slow, change the parameters before the docs are written.

### [M3] `countSolutions` has no pruning rule

- **Severity:** MID
- **Category:** under-engineering
- **Plan location:** Step 4
- **Problem:** "Backtracking on water levels" does not say when a branch is cut. A 12x12 board has about 18 to 29 aquariums with several levels each. A search that checks clues only at the end will not finish. The generator tests call this function for every size, level, and seed.
- **Evidence:** 144 cells divided by the plan's averages of 8 (Easy) and 5 (Hard) cells. The Takuzu solver prunes at every node (`src/games/takuzu/logic/solver.ts:148-151`).
- **Fix:** Add to step 4: "After each choice, cut the branch when any line has more water than its clue, or when its water plus undecided cells is less than its clue." Keep this check separate from `logicSolver.ts`, so the test stays independent. Add a 12x12 case to the solver tests.

### [M4] Each PR is about four times a reviewable size

- **Severity:** MID
- **Category:** reviewability
- **Plan location:** Implementation steps, PR 1 to PR 3
- **Problem:** The equivalent Takuzu files total about 1,660 lines for PR 1, 1,720 for PR 2, and 1,360 for PR 3 before docs. PR 2 also adds storage and an effects hook whose only tests arrive in PR 3.
- **Evidence:** Takuzu line counts: `hint.ts` 407, `hint.test.ts` 348, `game.test.ts` 421, `TakuzuScreen.test.tsx` 547, `takuzu.css` 325, `logicSolver.ts` 309. Step 10 verify: "covered by the screen tests in PR 3".
- **Fix:** Use the split under Suggested PR Split. Move step 10 into the screen PR.

### [M5] Hint targets and search order are not fully defined

- **Severity:** MID
- **Category:** requirements
- **Plan location:** Decisions > Hints, steps 5 and 7
- **Problem:** Step 7 requires exact results, but two rules are missing.
  - "The aquarium's cells in the wrong row" is ambiguous, because one wrong mark can cover several rows.
  - The order of lines, aquariums, and water/X inside one technique is not given.
- **Evidence:** Plan: "A wrong-mark hint outlines the aquarium's cells in the wrong row." Takuzu defines both rules (`src/games/takuzu/logic/hint.ts:17-21`).
- **Fix:** Add these rules:
  - Wrong mark: take the first wrong aquarium by index. For water, outline the lowest wrong row. For X, outline the highest wrong row. With the current tap rule, one tap there corrects the mark. Check this again after [M1].
  - Technique order: `TECHNIQUE_ORDER`, then lines in `getLineIdxs` order, then aquariums by index, then X before water.

### [L1] The fallback hint cannot occur

- **Severity:** LOW
- **Category:** over-engineering
- **Plan location:** Hints (order and text table), acceptance criterion 7, step 7
- **Problem:** Fallback runs only when a logic solution exists and all marks agree with it. All four techniques still work when intervals get smaller. So if logic solves the empty board, some technique also finds a step from any correct partial board.
- **Evidence:** Plan: "Each technique only makes an interval smaller. A player's marks are thus also a valid solver state."
- **Fix:** Remove the fallback kind and its two texts. If no step is found, return the "No hint available." hint. Keep the hint-by-hint test and fail it on that result. Tell the user, because the plan calls the hint text accepted.

### [L2] "Throw an error, as Takuzu does" is not accurate

- **Severity:** LOW
- **Category:** correctness
- **Plan location:** Decisions > Generator
- **Problem:** The Takuzu throw is unreachable while `MAX_ATTEMPTS >= 1`, because every attempt gives a playable puzzle. Here the throw is reachable in principle. It would run inside the reducer, and the app has no error boundary, so the screen would go blank.
- **Evidence:** `src/games/takuzu/logic/generate.ts:140-151`; no `ErrorBoundary` or `errorElement` in `src/`.
- **Fix:** Correct the sentence. Do not add an error boundary. In the [M2] measurement, record how many attempts each size and level needs to find any solvable puzzle, to confirm that the throw is negligible.

### [L3] "Needs `combinations` or `whatIf`, not both" is ambiguous

- **Severity:** LOW
- **Category:** requirements
- **Plan location:** Techniques and levels
- **Problem:** It can be read as "reject puzzles that need both". That contradicts acceptance criterion 6 and changes the acceptance rate.
- **Evidence:** Criterion 6 only requires "not solvable with the next-lower level's techniques".
- **Fix:** Write: "A Hard puzzle needs at least one of `combinations` and `whatIf`."

### [L4] `npm run check` will fail on the plan file

- **Severity:** LOW
- **Category:** testing
- **Plan location:** "Run `npm run check` at the end of each PR", acceptance criterion 10
- **Problem:** `prettier --check .` includes root Markdown files. The tap, color, and hint text tables in the plan are not in Prettier's aligned format. `implementation-status.md` has the same risk.
- **Evidence:** `package.json:14`; `.prettierignore:1-4` excludes neither file; the first column of the plan's color table is padded one character too wide.
- **Fix:** Add "run `npm run format` before `npm run check`" to the end-of-PR instruction.

### [L5] Logic PRs ship without documentation

- **Severity:** LOW
- **Category:** requirements
- **Plan location:** Step 16
- **Problem:** CLAUDE.md requires documentation with every change. The plan writes all docs in the last PR.
- **Evidence:** CLAUDE.md, Docs: "Always add or update documentation whenever a change is made".
- **Fix:** Create `docs/aquarium.md` in the first PR with rules, data model, and techniques. Extend it in each later PR.

## Edge Cases

| #   | Edge case                                                                           | Likelihood | Impact       | Coverage | Action                                                   |
| --- | ----------------------------------------------------------------------------------- | ---------- | ------------ | -------- | -------------------------------------------------------- |
| E1  | Player marks X above the bottom row of an empty aquarium                            | common     | wrong result | missing  | see [M1]                                                 |
| E2  | 6x6 Hard needs over 1,500 attempts on an iPhone                                     | occasional | degraded     | partial  | see [M2]                                                 |
| E3  | Wrong mark covers several rows                                                      | common     | degraded     | partial  | see [M5]                                                 |
| E4  | U-shaped aquarium: separate arms share one water level                              | common     | wrong result | covered  | none (step 2 tests)                                      |
| E5  | Column crosses one aquarium in several rows, so one level change adds several cells | common     | wrong result | partial  | add this case to the column tests in step 5              |
| E6  | Clue 0 or all-zero clues                                                            | occasional | wrong result | covered  | none (steps 3 and 6)                                     |
| E7  | Save with invalid regions or marks                                                  | rare       | degraded     | partial  | add "marks length differs from aquarium count" to step 9 |
| E8  | No puzzle found after 5,000 attempts                                                | rare       | outage       | partial  | see [L2]                                                 |

## Suggested PR Split

Sizes are estimates from the equivalent Takuzu files, including tests.

1. PR 1: board model, aquariums, checks | steps: 1, 2, 3 | ~600 lines
2. PR 2: solution counter and technique solver | steps: 4, 5 | ~800 lines
3. PR 3: generator | step: 6 | ~250 lines
4. PR 4: hints | step: 7 | ~700 lines
5. PR 5: reducer and save | steps: 8, 9 | ~850 lines, about two thirds tests
6. PR 6: storage, effects, components, styles, screen, screen tests | steps: 10 to 14 | ~1,400 lines. If this is too large, put the picker, dialogs, and icons (step 11) in their own PR.
7. PR 7: registration, icon, final docs, device check | steps: 15, 16, 17 | ~150 lines

The game is not reachable until PR 7, so each merge is safe to deploy.

## Unverified Assumptions

- **Prototype results** (all puzzles found, under 20 ms, 238 median attempts): no prototype in the repo. Check with [M2].
- **User acceptance** of the tap cycle, hint texts, and 29 px cells: only stated in the plan. Ask the user.
- **Rules match puzzle-aquarium.com:** not checked against the site. Compare its rules page, especially the shared water level across separate arms.
- **[L1] reachability:** derived from the technique definitions, not from code. The hint-by-hint test should also start from random correct partial marks.
- **Prettier failure in [L4]:** read from the file, not run. Check with `npm run format:check`.

## Hand-off Instructions

1. Ask the user to decide [M1] (option a, b, or c), and to confirm removal of the fallback hint in [L1].
2. Apply [M1] to the tap table, criterion 3, step 2, and the matching screen tests.
3. Apply [M2], [M3], and [M5] to steps 4 to 7 and the Tests section.
4. Apply [M4]: replace the PR grouping and move step 10.
5. Apply [L1] to [L5], and the E5 and E7 test additions.
6. During implementation, stop after step 6 and report the measured generation times before starting the hints.
7. A second review is not required, unless the [M1] decision changes the `AquariumMark` model.
