# Deploy to GitHub Pages

The site is at https://bstamenkovits.github.io/game-hub/. The workflow `.github/workflows/deploy.yml` deploys it.

## Enable GitHub Pages one time

1. On GitHub, open the `game-hub` repository.
2. Go to **Settings** > **Pages**.
3. Under **Build and deployment**, set **Source** to **GitHub Actions**.

## Deploy a change

1. Push to `main`.
2. Open the **Actions** tab and wait for the **Deploy to GitHub Pages** run to finish.

To deploy without a push, open the workflow in the **Actions** tab and select **Run workflow**.

The workflow runs these steps in sequence. The deploy stops if a step fails:

1. `npm ci` with the Node.js version in `.nvmrc`.
2. `npm run check`.
3. `npm run build`.
4. Upload `dist/` and deploy it to GitHub Pages.

## How the base path works

The site is served from `/game-hub/`, not from `/`. These files use the base path:

| File             | Setting                                                             |
| ---------------- | ------------------------------------------------------------------- |
| `vite.config.ts` | `BASE = '/game-hub/'`. Vite adds it to all asset URLs in the build. |
| `vite.config.ts` | The PWA manifest uses `BASE` for `id`, `start_url`, and `scope`.    |
| `src/main.tsx`   | `BrowserRouter` gets `basename={import.meta.env.BASE_URL}`.         |

When you add a file path in code, prefix `import.meta.env.BASE_URL`. For example, write `` `${import.meta.env.BASE_URL}icons/snake.svg` ``, not `/icons/snake.svg`.

If the repository name or the domain changes, change `BASE` in `vite.config.ts`.

## Deep links

GitHub Pages does not send unknown paths to `index.html`. A reload of `/game-hub/games/snake` would show the GitHub 404 page.

The `spaFallback` plugin in `vite.config.ts` copies `dist/index.html` to `dist/404.html` after each build. GitHub Pages serves `404.html` for unknown paths, so the app loads and React Router shows the correct page. The HTTP status of the response is still 404.

In the installed PWA, the service worker answers all page requests with `index.html`, so deep links also work offline.

## Test the production build on your machine

```sh
npm run build
npm run preview
```

Open the URL that Vite prints. The URL ends in `/game-hub/`.
