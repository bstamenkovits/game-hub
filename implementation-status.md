# Implementation status: Sudoku game

Plan: `plan-sudoku-game.md`. A step is complete only after user approval.

| #   | Step                    | Status   | Notes                                                                                                              |
| --- | ----------------------- | -------- | ------------------------------------------------------------------------------------------------------------------ |
| 1   | PRNG                    | Complete | `getNextRandom`, `getRandomInt(state, max)`, `shuffle(state, items)`. Renamed per `CLAUDE.md` naming rules.        |
| 2   | Board model             | Complete | `getRowIdx`, `getColIdx`, `getBoxIdx`, `getPeerIdxs`. `getPeerIdxs` throws `RangeError` out of range.              |
| 3   | Solver                  | Complete | Top-level helpers with `SolverState`. Invalid grid returns 0. Invalid `limit` throws `RangeError`.                 |
| 4   | Generator               | Complete | All levels hit the exact target on 50 seeds; Hard max 9.3 ms (Node). Fallback path has no test.                    |
| 5   | Checks                  | Complete | Checks take a merged `board`. `mergeBoard` throws on a user value on a given cell. `findWrongCells` returns a set. |
| 6   | Messages                | Pending  |                                                                                                                    |
| 7   | Game state and reducer  | Pending  |                                                                                                                    |
| 8   | Save format             | Pending  |                                                                                                                    |
| 9   | Storage I/O             | Pending  |                                                                                                                    |
| 10  | Effects hook            | Pending  |                                                                                                                    |
| 11  | Components              | Pending  |                                                                                                                    |
| 12  | Integration test        | Pending  |                                                                                                                    |
| 13  | Icon                    | Pending  |                                                                                                                    |
| 14  | Register game and route | Pending  |                                                                                                                    |
| 15  | Docs                    | Pending  |                                                                                                                    |
| 16  | Full check              | Pending  |                                                                                                                    |
