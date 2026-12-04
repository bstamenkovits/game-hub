# Plan Review: Sudoku game

## Verdict
**APPROVE WITH CHANGES**: the approach is sound and matches repo conventions. Four fixes are needed: solver performance, save lifecycle, storage write errors, and PR size.
Issues: 0 HIGH, 4 MID, 4 LOW

## Issues

### [M1] One PR is far over a reviewable size
- **Severity:** MID
- **Category:** reviewability
- **Plan location:** Decisions "One PR on branch `game/sudoku`"; steps 1-16
- **Problem:** The work includes 6 logic modules with tests, a reducer covering 11 rules, save validation, storage, an effects hook, 7 components, CSS, an integration test, an icon, registration and docs. That is about 2000 or more changed non-generated lines in one PR.
- **Evidence:** plan lines 67, 72-90.
- **Fix:** Ask the user whether to split, because the plan states one PR as a user decision. Suggested split is below. Each PR passes `npm run check` on its own.

### [M2] Solver algorithm not specified; Hard generation time unbounded
- **Severity:** MID
- **Category:** feasibility
- **Plan location:** Steps 3 and 4; Risks
- **Problem:** Each attempt runs `countSolutions(..., 2)` once per candidate removal, about 81 times, for up to 20 attempts, in the reducer on the main thread. A plain backtracking solver that scans cells in order can take tens of ms per call on sparse grids. That can give multi-second freezes on Hard and generator unit tests that hit the Vitest 5 s default timeout. The plan accepts this risk but sets no mitigation and no measurement.
- **Evidence:** plan lines 33, 77, 78, 99-100. Also `src/main.tsx:14`: `StrictMode` calls the reducer twice in dev, so dev pays the generation cost twice.
- **Fix:** In step 3, require candidate bitmasks per row, column and box, plus "pick the empty cell with the fewest candidates" (MRV). In step 4's verify line, add one time bound, for example: Hard generation for a fixed seed finishes in under 500 ms in Vitest. Keep Web Worker out of scope.

### [M3] Save-clear rule misses "New game" without a confirm
- **Severity:** MID
- **Category:** correctness
- **Plan location:** Step 10; AC 15, 16
- **Problem:** Step 10 clears the save "on picker screen after confirm". If the board has no user input, "New game" goes to the picker without a confirm. The save for the untouched board stays, so a reload shows the old board and not the picker. The rule is also ambiguous to implement.
- **Evidence:** plan line 84 "clear save when solved or on picker screen after confirm"; line 60 confirm "only if user input exists".
- **Fix:** Replace step 10's save rule with one derived rule: `screen === 'game' && !solved` → `writeSave(game)`; otherwise → `clearSave()`. Add an integration test: "New game" with no input, then remount, shows the picker.

### [M4] `writeSave` and `clearSave` errors not handled
- **Severity:** MID
- **Category:** under-engineering
- **Plan location:** Step 9
- **Problem:** Only `loadSave` catches errors. `localStorage.setItem` can throw, for example on quota exceeded or when storage is blocked. An exception in the effects hook unmounts the app, and the repo has no error boundary. Then the user sees a blank screen.
- **Evidence:** plan line 83. No error boundary in `src/main.tsx:13-19` or `src/App.tsx:10-17`.
- **Fix:** In step 9, wrap `writeSave` and `clearSave` in try/catch and ignore the error, the same as `loadSave`. One test: a `setItem` stub that throws does not crash the screen.

### [L1] Message timer does not reset when the same message repeats
- **Severity:** LOW
- **Category:** edge-case
- **Plan location:** Step 7 (`message`), step 10
- **Problem:** Suppose `message` is a string and the effect depends on it. Then two "Not correct" results in a row, or the same fun message twice, do not restart the 5 s timer. The second message hides early.
- **Fix:** Store `message` as `{ text, id }` and increment `id` on each `check`. Make the effect depend on `id`.

### [L2] Dialog implementation not specified
- **Severity:** LOW
- **Category:** design
- **Plan location:** Step 11, `ConfirmDialog`
- **Problem:** The component must be hook-free, so it cannot call `showModal()` through a ref. The plan does not say how to render it.
- **Fix:** Specify a conditionally rendered `<div role="dialog" aria-modal="true" aria-labelledby=...>` with two buttons. The integration test queries `getByRole('dialog')`.

### [L3] "Same placed value" highlight: givens included or not
- **Severity:** LOW
- **Category:** requirements
- **Plan location:** AC 4; Decisions line 58
- **Problem:** The plan does not say whether given cells count as "placed values" for the same-value highlight.
- **Fix:** Ask the user. Then state the answer in AC 4.

### [L4] Solve-flow integration test is slow and fragile
- **Severity:** LOW
- **Category:** testing
- **Plan location:** Step 12, "solve flow (fill from solution)"
- **Problem:** Filling 41 or more cells with `userEvent` takes more than 80 clicks per test, with fake timers active.
- **Fix:** Put a valid save in `localStorage` that has one cell empty, then mount, fill the last cell and check. The test also covers resume-from-save.

## Edge Cases
| # | Edge case | Likelihood | Impact | Coverage | Action |
|---|-----------|------------|--------|----------|--------|
| E1 | Hard generation is slow on iPhone, or dev time doubles under StrictMode | occasional | degraded | partial | see [M2] |
| E2 | "New game" with no input, then reload | common | wrong result | missing | see [M3] |
| E3 | `setItem` throws | rare | outage | missing | see [M4] |
| E4 | Same message twice in a row | occasional | cosmetic | missing | see [L1] |
| E5 | Digit or erase with no cell selected | common | wrong result | partial | add to step 7 tests: no-op |
| E6 | Save with givens that disagree with the solution, or values on given cells | rare | wrong result | partial | step 8 "full shape validation": also check givens ⊆ solution and that values on given cells equal the givens |
| E7 | Board screen taller than a 375x667 viewport; `.game-surface` blocks scroll (`src/index.css:30-35`) | occasional | degraded | partial | step 11 verify: also check 375x667 height with no clipping |

## Suggested PR Split
1. PR 1: pure core: rng, board, solver, generate, checks | steps 1-5 | ~700 lines incl. tests
2. PR 2: reducer, messages, save format | steps 6-8 | ~700 lines incl. tests
3. PR 3: storage, effects hook, components, CSS, integration test, icon, registry, route, docs | steps 9-15 | ~900 lines

The user must confirm the split, because the plan records "One PR" as a decision.

## Unverified Assumptions
- The plan adds a lot of scope that the original request did not ask for: levels, persistence, conflict highlight, check marks, 14 fun messages, confirm dialog, unique-solution puzzles. The request said "simple sudoku". The plan has "Open questions: None", which suggests the user decided these items, but no record of that exists in the repo. Check with the user that each item in Decisions was approved. The project CLAUDE.md requires a human decision for each choice.
- jsdom 31 behavior for `crypto.getRandomValues` and `localStorage`: assumed present. Not checked in `node_modules`.
- The Hard target of 26 givens is reachable within 20 greedy-removal attempts for most seeds. Not measured.
- All other repo claims were verified: `src/App.tsx`, `src/App.test.tsx`, `src/games/registry.ts`, `src/games/types.ts` (iconUrl pattern), `.game-surface` (`src/index.css:30`), the ESLint logic rule glob `src/games/*/logic/**/*.ts` (`eslint.config.js:50`), `noUncheckedIndexedAccess` (`tsconfig.app.json:17`), "Add a game" (`docs/development.md:60-70`). `public/icons/` does not exist yet, so step 13 must create it.

## Hand-off Instructions
1. Ask the user: (a) split into 3 PRs or keep one ([M1]); (b) whether givens count for the same-value highlight ([L3]); (c) confirm the extra scope listed in Unverified Assumptions.
2. Apply fixes: [M2], [M3], [M4], then [L1], [L2], [L4] and edge-case actions E5, E6, E7.
3. Re-run review: not required (no HIGH).
