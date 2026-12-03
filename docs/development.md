# Local API and test infrastructure

## Live API

The application always requests live API responses. It does not start the browser mock worker or fall back to demo fixtures.

In local development Vite proxies `/api` to `http://localhost:3000`. Start DevAtlas-api and make sure it is connected to its database before opening analytics pages.

Use `.env.local` or `.env` to select a real API:

```env
VITE_API_BASE_URL=http://localhost:3000/api
```

The default `VITE_API_BASE_URL=/api` uses the Vite proxy, so no local environment file is needed unless you are targeting another API host. Restart Vite after environment changes. The backend must allow the frontend origin through CORS when they use different origins. Nothing connects the React browser directly to PostgreSQL.

Production builds use live requests by default and exclude the mock bundle. Setting `VITE_ENABLE_MOCKS=true` during the build creates a demo build with public fixture data. Environment values prefixed `VITE_` are public.

The Learning Map uses `/v1/map` relative to this base URL. The initial response supplies the map and station details. The prerequisite graph (`/v1/map/stations/:stationId/prerequisites-map`) and quiz questions (`/v1/map/stations/:stationId/quiz`) load when opened. Quiz submission supports the documented pass/fail result and displays the score and missed questions when the server returns their IDs. The demo provides detailed feedback.

To override the proxy target specifically for the live Metro Map in `.env.local`, set:

```env
VITE_API_BASE_URL=/api
VITE_ENABLE_MOCKS=false
DEVATLAS_MAP_API_PROXY=http://127.0.0.1:3000
```

The proxy forwards `/api/v1/map` requests to the specified DevAtlas API origin (falling back to `/api -> http://localhost:3000`). It applies only to the Vite development server. Serve the production app and API behind the same origin or configure the API to allow the frontend origin.

## Shared HTTP client

Feature endpoint functions call `apiClient(path, options)` from `src/shared/api/client.js`. Paths are relative to the configured base. Plain objects and arrays in `body` are serialized as JSON. Raw strings, FormData, and other fetch body types pass through. Successful JSON becomes a JavaScript value; successful text stays a string; empty responses including 204/205 become `null`.

`ApiError` gives every failure a `message`, `code`, `status`, and `details`. Structured API errors in `{ error: { code, message, details } }` retain their server code. Standard client codes include `HTTP_ERROR`, `NETWORK_ERROR`, `INVALID_RESPONSE`, `INVALID_REQUEST`, and `ABORTED`. HTTP failures retain their status even when the error body is malformed. Pass TanStack Query's `signal` through to cancel obsolete requests.

The shared QueryClient retries transient failures once; it does not retry 4xx errors, cancellations, or malformed successful JSON. Error details are for diagnostics; display a concise message, not raw server HTML.

## Tests

MSW fixtures are used only by automated tests. The test setup starts the MSW server with unexpected requests treated as errors, resets handlers after every test, and closes the server at the end. Use `server.use(...)` for per-test response overrides.

`renderWithProviders(ui, { initialEntries: ['/desired/path'] })` gives each render a fresh QueryClient and MemoryRouter. Queries do not retry in tests. Do not wrap this helper in another router. Route-dependent pages can be rendered inside `Routes`/`Route` elements passed to the helper.

Browser-generated mocks and build output are not linted. Tests query visible labels and semantic roles rather than implementation-specific selectors.

For slower machines, use `npm test -- --pool=threads --maxWorkers=1`. The jsdom setup uses Node's AbortController for compatibility with Node fetch and MSW, preserving real request cancellation in tests.

## Browser review

`scripts/browser-smoke.mjs` uses Playwright and installed Chrome to review five screens at 1440, 390, and 320px. It checks page overflow, filter navigation, refresh/back behavior, missing-data labels, mobile menu dismissal, keyboard tabs, and example actions. Screenshots are written to `docs/design/previews/`.

Run a development server on port 5175 (`npm run dev -- --host 127.0.0.1 --port 5175 --strictPort`) and then run `node scripts/browser-smoke.mjs` in another terminal. The optional script requires a locally available `playwright` package and Chrome. `DEVATLAS_PLAYWRIGHT_MODULE` can point to an existing absolute Playwright `index.mjs`; `DEVATLAS_PREVIEW_URL` changes the server URL. These optional browser tools are not required for ordinary app development or unit tests.

The smoke run uses reduced motion. Saved screenshots show demo data. Browser checks do not constitute a complete accessibility audit.

Verified on 24 October 2026: lint passed; all 36 tests across four files passed; production build passed; Chrome smoke checks passed for all 15 screen/viewport combinations and the listed interactions with no console/runtime errors. The chart loads separately from the initial application bundle.

Static hosting must rewrite application paths such as `/salaries/backend` to `index.html` for direct links and refresh to work. No hosting deployment is included in this task.
