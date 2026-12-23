# Plan: Takuzu game

## Goal
Add Takuzu (binary puzzle) as the second game in the game hub, at `/games/takuzu`, built like Sudoku: pure logic, one state hook, one effects hook, pure child components.

## Acceptance criteria
1. The home page lists "Takuzu" with icon `public/icons/takuzu.svg`. Tapping it opens `/games/takuzu`.
2. The picker offers sizes 6, 8, 10, 12, 14 and levels Easy, Medium, Hard, plus Start and "Back to games". Default selection: last pick, or 6x6 Easy the first time.
3. Every generated puzzle has exactly one solution and is solvable with the techniques of its level only.
4. Medium puzzles need at least one Medium technique, Hard at least one Hard technique. After 20 failed attempts the generator returns the last attempt.
5. Generation for every size and level takes under 500 ms in the test environment: all 30 cases (15 pairs x seeds 1, 2024) measured once in step 6; the test asserts timing for 14x14 Hard only.
6. Tapping an empty or player cell cycles empty → blue → green → empty. Tapping a given does nothing.
7. Givens are full-size tiles. Player tiles are slightly smaller.
8. Check marks (orange frame) every cell in: three or more same-color neighbors in a line; the over-represented color in a line with more than half of one color; both lines of two equal full rows or two equal full columns. Wrong cells that break no rule are not marked.
9. A mark clears when its cell changes. Other marks stay until the next Check.
10. Check with no rule breaks on a partly filled board shows a random fun message (seeded RNG), hidden after 5 s. Check with rule breaks shows marks only.
11. When the board is full with no rule breaks, the game is solved: "Solved" shows in the status line and stays, the board and Check button lock, the save is cleared. A full board with rule breaks shows nothing automatically.
12. "New game" opens "Discard this game?" (Cancel / Discard) if the player has input, otherwise goes to the picker.
13. The game in progress resumes after reload. A broken or old save is ignored and the picker shows.
14. Colors: dark theme blue `#8EC5FF`, green `#8EE0B0`; light theme blue `#7DB8F5`, green `#7FD3A1`.
15. Sudoku code and tests are unchanged.
16. `npm run check` passes with zero lint warnings. Works on an iPhone-size viewport.

## Decisions
- Sizes 6x6, 8x8, 10x10, 12x12, 14x14, chosen by the player.
- Levels Easy, Medium, Hard. Techniques:
  - Easy: Pair (`00_` / `_00` → `1`), Sandwich (`0_0` → `1`), Count (line has half of one symbol → rest is the other).
  - Medium: Easy + Advanced count (a line needs exactly one more X; for each empty cell p, if X at p forces Y into every other empty cell of the line and that makes three Y in a row, p gets Y).
  - Hard: Medium + Unique lines (a line with two empty cells must not equal a completed line).
- Givens per size/level are not fixed: the generator removes cells while the puzzle stays solvable with the level's techniques.
- A level must need its own technique (Medium, Hard). `MAX_ATTEMPTS = 20`, then use the last attempt.
- Generation budget 500 ms for every size/level, on the main thread, no loading indicator. Measured once for all cases; the automated test asserts timing for 14x14 Hard only. If 14x14 misses the budget, stop and ask the user.
- Symbols: rounded squares, pastel blue and pastel green (hex values above). No color-blind cue.
- Givens full size, player tiles slightly smaller.
- Input: tap cycles empty → blue → green → empty.
- Check: rule breaks only, orange frame, mark clears on cell change. Messages: rule breaks → marks only; no breaks and not full → random fun message from a new Takuzu list; texts written during implementation and approved by the user.
- Win: automatic on full board with no rule breaks. Same after-win behavior as Sudoku: "Solved" stays, board locks, save cleared, no win screen.
- No undo, hint, timer or erase.
- Picker: Size and Level button groups, Start, "Back to games".
- Header: "Back to games" link, title "Takuzu · 8x8 · Medium", "New game" button. Then status line (`role="status"`), centered square board (max 480px), round Check button below.
- Storage: `game-hub:takuzu:save` (size, level, givens, values, checkMarks, rng; not solution, message or dialog), cleared on win. `game-hub:takuzu:settings` (last size and level), written on Start, kept after a win.
- Copy needed Sudoku code (RNG, ConfirmDialog, icons, CSS patterns, storage pattern) into `src/games/takuzu/`. Do not change Sudoku.
- Icon: `public/icons/takuzu.svg`, 512x512 viewBox, `rx=96` rect, fill `#1c1c1f`, 4x4 valid Takuzu pattern of dark-theme blue and green rounded squares.
- Docs: new `docs/takuzu.md` (structure of `docs/sudoku.md`), leave the generic routing table in `docs/architecture.md` unchanged, update docs that list games, create `implementation-status.md` in the repo root.

## Out of scope
- Shared code module or any change to `src/games/sudoku/`.
- Undo, hints, timer, erase, notes.
- Color-blind support.
- Web Worker or loading indicator for generation (unless the budget fails; then ask).
- Marking cells that differ from the solution.

## Implementation steps
Each step ends with `npm run check` passing and a user review. Track status in `implementation-status.md`.

1. Create `implementation-status.md` (new) with one row per step below (Pending / In review / Complete + Notes). | files: `implementation-status.md` (new) | verify: file lists steps 2-14.
2. Copy seeded RNG. | files: `src/games/takuzu/logic/rng.ts` (new, copy of `src/games/sudoku/logic/rng.ts`), `src/games/takuzu/logic/rng.test.ts` (new, copy of Sudoku test) | verify: tests pass.
3. Board model: `Size = 6|8|10|12|14`, `Tile = 'blue'|'green'`, `Cell = Tile | null` (or equivalent), grid as row-major readonly array; helpers `getRowIdx`, `getColIdx`, `getLineIdxs`. | files: `src/games/takuzu/logic/board.ts` (new) + test | verify: unit tests for index math on all sizes.
4. Rule checks: `findRuleBreakIdxs(board, size)` for the 3 rules; `isBoardFull`; `isBoardSolved` (full and no breaks). | files: `src/games/takuzu/logic/checks.ts` (new) + test | verify: unit tests per rule, including overlap, partial lines, 6x6 and 14x14.
5. Solvers: `countSolutions(grid, size, limit)` (backtracking, for tests and uniqueness checks) enforces all three rules: no three in a row, at most size/2 of each symbol per line, no two equal complete rows or complete columns. Technique solver with `Technique` union, fixed `TECHNIQUE_ORDER` (simplest first) and boolean `isSolvableByLogic(grid, size, techniques)`, like `src/games/sudoku/logic/logicSolver.ts`. | files: `src/games/takuzu/logic/solver.ts`, `src/games/takuzu/logic/logicSolver.ts` (new) + tests | verify: unit tests per technique on hand-made lines, including one line per technique that the lower techniques cannot solve; a `countSolutions` test where only rule 3 makes the solution unique; soundness check against `countSolutions`.
6. Generator: `Level`, `LEVEL_TECHNIQUES`, `MAX_ATTEMPTS = 20`, `generatePuzzle(size, level, rngState)` → `{ givens, solution, rngState }`. Fill a full grid that meets all three rules (randomized backtracking), remove cells in shuffled order while `isSolvableByLogic` with the level's techniques is true. Accept a Medium puzzle only if `!isSolvableByLogic(givens, size, LEVEL_TECHNIQUES.easy)`, a Hard puzzle only if `!isSolvableByLogic(givens, size, LEVEL_TECHNIQUES.medium)`, else retry; after 20 return the last attempt. | files: `src/games/takuzu/logic/generate.ts` (new) + test | verify: for seeds `[1, 2024]` and all 15 size/level pairs: valid solution, `countSolutions(givens, 2) === 1`, logic-solvable with the level's techniques, deterministic per seed, new rng state; for non-fallback Medium/Hard results the next-lower technique set does not solve them. Measure all 30 generation times once; the test asserts under 500 ms for 14x14 Hard only. If the budget fails, stop and ask.
7. Messages: `FUN_MESSAGES` (Takuzu wording), `SOLVED_MESSAGE = 'Solved'`. | files: `src/games/takuzu/logic/messages.ts` (new) | verify: user approves the texts.
8. Game reducer: state (`screen: 'picker'` with picked size/level, or `screen: 'game'`), actions (`pickSize`, `pickLevel`, `start{seed}`, `tapCell{cellIdx}`, `check`, `hideMessage`, `requestNewGame`, `confirmNewGame`, `cancelNewGame`), `createGame(size, level, seed)`, `reduceTakuzu`. `GameState` has no `solution`; only the generator output keeps it, for tests. Auto-win after `tapCell` sets `message` to `SOLVED_MESSAGE` with a new id (replaces any fun message). Return the same object when nothing changes. | files: `src/games/takuzu/logic/game.ts` (new) + test | verify: unit tests with `freezeDeep`, `parseGrid`-style helper, `applyActions`, per acceptance criteria 6, 8-12.
9. Save format: `SAVE_VERSION = 1`, `createSave`, `parseSave(unknown)` with full validation; settings `createSettings`, `parseSettings`. | files: `src/games/takuzu/logic/save.ts` (new) + test | verify: round trip, invalid input returns null.
10. Storage I/O: `loadSave`, `writeSave`, `clearSave`, `loadSettings`, `writeSettings`, all in try/catch. | files: `src/games/takuzu/storage.ts` (new) | verify: covered by the screen integration test.
11. Components (pure, no hooks): `TakuzuPicker`, `TakuzuBoard`, `TakuzuCell` (button, aria-label "Row r, column c, <blue|green|empty>[, given][, rule break]"), `CheckButton`, `ConfirmDialog` (copy), `icons.tsx` (copy of needed icons). | files: `src/games/takuzu/components/*` (new) | verify: typecheck and lint pass.
12. Screen, effects hook, CSS and integration test: `TakuzuScreen` with `useReducer(reduceTakuzu, undefined, initFromSave)` and `createSeed` prop; `initFromSave` returns the saved game, else `{ screen: 'picker', size, level }` from `loadSettings()` (6, Easy if none). `useTakuzuEffects` (write/clear save, write settings when a game starts, 5 s message timer, skipped for "Solved"); `takuzu.css` with `takuzu-` prefix, `--takuzu-*` vars, light override, board via container query max 480px. Root uses `game-surface`. Integration test with fixed seed, `MemoryRouter`, role-based queries, `localStorage` seeding, fake timers, `setItem` failure spy, following `src/games/sudoku/SudokuScreen.test.tsx`. | files: `src/games/takuzu/TakuzuScreen.tsx`, `src/games/takuzu/useTakuzuEffects.ts`, `src/games/takuzu/takuzu.css`, `src/games/takuzu/TakuzuScreen.test.tsx` (new) | verify: integration test covers picker defaults, start, tap cycle, given lock, check marks and messages, auto-win and lock, "Solved" still shows after 5 s when the win happens within 5 s of a fun message, new-game dialog, resume, broken save.
13. Register and route: icon, registry entry `{ id: 'takuzu', title: 'Takuzu', iconUrl: \`${import.meta.env.BASE_URL}icons/takuzu.svg\` }`, route `/games/takuzu`, App test for the route. | files: `public/icons/takuzu.svg` (new), `src/games/registry.ts`, `src/App.tsx`, `src/App.test.tsx` | verify: App test passes; `npm run build` succeeds and the icon is in `dist/`; manual check of the full game on an iPhone-size viewport in `npm run dev`.
14. Docs: `docs/takuzu.md` (new) in `docs/sudoku.md` structure; check `README.md`, `docs/development.md`, `docs/architecture.md`, `docs/todo.md` for game lists and update where needed. | files: `docs/takuzu.md` (new), others as found | verify: user review.

## Tests
- Unit tests next to each logic file in `src/games/takuzu/logic/*.test.ts`, plain Vitest, no React. Follow `src/games/sudoku/logic/game.test.ts` (`freezeDeep`, grid parse helper, `applyActions`) and `generate.test.ts` (fixed seeds, uniqueness, determinism, perf budget).
- Integration test `src/games/takuzu/TakuzuScreen.test.tsx` (step 12) following `SudokuScreen.test.tsx`, fixed seed via `createSeed`.
- Route test added to `src/App.test.tsx`.

## Risks
- 14x14 Hard with "must need Hard technique" and 20 attempts may exceed 500 ms. Mitigation: measured in step 6; user decides if it fails.
- Unique lines may rarely be needed on 6x6, so 6x6 Hard often falls back to the last attempt (allowed by decision).
- 12x12 and 14x14 cells are about 30px and 26px on an iPhone, below 44px touch targets (accepted with size choice).

## Open questions
None.
