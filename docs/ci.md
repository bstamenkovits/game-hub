# Continuous integration

The workflow `.github/workflows/ci.yml` tests each pull request to `main`.

## When the workflow runs

The workflow runs when a pull request that targets `main` is opened, updated, or reopened. A new push to the pull request cancels the run that is in progress.

A push to `main` does not start this workflow. The [deploy workflow](deployment.md) runs `npm run check` on `main`.

## Steps

The workflow runs these steps in sequence. The run stops at the first failure:

1. `npm ci` with the Node.js version in `.nvmrc`.
2. `npm run typecheck`.
3. `npm run lint`.
4. `npm run format:check`.
5. `npm run test:coverage`.
6. Upload `coverage/` as the `coverage` artifact. This step also runs when a previous step fails.
7. `npm run build`.

## See the coverage report

1. Open the pull request on GitHub and select the **Checks** tab.
2. Select the **CI** run, then **Summary**.
3. Under **Artifacts**, download `coverage`.
4. Extract the file and open `index.html`.

## Run the same checks on your machine

```sh
npm run check
npm run build
```
