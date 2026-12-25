# Implementation status: Takuzu game

Plan: [plan-takuzu-game.md](plan-takuzu-game.md)

| Step | Description                                 | Status    | Notes                                                                                                                                   |
| ---- | ------------------------------------------- | --------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | Create `implementation-status.md`           | In review |                                                                                                                                         |
| 2    | Copy seeded RNG                             | In review |                                                                                                                                         |
| 3    | Board model                                 | In review |                                                                                                                                         |
| 4    | Rule checks                                 | In review |                                                                                                                                         |
| 5    | Solvers                                     | In review | Extra exports: `applyTechniqueOnce` (per-technique tests), `propagateForcedCells` and work-cell helpers (reused by the generator fill). |
| 6    | Generator                                   | In review | All 30 cases (5 sizes x 3 levels x seeds 1, 2024) measured: under 70 ms each. No fallbacks for these seeds.                             |
| 7    | Messages                                    | In review | Fun message texts need user approval.                                                                                                   |
| 8    | Game reducer                                | In review | `check` on a valid full board also solves (covers a resumed save). New game opens the picker with the current size and level.           |
| 9    | Save format                                 | In review | `parseSave` also rejects givens that break a rule (replaces the solution check, since there is no solution in the save).                |
| 10   | Storage I/O                                 | In review |                                                                                                                                         |
| 11   | Components                                  | In review |                                                                                                                                         |
| 12   | Screen, effects hook, CSS, integration test | In review | Settings are written whenever a game shows (Start and resume). On resume the values are the same.                                       |
| 13   | Icon, registry, route                       | In review | Manual iPhone-size viewport check not done: needs the user.                                                                             |
| 14   | Docs                                        | In review | `README.md`, `docs/architecture.md` and `docs/todo.md` list no games: unchanged. `docs/development.md` links the new reference.         |
