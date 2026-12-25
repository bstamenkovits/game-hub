# CLAUDE.md

## Project

Web app that hosts multiple mobile games.

- Target: smartphone browsers, primarily iPhone Safari. Also runs as an installed PWA.
- Stack: React 19, TypeScript (strict), Vite, React Router, vite-plugin-pwa.
- Tests: Vitest, React Testing Library, jsdom.
- Lint and format: ESLint (typescript-eslint strict type-checked, react, react-hooks, jsx-a11y), Prettier.
- Package manager: npm.
- Home page: a list of games. Each entry shows an icon and a title.

## Commands

The human runs `npm install`. Do not run it.

- Dev server: `npm run dev`
- All checks: `npm run check` (typecheck, lint, format check, tests)
- Typecheck: `npm run typecheck`
- Lint: `npm run lint` (fix: `npm run lint:fix`)
- Format: `npm run format` (check: `npm run format:check`)
- Tests: `npm test` (watch: `npm run test:watch`, coverage: `npm run test:coverage`)
- Build: `npm run build`

## Project Layout

- `src/App.tsx`: routes.
- `src/home/`: home page and not-found page.
- `src/games/registry.ts`: list of games shown on the home page.
- `src/games/<id>/logic/`: pure game logic. ESLint blocks React imports and `Math.random` here.
- `src/games/<id>/`: game screen components and hooks.
- `src/test/setup.ts`: test setup.
- `docs/`: documentation.
- `.github/workflows/deploy.yml`: deploys to GitHub Pages on push to `main`.

## Hosting

- The site is at https://bstamenkovits.github.io/game-hub/. The base path is `/game-hub/`.
- Never hard-code a root path such as `/icons/x.svg`. Prefix `import.meta.env.BASE_URL`.
- Use `Link` from `react-router` for internal links. The router adds the base path.

## Definition of Done

A change is done only when all of these are true:

- `npm run check` passes.
- All tests pass.
- Lint passes with zero errors and zero warnings.
- New or changed game logic has unit tests.
- New or changed game screens have integration tests.
- The change works on a narrow touch viewport (iPhone size).

Do not disable lint rules or skip tests to make a check pass.

## Architecture: Functional Core, Minimal Hooks

### Game logic

- Write game logic as pure functions: `(state, action) → newState`.
- Do not import React in game logic files.
- Do not cause side effects in game logic: no DOM, timers, audio or storage.
- Do not call `Math.random` directly. Inject a seeded RNG through state or arguments.
- Do not change state in place. Return a new state.

### Components and hooks

- Use one state hook per game screen (`useReducer` or `useSyncExternalStore`).
- Pass state and `dispatch` down as props.
- Write all child components as pure, hook-free functions of props.
- Put all side effects in one custom hook per game, for example `useSnakeEffects`. Side effects include the game loop, `requestAnimationFrame`, audio, storage and PWA events.
- For hot paths (60 fps loops), keep mutable data in a `useRef` or a canvas layer. Do not put this data in React state.
- Do not use class components.

## Naming

- Use explicit, descriptive names for functions, variables, parameters and types.
  Do not use single letters or unclear short forms. Loop counters `i` and `j` are allowed.
- Start every function name with a verb: `getRowIdx`, `countSolutions`, `createSeed`.
  Boolean functions start with `is`, `has` or `can`: `isBoardFull`.
- Use `Idx` for indices and `Idxs` for index lists: `cellIdx`, `peerIdxs`.
- Name React components and event handlers by their convention:
  `SudokuBoard` (PascalCase noun), `handleCellClick`.

## Mobile Constraints

- Use touch input (pointer events). Do not rely on hover or keyboard.
- Respect iPhone safe areas (`env(safe-area-inset-*)`).
- Prevent unwanted page scroll, zoom and text selection during gameplay.
- Games must work offline when installed as a PWA.

## Testing

- Unit test game logic as pure functions, without React.
- Integration test each game screen with its state hook and effects hook.
- Use a fixed RNG seed in tests so results are deterministic.

## Docs

- Always add or update documentation whenever a change is made
- All documentation goes as markdown files in the `/docs/` directory in the root of this repo

## Rules

When developing you must strictly adhere to the following rules:

- Never make any commits (unless explicitly told)
- Never push pull fetch or otherwise synchronize the repo with the remote
- Never install any dependencies
- Never make any assumptions
  - in case of ambiguity ask me for my decision
  - present me with you suggestion, but never make a decision on your own
- In general we adhere to the zero-trust policy in terms of AI development
  - Always check with me (the human) for any decisions
