# Plan: Sudoku game

## Goal

Add a Sudoku game at `/games/sudoku`. Pure logic generates unique-solution puzzles at three levels and checks cells and the full board. The screen supports Edit and Draft input modes on a touch device, and saves progress to `localStorage`.

## Acceptance criteria

1. The home page lists "Sudoku" with the icon `public/icons/sudoku.svg`. The link goes to `/games/sudoku`.
2. With no save, `/games/sudoku` shows a level picker: Easy, Medium, Hard, and a "Back to games" link.
3. Tapping a level shows a 9x9 board with exactly 40 / 32 / 26 givens (or the closest count above the target after 20 failed attempts). The puzzle has exactly one solution.
4. Tapping a cell selects it. Highlighted: the selected cell, its row, column and box, and all cells with the same placed value (givens and user values).
5. Edit mode: tapping a number sets the value of the selected non-given cell. Tapping the same number again clears the value.
6. Draft mode: tapping a number toggles that candidate in the selected empty non-given cell. On a cell with a value, the tap does nothing.
7. Drafts show as a 3x3 mini grid (1 top-left, 9 bottom-right). A value hides the drafts. Clearing the value shows them again.
8. Erase: first tap clears the value; if no value, clears the drafts.
9. Given cells cannot change.
10. A placed value that repeats in its row, column or box gets a conflict highlight, as do all conflicting cells (givens included). The highlight updates live. No message.
11. "Check" on a partly filled board marks each cell whose value differs from the solution. If none, it shows one of 14 fun messages, picked with the seeded RNG.
12. A check mark on a cell clears when that cell's value changes or is erased.
13. "Check" on a full board: correct shows "Solved" and locks the board; incorrect marks wrong cells and shows "Not correct".
14. "Not correct" and fun messages hide after 5 s. "Solved" stays.
15. "New game" returns to the level picker. If the user entered any value or draft and the board is not solved, an in-app dialog asks to discard first.
16. Game state saves to `localStorage` on every change. Opening `/games/sudoku` with a valid save shows the saved board directly. A solved game deletes the save. An invalid or other-version save is discarded.
17. "Back to games" link on the picker and the board screen.
18. Layout fits an iPhone-size viewport, touch only.
19. `npm run check` passes with zero lint warnings.

## Decisions

- Puzzles have exactly one solution.
- Levels: Easy 40, Medium 32, Hard 26 givens.
- Generator: up to 20 attempts to reach the exact count; then use the attempt with the fewest givens above the target.
- PRNG `mulberry32` in `src/games/sudoku/logic/rng.ts`. The RNG state is a number held in game state.
- New-game seed comes from `crypto.getRandomValues` in the screen's level-pick handler, not in logic. The screen takes an optional `createSeed` prop so tests pass a fixed seed.
- Generation runs synchronously in the reducer.
- "Check" behavior, check-mark lifetime, full-board check and locking as in acceptance criteria 11 to 14.
- Fun message list (14 items, verbatim):
  1. "So far, so flawless."
  2. "Not a single goof. Suspicious."
  3. "Your pencil is on fire. Metaphorically."
  4. "Zero mistakes. The numbers fear you."
  5. "Clean so far. Keep going!"
  6. "No slip-ups. Big brain energy."
  7. "All good. Somewhere a math teacher smiles."
  8. "Flawless. Are you a robot?"
  9. "Nothing wrong here. Carry on, genius."
  10. "The grid approves."
  11. "No errors. Have a cookie. (Cookie not included.)"
  12. "Mistakes found: 0. Smugness allowed: 100%."
  13. "Still perfect. Don't jinx it."
  14. "Sudoku sensei in the making."
- Messages hide after 5 s via a timer in the effects hook. "Solved" stays.
- Conflict highlight: live, includes givens, value still placed, no message, style distinct from check marks.
- Input layout: board, number pad 1-9, then a row with Edit/Draft toggle, Erase, Check. Plus "New game" and "Back to games".
- Same number in Edit mode toggles the value off.
- Draft taps on a cell with a value are ignored.
- Drafts stay hidden under a value.
- Erase: value first, then drafts.
- No auto-removal of peer drafts.
- Highlight same placed values only (givens and user values, not drafts).
- Default on new game: Edit mode, no cell selected.
- Level picker screen first. "New game" confirm via in-app dialog, only if user input exists and the board is not solved.
- Persistence in `localStorage`, versioned. Saved: level, givens, solution, values, drafts, mode, check marks, RNG state. Not saved: selection, dialog, message. Save on every change. Delete on Solved.
- Save is loaded in the `useReducer` lazy initializer via `loadSave()` from `src/games/sudoku/storage.ts`. Writes and deletes stay in the effects hook.
- Styles in new `src/games/sudoku/sudoku.css`, classes prefixed `sudoku-`.
- Id `sudoku`, title "Sudoku".
- Simple SVG icon (3x3 grid with a few digits) created as part of this work.
- Docs: new `docs/sudoku.md`; update `docs/development.md` "Add a game" with the per-game CSS step.
- One PR on branch `game/sudoku` (confirmed again after review suggested a 3-PR split).

## Out of scope

Timer, undo/redo, mistake counter, hints, keyboard input, statistics, auto-removal of peer drafts, Web Worker generation.

## Implementation steps

All files are new unless marked "existing".

1. PRNG. `mulberry32` as a pure step: `getNextRandom(state: number): { value: number; state: number }` with `value` in [0, 1). Helpers `getRandomInt` and `shuffle` that return the new RNG state. | files: `src/games/sudoku/logic/rng.ts`, `src/games/sudoku/logic/rng.test.ts` | verify: same seed gives same sequence; values in [0, 1); `shuffle` returns a permutation and does not mutate input.
2. Board model. Types: `Digit = 1..9`, `Cell = 0 | Digit`, `Grid = readonly Cell[]` of length 81 (row-major). Helpers: `getRowIdx(cellIdx)`, `getColIdx(cellIdx)`, `getBoxIdx(cellIdx)`, `getPeerIdxs(cellIdx)`. | files: `src/games/sudoku/logic/board.ts`, `board.test.ts` | verify: each cell has 20 peers; box numbering 0-8 row-major.
3. Solver. `countSolutions(grid, limit)` backtracking, stops at `limit`. Use candidate bitmasks per row, column and box, and pick the empty cell with the fewest candidates (MRV) at each step. | files: `logic/solver.ts`, `solver.test.ts` | verify: known unique puzzle returns 1; a grid with 2 solutions returns 2; invalid grid returns 0.
4. Generator. `generatePuzzle(level, rngState): { givens, solution, rngState }`. Fill a full solution by randomized backtracking. Remove cells in shuffled order, keep removal only if `countSolutions(..., 2) === 1`. Stop at the target count. Retry up to 20 times; else return the attempt with the fewest givens. `LEVEL_GIVENS = { easy: 40, medium: 32, hard: 26 }`. | files: `logic/generate.ts`, `generate.test.ts` | verify: for fixed seeds, every level: solution is a valid full grid, givens match the solution, givens count is the target (or the fallback), puzzle has exactly 1 solution; same seed gives same puzzle; Hard generation for a fixed seed finishes in under 500 ms in Vitest.
5. Checks. Checks take a merged `board` (givens plus user values) built by `mergeBoard(givens, values)`. `isCellCorrect(solution, cellIdx, value)`, `isBoardFull(board)`, `isBoardCorrect(board, solution)`, `findConflicts(board): ReadonlySet<number>`, `findWrongCells(board, solution): ReadonlySet<number>`. | files: `logic/checks.ts`, `checks.test.ts` | verify: empty cells never wrong; row, column, box conflicts each detected, both cells reported; no conflicts on a valid grid.
6. Messages. `FUN_MESSAGES` (14 strings, verbatim from Decisions), `SOLVED_MESSAGE = "Solved"`, `NOT_CORRECT_MESSAGE = "Not correct"`. | files: `logic/messages.ts` | verify: covered by step 7 tests.
7. Game state and reducer. State is `{ screen: 'picker' } | { screen: 'game'; game: GameState }`. `GameState`: level, givens, solution, values, drafts (per cell a set of digits as `readonly Digit[]`), mode, selected, checkMarks, solved, message, confirmOpen, rng. Actions: `pickLevel{level, seed}`, `select{index}`, `digit{digit}`, `erase`, `toggleMode`, `check`, `hideMessage`, `requestNewGame`, `confirmNewGame`, `cancelNewGame`. All rules from acceptance criteria 4 to 15. No mutation. `message` is `{ text, id } | null`; `id` increments on every `check` so a repeated message restarts the timer. | files: `logic/game.ts`, `game.test.ts` | verify: one test per rule in criteria 5 to 15; reducer returns a new object and does not mutate input; solved board ignores `digit` and `erase`; `digit` and `erase` with no selected cell are no-ops; `message.id` changes on each `check`.
8. Save format. `createSave(game)` and `parseSave(unknown): GameState | null` with a `version` field and full shape validation. Validation also checks: solution is a valid full grid, every given equals the solution at that index, no user value on a given cell. | files: `logic/save.ts`, `save.test.ts` | verify: round trip; wrong version, missing fields, wrong lengths, non-JSON, givens that disagree with the solution, values on given cells all return `null`.
9. Storage I/O. `loadSave()`, `writeSave(game)`, `clearSave()` with key `game-hub:sudoku:save`. `loadSave` catches parse and access errors and returns `null`. `writeSave` and `clearSave` catch and ignore errors (quota, blocked storage). | files: `src/games/sudoku/storage.ts` | verify: covered by step 12 tests.
10. Effects hook `useSudokuEffects(state, dispatch)`: on every state change, if `screen === 'game' && !solved` call `writeSave(game)`, else call `clearSave()`. 5 s timer that dispatches `hideMessage` for non-"Solved" messages; effect depends on `message.id`; timer cleared on unmount. | files: `src/games/sudoku/useSudokuEffects.ts` | verify: covered by step 12 tests.
11. Components (hook-free, props only): `LevelPicker`, `SudokuBoard`, `SudokuCell`, `NumberPad`, `SudokuControls`, `ConfirmDialog`. `SudokuScreen` holds `useReducer(reducer, undefined, initFromSave)`, calls `useSudokuEffects`, takes optional `createSeed` prop (default reads `crypto.getRandomValues`). Root element has `game-surface`. Pointer/click handlers only. Cells are buttons with accessible names (e.g. "Row 1, column 1, 5, given"). `ConfirmDialog` is a conditionally rendered `<div role="dialog" aria-modal="true" aria-labelledby=...>` with "Discard" and "Cancel" buttons (no `showModal()`, no ref). | files: `src/games/sudoku/SudokuScreen.tsx`, `src/games/sudoku/components/*.tsx`, `src/games/sudoku/sudoku.css` | verify: in dev server at 375x667, the full board screen (board, pad, controls, links) fits with no clipping and no scroll.
12. Integration test. `MemoryRouter` + `SudokuScreen` with fixed `createSeed`, `userEvent`, `vi.useFakeTimers` for the 5 s rule. Cover: pick level, select cell, edit value, toggle off, draft toggle, hidden drafts, erase order, conflict highlight, check marks and clearing, fun message, "Not correct", message hides after 5 s, same message twice restarts the 5 s timer, "New game" confirm (`getByRole('dialog')`) and cancel, "New game" with no input then remount shows picker, save written, resume from save, invalid save discarded, `setItem` stub that throws does not crash the screen. Solve flow: put a valid save with one empty cell in `localStorage`, mount, fill the last cell, check, expect "Solved", locked board, save cleared. | files: `src/games/sudoku/SudokuScreen.test.tsx` | verify: `npm test` passes.
13. Icon. | files: `public/icons/sudoku.svg` | verify: shows on the home page in dev server.
14. Register game and route. Add entry ``{ id: 'sudoku', title: 'Sudoku', iconUrl: `${import.meta.env.BASE_URL}icons/sudoku.svg` }``. Add `<Route path="/games/sudoku" element={<SudokuScreen />} />`. | files: `src/games/registry.ts` (existing), `src/App.tsx` (existing), `src/App.test.tsx` (existing) | verify: App test renders `/games/sudoku` and shows the level picker.
15. Docs. | files: `docs/sudoku.md`, `docs/development.md` (existing) | verify: content matches implementation.
16. Full check. | verify: `npm run check` passes; manual test on an iPhone-size viewport.

## Tests

- Unit tests next to each logic file in `src/games/sudoku/logic/`, plain Vitest, no React, fixed seeds. Import `describe`, `it`, `expect` from `vitest` (globals off).
- Integration test `src/games/sudoku/SudokuScreen.test.tsx`, following `src/App.test.tsx`: `MemoryRouter`, `userEvent.setup()`, role queries. For fake timers use `userEvent.setup({ advanceTimers: vi.advanceTimersByTime })`.
- `localStorage` from jsdom; clear it in `beforeEach`.
- Route test added to `src/App.test.tsx`.

## Risks

- Hard (26 givens) with up to 20 attempts runs on the main thread. Time on an iPhone is not measured. If the UI freezes visibly, move generation to a Web Worker (out of scope now).
- `StrictMode` (`src/main.tsx:14`) calls the reducer twice in dev, so dev pays the generation cost twice. Production is not affected.
- Unit tests for the generator may be slow on Hard. Keep seeds few.
- Hard target of 26 givens within 20 attempts is not measured; the fallback (fewest givens above target) applies otherwise.
- `tsconfig` has `noUncheckedIndexedAccess`; grid indexing returns `Cell | undefined` and needs guards.
- ESLint purity rule covers only `logic/**/*.ts`; keep logic files `.ts`.

## Open questions

None.
