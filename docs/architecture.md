# Architecture

Game Hub uses a functional core with a small number of React hooks. This page explains the design and the reasons for it.

## Pure game logic

Each game keeps its rules in `src/games/<id>/logic/`. Every rule is a pure function with the shape `(state, action) → newState`.

A pure function has no side effects and returns the same output for the same input. You can test it with plain unit tests, without React, a DOM, or timers.

The logic does not call `Math.random`. The caller passes in a seeded random number generator. A test with a fixed seed gets the same result on every run.

ESLint enforces two of these rules in `src/games/*/logic/**/*.ts`:

- An import from `react`, `react-dom`, or `react-router` is an error.
- A call to `Math.random` is an error.

## Few hooks, in known places

Hooks hold state and cause side effects, so they are harder to test than pure functions. The project keeps them in two places for each game:

- **One state hook per game screen.** The screen calls `useReducer` or `useSyncExternalStore` with the pure logic. The screen passes state and `dispatch` to its children as props.
- **One effects hook per game.** This hook runs the game loop, `requestAnimationFrame`, audio, storage, and PWA events.

All other components are functions of their props and use no hooks. `HomePage` is an example. It gets the list of games as a prop and does not read `src/games/registry.ts` itself.

A 60 fps loop can change data many times each second. Data that changes that often goes in a `useRef` or a canvas layer, not in React state, because each React state change causes a render.

Classes are not used. ESLint reports any class declaration in `src/` as an error.

## Routing

`src/main.tsx` wraps the app in `BrowserRouter`. `App` holds only the routes. Tests wrap `App` in `MemoryRouter` and choose the start path.

| Path           | Page                                        |
| -------------- | ------------------------------------------- |
| `/`            | `HomePage`                                  |
| `/games/<id>`  | The game screen. Add a route for each game. |
| Any other path | `NotFoundPage`                              |

## Mobile and PWA

- `index.html` sets `viewport-fit=cover`. `#root` adds padding for the iPhone safe areas.
- The `.game-surface` class in `src/index.css` blocks scroll, zoom, and text selection. Put the class on the root element of each game screen.
- `vite-plugin-pwa` creates the manifest and a service worker. The service worker caches the built files, so an installed app works offline.
