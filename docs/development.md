# Local development

[Documentation](README.md) · [Quick start](../README.md#quick-start) · [Architecture](frontend-structure.md)

Run **npm ci** from the repository root. Choose a data source before starting Vite.

| Mode | Command | Configuration |
| --- | --- | --- |
| Local demo | `npm run dev:mock` | [Mock settings](../.env.mock) and the [fixture dataset](../src/mocks/README.md) |
| Live API | `npm run dev` or `npm run dev:api` | [API settings](../.env.api) |
| Map preview | `npm run preview:map` | Local MSW data with map preview controls on port 5179 |

## Local demo

Start with `/learning-map?path=frontend&station=web-fundamentals` for a station with a quiz and prerequisites. Use the [learner login](../src/mocks/README.md#accounts) to test submissions. Select **Mock scenarios** to try a different response, then **Apply and reload**. To start over, choose **Reset mocks and sign out**.

Salary analytics use fixed snapshots. A 501 response with `MOCK_SCENARIO_NOT_AVAILABLE` means the fixture lacks that response. The comparison page requires a compatible API. Switch modes by stopping Vite and restarting with the other command.

## Live API

Start the API and check [its default health endpoint](http://127.0.0.1:3000/health). The browser calls `/api` on the Vite origin. The [Vite proxy](../vite.config.js) forwards the request to `http://127.0.0.1:3000`. No local environment file is needed with these defaults.

For a different port, create `.env.api.local` in the project root. For example, to run the API on port 4000 and the map service on port 4100, use the following settings.

```dotenv
METROAD_API_PROXY=http://127.0.0.1:4000
METROAD_MAP_API_PROXY=http://127.0.0.1:4100
```

Omit the second line if all endpoints share a server. Restart Vite after editing the file. Keep `VITE_API_BASE_URL=/api` when using these proxies. An absolute API base URL bypasses Vite and requires the API to allow the frontend origin and any necessary credentials.

### Common symptoms

| Symptom | Check |
| --- | --- |
| Connection refused | Confirm the backend port and the active Vite mode. |
| Session refresh returns 401 on a guest visit | A signed-out visitor may have no refresh cookie. Retry after signing in if the problem persists. |
| No map stations | Check that the requested line has been published and contains stations. |
| Salary figures unavailable | Check filters, cohort size, and suppression rules before interpreting missing values. |
| Recommendations return 404 | Check endpoint support and the feature flags in [the environment example](../.env.example). |

## Shared HTTP client

Feature endpoint functions call `apiClient(path, options)` from `src/shared/api/client.js`. Paths are relative to the configured base. Plain objects and arrays in `body` are serialized as JSON. Raw strings, FormData, and other fetch body types pass through. Successful JSON becomes a JavaScript value; successful text stays a string; empty responses including 204/205 become `null`.

`ApiError` gives every failure a `message`, `code`, `status`, and `details`. Structured API errors in `{ error: { code, message, details } }` retain their server code. Standard client codes include `HTTP_ERROR`, `NETWORK_ERROR`, `INVALID_RESPONSE`, `INVALID_REQUEST`, and `ABORTED`. HTTP failures retain their status even when the error body is malformed. Pass TanStack Query's `signal` through to cancel obsolete requests.

The shared QueryClient retries transient failures once; it does not retry 4xx errors, cancellations, or malformed successful JSON. Error details are for diagnostics; display a concise message, not raw server HTML.

## Tests

The test setup starts the MSW server with unexpected requests treated as errors, resets handlers after every test, and closes the server at the end. Use `server.use(...)` for per-test response overrides.

`renderWithProviders(ui, { initialEntries: ['/desired/path'] })` gives each render a fresh QueryClient and MemoryRouter. Queries do not retry in tests. Do not wrap this helper in another router. Route-dependent pages can be rendered inside `Routes`/`Route` elements passed to the helper.

Browser-generated mocks and build output are not linted. Tests query visible labels and semantic roles rather than implementation-specific selectors.

For slower machines, use `npm test -- --pool=threads --maxWorkers=1`. The jsdom setup uses Node's AbortController for compatibility with Node fetch and MSW, preserving real request cancellation in tests.

## Browser review

`scripts/browser-smoke.mjs` uses Playwright and installed Chrome to review five screens at 1440, 390, and 320px. It checks page overflow, filter navigation, refresh/back behavior, missing-data labels, mobile menu dismissal, keyboard tabs, and example actions. Screenshots are written to `docs/design/previews/`.

Run a development server on port 5175 (`npm run dev -- --host 127.0.0.1 --port 5175 --strictPort`) and then run `node scripts/browser-smoke.mjs` in another terminal. The optional script requires a locally available `playwright` package and Chrome. `METROAD_PLAYWRIGHT_MODULE` can point to an existing absolute Playwright `index.mjs`; `METROAD_PREVIEW_URL` changes the server URL. These optional browser tools are not required for ordinary app development or unit tests.

The smoke run uses reduced motion. Saved screenshots show demo data. Browser checks do not constitute a complete accessibility audit.

## Production build

Run `npm run build` and serve the generated `dist/` directory. Use `npm run preview` for a local inspection. The default production build uses live data. Keep `VITE_ENABLE_MOCKS=false` and keep secrets out of every `VITE_` variable because those values are visible to the browser.

On the deployed host, forward `/api` requests to the backend before applying the single-page app fallback. Serve static assets directly and rewrite application routes to `index.html`. Check a direct visit and a refresh at `/learning-map` after deployment.
