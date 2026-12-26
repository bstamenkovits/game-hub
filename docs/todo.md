# Todo

## Sudoku

- [ ] Hard puzzles require at least one Hard technique (naked triple, hidden triple, or X-Wing) to solve. The Medium techniques alone must not solve a Hard puzzle.

## Takuzu

- [ ] `=` and `×` edge constraints. See below.

### Feature: `=` and `×` edge constraints

Status: not started. Write a plan with `/plan-task` before you start.

#### Goal

Add constraint markers between two adjacent cells (same row or same column):

- `=`: the two cells must have the same tile.
- `×`: the two cells must have different tiles.

A marker sits on the line between the two cells. It is part of the puzzle, like a given. The player cannot change it.

#### Rules

A solved board follows the three current rules and all edge constraints:

1. No run of three or more of the same tile in a row or column.
2. Each row and column has `size / 2` of each tile.
3. No two full rows are equal, and no two full columns are equal.
4. New: each `=` pair has the same tile, and each `×` pair has different tiles.

A constraint with one or two empty cells breaks no rule.

#### Areas to change

| Area                   | Change                                                                                                                                                            |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `logic/board.ts`       | New type for an edge constraint, for example `{ firstIdx, secondIdx, kind: 'equal' \| 'opposite' }`. Validation: the two cells are neighbors.                     |
| `logic/game.ts`        | `GameState` holds the constraint list. `createGame` takes it from the generator.                                                                                  |
| `logic/checks.ts`      | `findRuleBreakIdxs` and `isBoardSolved` take the constraints. Both cells of a broken constraint are marked.                                                       |
| `logic/solver.ts`      | `countSolutions` and `propagateForcedCells` enforce the constraints, so the uniqueness check stays correct.                                                       |
| `logic/logicSolver.ts` | New techniques: a filled cell forces its `=` / `×` neighbor. Decide which levels may use them.                                                                    |
| `logic/generate.ts`    | Pick constraints from the solution, then remove givens. Constraints can replace givens, so a puzzle can have fewer givens. Keep the 500 ms budget for 14x14 Hard. |
| `logic/save.ts`        | Save the constraints. Bump `SAVE_VERSION` to 3. `parseSave` rejects constraints on non-neighbors, duplicates, and constraints that the givens break.              |
| `components/`          | Draw the markers on the grid lines, centered on the shared edge. Markers must not catch taps: the cell under them must still get the tap.                         |
| `takuzu.css`           | Marker style: small `=` / `×` glyph in the muted text color, with a background in the grid-line color so the glyph reads on the line.                             |
| `docs/takuzu.md`       | Rules, generator, save format and layout.                                                                                                                         |

#### Tests

- Unit: constraint checks in `checks.test.ts`, solver counts with constraints, generator output (each puzzle has one solution, constraints match the solution), save round-trip and rejections.
- Integration: markers render on the right edges; a tap that breaks a constraint marks both cells red; a solved board with constraints locks.
- Use a fixed seed.

#### Open questions

1. How many constraints per puzzle, per size and level?
2. Do constraints change the difficulty levels, or only add variety?
3. Is it always on, or a picker option (for example "Classic" and "Constraints")?
4. Marker look on a narrow screen with 14x14: is the glyph still readable at about 20 px cells?
