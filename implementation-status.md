# Implementation status: Star Battle

Plan: [plan-star-battle-game.md](plan-star-battle-game.md)

Status values: Pending, In review (implemented, waits for approval), Complete (approved).

| Step | Title                            | Status    | Notes                                                                                                                                                                                                 |
| ---- | -------------------------------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | Board model and checks           | In review | `rng.ts` is a copy of the Takuzu file.                                                                                                                                                                |
| 2    | Solvers                          | In review | Added `workBoard.ts` (bit masks for the solvers) and `levels.ts` (level and puzzle types). `puzzleFixtures.ts` comes with this step because the solver tests use it. Only tests use the exact solver. |
| 3    | Generator and performance gate   | Pending   |                                                                                                                                                                                                       |
| 4    | Hints                            | Pending   |                                                                                                                                                                                                       |
| 5    | Drag geometry                    | Pending   |                                                                                                                                                                                                       |
| 6    | Reducer and save                 | Pending   |                                                                                                                                                                                                       |
| 7    | Worker                           | Pending   |                                                                                                                                                                                                       |
| 8    | Region colors, board, components | Pending   |                                                                                                                                                                                                       |
| 9    | Screen, effects, and drag input  | Pending   |                                                                                                                                                                                                       |
| 10   | Registration and docs            | Pending   |                                                                                                                                                                                                       |
