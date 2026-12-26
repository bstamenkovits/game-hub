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

## Slow logic in a web worker

A calculation that can take longer than a few frames runs in a web worker, so the page stays responsive. Star Battle generates its puzzles this way:

- The logic stays a pure function in `logic/`. The worker file only calls it and sends the result.
- The reducer has a loading state. The effects hook starts the worker when this state shows and stops it in the effect cleanup.
- The start function is a prop of the screen. Tests pass a fake, because jsdom has no `Worker`.

## Drag input

A drag sends many pointer events. The effects hook keeps the drag in a `useRef` and dispatches an action only when the pointer enters another cell. The board gets the pointer handlers as props, so it stays free of hooks. See the [Star Battle reference](star-battle.md#drag).

## Routing

`src/main.tsx` wraps the app in `BrowserRouter`. `App` holds only the routes. Tests wrap `App` in `MemoryRouter` and choose the start path.

| Path           | Page                                        |
| -------------- | ------------------------------------------- |
| `/`            | `HomePage`                                  |
| `/games/<id>`  | The game screen. Add a route for each game. |
| Any other path | `NotFoundPage`                              |

## Theme

The app has a dark theme and a light theme. The dark theme is the default. The **Light mode** toggle on the home page switches between them.

| Path                      | Contents                                                                                             |
| ------------------------- | ---------------------------------------------------------------------------------------------------- |
| `src/theme/theme.ts`      | Pure logic: `Theme`, `DEFAULT_THEME`, `THEME_COLORS`, `isTheme`, `parseTheme`, `getToggledTheme`.    |
| `src/theme/themeStore.ts` | `localStorage` I/O under the key `game-hub:theme`: `getThemeSnapshot`, `setTheme`, `subscribeTheme`. |
| `src/theme/useTheme.ts`   | The theme hook. Reads the store with `useSyncExternalStore` and holds the theme side effects.        |

`App` calls `useTheme` and passes `theme` and `onToggleTheme` to `HomePage` as props. Game screens get the theme from CSS only.

Before paint, `useTheme` sets these values:

- The `data-theme` attribute on `<html>`, to `dark` or `light`.
- The `content` of `<meta name="theme-color">`, to `#111111` or `#ffffff`.

CSS selects the light styles with `:root[data-theme='light']`. Each stylesheet sets its colors in CSS variables and overrides the variables for the light theme.

The store reads `localStorage` on each snapshot. A change in another tab updates the theme through the `storage` event. If storage is blocked, the theme stays dark.

## Mobile and PWA

- `index.html` sets `viewport-fit=cover`. `#root` adds padding for the iPhone safe areas.
- The `.game-surface` class in `src/index.css` blocks scroll, zoom, and text selection. Put the class on the root element of each game screen.
- `vite-plugin-pwa` creates the manifest and a service worker. The service worker caches the built files, so an installed app works offline.
- `index.html` sets `apple-mobile-web-app-status-bar-style` to `default`. iOS draws its own status bar, so the status bar text is legible in both themes. iOS reads this tag only at launch, so it cannot follow the theme.
