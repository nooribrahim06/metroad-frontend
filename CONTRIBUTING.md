# Contributing to Metroad

Use the [quick start](README.md#quick-start) to run a local demo, or follow the [API setup](docs/development.md#live-api) for integration work.

## Before editing

1. Check `git status` and `git remote -v`. Confirm that the target is `nooribrahim06/metroad-frontend`.
2. Start a branch from the latest target branch. Keep the change focused on one feature, fix, or documentation update.
3. Find the route in [router.jsx](src/app/router.jsx) and the owning module in [features](src/features/). See the [architecture guide](docs/frontend-structure.md) for shared code conventions.

## Check your change

```sh
npm run lint
npm test
npm run build
```

For a focused run, pass a file path, for example `npm test -- src/shared/api/client.test.js`. Update a regression test when fixing behavior.

For UI changes, check a narrow viewport and a desktop viewport. Try keyboard navigation and the loading, empty, and error states that apply. Use [mock scenarios](src/mocks/README.md#named-scenarios) to reproduce failures. If a change relies on live data, record the endpoint and role you tested.

## Open a pull request

Summarize what changed and how a reviewer can reproduce it. Include the route, data mode, checks run, and any untested behavior. Attach screenshots for visible changes using sample data. Keep private account details, tokens, local environment settings, and generated builds out of commits.
