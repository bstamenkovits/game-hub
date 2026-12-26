# Implementation status: Star Battle

Plan: [plan-star-battle-game.md](plan-star-battle-game.md)

Status values: Pending, In review (implemented, waits for approval), Complete (approved).

| Step | Title                            | Status    | Notes                                                                                                                                                                                                                      |
| ---- | -------------------------------- | --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | Board model and checks           | In review | `rng.ts` is a copy of the Takuzu file.                                                                                                                                                                                     |
| 2    | Solvers                          | In review | Added `workBoard.ts` (bit masks for the solvers) and `levels.ts` (level and puzzle types). `puzzleFixtures.ts` comes with this step because the solver tests use it. Only tests use the exact solver.                      |
| 3    | Generator and performance gate   | In review | Gate passed: the highest p95 is 4.2 s (12×12, 2 stars, Easy). The generator uses only the logic score, not the exact solver (allowed by the plan). The gate ran as a bundled Node.js script, not as a Vitest file.         |
| 4    | Hints                            | In review | Hint texts say "the highlighted region" in place of a region number, because the board shows no region numbers.                                                                                                            |
| 5    | Drag geometry                    | In review |                                                                                                                                                                                                                            |
| 6    | Reducer and save                 | In review |                                                                                                                                                                                                                            |
| 7    | Worker                           | In review | Added `startGeneration.test.ts` with a stub worker. The build output and the precache list contain the worker file.                                                                                                        |
| 8    | Region colors, board, components | In review |                                                                                                                                                                                                                            |
| 9    | Screen, effects, and drag input  | In review | The game header shows the size, star count, and level, without "Star Battle", so that it fits on a 320 px screen. Checked in headless Chrome with touch events. The iPhone test and the color review by the user are open. |
| 10   | Registration and docs            | In review | Offline generation works in headless Chrome with the built app. The iPhone PWA test after the deploy is open.                                                                                                              |

# Implementation status: Tents and Trees

Plan: [plan-tents-and-trees.md](plan-tents-and-trees.md)

| Step | Description                      | Status    | Notes                                                                                                                                            |
| ---- | -------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1    | Board model and RNG              | In review | Also adds the plan and review files.                                                                                                             |
| 2    | Live checks                      | In review |                                                                                                                                                  |
| 3    | `countSolutions`                 | In review |                                                                                                                                                  |
| 4    | Logic solver                     | In review | Extra exports: `findSimplestStep` (used by the solver and the hints) and `CellMark`.                                                             |
| 5    | Generator                        | In review | Measured 150 seeds for each size and level: all 1,800 puzzles have one solution. Slowest: 42 ms (12x12 Hard). Slowest 6x6 Hard seed: 77 (15 ms). |
| 6    | Hints                            | In review |                                                                                                                                                  |
| 7    | Game state and reducer           | In review |                                                                                                                                                  |
| 8    | Save, settings, storage          | In review |                                                                                                                                                  |
| 9    | Effects hook and components      | In review |                                                                                                                                                  |
| 10   | Styles                           | In review | Visual check done in step 11.                                                                                                                    |
| 11   | Screen, integration tests, route | In review | Rendered 12x12 with the real CSS at 320 px and 375 px in both themes: correct.                                                                   |
| 12   | Drag input                       | In review | The iPhone check needs the user.                                                                                                                 |
| 13   | Home page icon and entry         | In review |                                                                                                                                                  |
| 14   | Docs                             | In review |                                                                                                                                                  |
| 15   | Final checks                     | In review | `npm run check` and `npm run build` pass. The 12x12 game on an iPhone needs the user.                                                            |

# Implementation status: Aquarium

Plan: `plan-aquarium.md`. Status values: Pending, In review (implemented, waiting for approval), Complete (approved).

| Step | Title                               | Status    | Notes                                                                                       |
| ---- | ----------------------------------- | --------- | ------------------------------------------------------------------------------------------- |
| 1    | RNG and board model                 | In review |                                                                                             |
| 2    | Aquariums, marks and tap rule       | In review |                                                                                             |
| 3    | Clue status and solved check        | In review |                                                                                             |
| 4    | Solution counter                    | In review |                                                                                             |
| 5    | Logic solver                        | In review | No column test for `combinations`: in a column, `lineLimit` always finds these steps first. |
| 6    | Generator                           | In review | 60 seeds per size and level: no fallback, at most 35 ms and 1169 attempts (both 6x6 Hard).  |
| 7    | Hints                               | In review |                                                                                             |
| 8    | Reducer                             | In review |                                                                                             |
| 9    | Save format                         | In review | `getNeighborIdxs` moved from `generate.ts` to `board.ts` for the connection check.          |
| 10   | Storage and effects hook            | In review |                                                                                             |
| 11   | Picker, dialogs, icons, mode switch | In review |                                                                                             |
| 12   | Board, cell and clue components     | In review |                                                                                             |
| 13   | Screen and styles                   | In review |                                                                                             |
| 14   | Screen integration tests            | In review |                                                                                             |
| 15   | Registry, route and icon            | In review |                                                                                             |
| 16   | Reference docs                      | In review |                                                                                             |
| 17   | Viewport check                      | In review | Checked in headless Chromium at 390x844, both themes. Open: check on a real iPhone.         |

## Change requests

| Change                                                           | Status    | Notes                                                                                                                               |
| ---------------------------------------------------------------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Single-cell taps (cross, water, empty), no wave, small red cross | In review | Not committed. Replaces the tap mode, the wave and the X style in the plan. Save version 2. New: conflict marks and settling hints. |
| Drag to fill several cells                                       | In review | Not committed. The first cell sets the mark. Only cells with the same mark change.                                                  |
