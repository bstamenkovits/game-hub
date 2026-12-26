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
| 6    | Hints                            | Pending   |                                                                                                                                                  |
| 7    | Game state and reducer           | Pending   |                                                                                                                                                  |
| 8    | Save, settings, storage          | Pending   |                                                                                                                                                  |
| 9    | Effects hook and components      | Pending   |                                                                                                                                                  |
| 10   | Styles                           | Pending   |                                                                                                                                                  |
| 11   | Screen, integration tests, route | Pending   |                                                                                                                                                  |
| 12   | Drag input                       | Pending   |                                                                                                                                                  |
| 13   | Home page icon and entry         | Pending   |                                                                                                                                                  |
| 14   | Docs                             | Pending   |                                                                                                                                                  |
| 15   | Final checks                     | Pending   |                                                                                                                                                  |
