# Develop and test Game Hub

Use this guide to run the app, run the checks, and add a game.

## Prerequisites

- Node.js 22 or later. The setup was written against Node.js 26.14.0 and npm 11.21.3.

## Install dependencies

1. Go to the repository root.
2. Run the install command:

   ```sh
   npm install
   ```

## Run the app

1. Start the dev server:

   ```sh
   npm run dev
   ```

2. Open the URL that Vite prints.

To test on an iPhone on the same network, run `npm run dev -- --host`. Then open the network URL on the phone.

## Run the checks

Run all checks before you finish a change:

```sh
npm run check
```

The `check` script runs these scripts in sequence and stops at the first failure:

| Script                 | Tool     | Fails when                    |
| ---------------------- | -------- | ----------------------------- |
| `npm run typecheck`    | `tsc -b` | A type error exists.          |
| `npm run lint`         | ESLint   | An error or a warning exists. |
| `npm run format:check` | Prettier | A file is not formatted.      |
| `npm test`             | Vitest   | A test fails.                 |

To fix lint and format problems automatically, run `npm run lint:fix` and `npm run format`.

To see test coverage, run `npm run test:coverage`. The HTML report goes to `coverage/`.

Each pull request to `main` runs the same checks on GitHub. See [Continuous integration](ci.md).

## Build for production

```sh
npm run build
npm run preview
```

The build goes to `dist/`. The build also creates the service worker and the web app manifest for the PWA.

## Add a game

1. Create the folder `src/games/<id>/`. Use a URL-safe `<id>`, for example `snake`.
2. Put the pure game logic in `src/games/<id>/logic/`.
3. Add unit tests for the logic next to each logic file, for example `logic/step.test.ts`.
4. Create the game screen component and its hooks in `src/games/<id>/`.
5. Put the styles of the game in `src/games/<id>/<id>.css`. Start every class name with `<id>-`. Import the file in the game screen component.
6. Add an integration test for the game screen.
7. Add the icon to `public/icons/<id>.svg`.
8. Add an entry to `games` in `src/games/registry.ts`.
9. Add a route for `/games/<id>` in `src/App.tsx`.
10. Run `npm run check`.

For examples of finished games, see the [Sudoku reference](sudoku.md), the [Takuzu reference](takuzu.md), the [Star Battle reference](star-battle.md), the [Tents and Trees reference](tents.md), and the [Aquarium reference](aquarium.md).

For the rules that the game logic and the components must follow, see [Architecture](architecture.md).
