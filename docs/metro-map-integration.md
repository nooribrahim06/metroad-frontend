# Metro Map and Landing Page API Integration

Backend reference: [DevAtlas-api main at 4b34ccd](https://github.com/nooribrahim06/DevAtlas-api/tree/4b34ccd).

Scope: Metro map and the guest/signed landing pages. Authentication and profile setup are exercised only as dependencies of the signed-user journey. Other feature modules are outside this verification scope.

## Run the frontend

- `npm run dev`: live API mode, using `.env.api`.
- `npm run dev:api`: explicit alias for the same live mode.
- `npm run dev:mock`: the supplied fixture dataset and development scenario controls.
- `npm run build`: production build with the normal production environment.

The live development proxy forwards `/api` to `http://127.0.0.1:3000`. Override `DEVATLAS_API_PROXY` for another backend. Keep backend `FRONTEND_URL` aligned with the browser origin when configuring a different environment. Live mode deactivates and unregisters this project's old MSW worker so it cannot continue answering API requests after switching modes.

## Metro map

| Endpoint | Frontend use |
| --- | --- |
| `GET /api/v1/map` | Full map and station metadata |
| `GET /api/v1/map?line=<slug>` | A career-line preview or selected path |
| `GET /api/v1/map/stations/:stationId` | Focused station details |
| `GET /api/v1/map/stations/:stationId/prerequisites-map` | Prerequisite graph |
| `GET /api/v1/map/stations/:stationId/quiz` | Public five-question quiz, without answer flags |
| `POST /api/v1/map/stations/:stationId/quiz/submit` | Authenticated grading and persisted quiz progress |
| `GET /api/v1/map/progress` | Global progress summary and station verification |
| `GET /api/v1/map/recommendations` | Backend-ranked station IDs and prerequisite readiness |
| `POST /api/v1/map/stations/:stationId/resource-submissions` | Learner resource suggestion |
| `GET /api/v1/map/resource-submissions/me` | Learner's page-based submission list |
| `GET /api/v1/map/resource-reviews` | Advisor/administrator page-based review queue |
| `POST /api/v1/map/resource-submissions/:resourceId/decision` | Review decision |

Quiz submission, progress, and recommendations accept every authenticated role in the referenced backend. Resource suggestion/list access remains learner-only. Queue access and review decisions require their separate advisor/administrator permissions.

### Recommendation adapter

The live wire response is `{ recommendations: [{ stationId, readinessPercent, completedPrerequisites, totalPrerequisites }] }`. It contains at most three items and no `generatedAt`, title, resource suggestions, or reason codes. Zero prerequisites produce null readiness. Partial readiness is valid.

`getMapRecommendations` validates the response, preserves its ranking and joins IDs to the full map. Its hook shares the existing public map cache. Cards display readiness counts rather than claiming all prerequisites are unlocked or that career interests determined the ranking. Older enriched isolated test fixtures remain readable for the existing feature sandbox.

### Pagination and unavailable routes

The current review endpoint uses `page` and `limit`, not a cursor. The UI follows its pagination response, including `hasPreviousPage: false` for an empty later page. Legacy cursor-based isolated fixtures remain supported.

Current `main` does not expose the map management/editor endpoints implemented by the earlier UI sandbox. `VITE_MAP_MANAGEMENT_ENABLED=false` keeps these actions unavailable in live mode. Supported recommendations and resource-review queues are enabled.

## Landing page

The guest preview uses the public map API. `LINE_NOT_FOUND` produces an unavailable-path state rather than a misleading connection error. A selected path/station survives account creation and profile setup.

The landing map uses published API stations in live mode. Curated example stops are restricted to explicit mock mode; missing lines and request failures never fall back to fabricated stations. The local skill sandboxes remain clearly labeled interactive examples, not API results.

The guest salary section requests `salary-distribution`, `salary-by-experience`, `salary-trend`, and `top-technologies` under `/api/v1/insights`. Suppressed or empty cohorts display an unavailable state rather than illustrative salaries. Guest job-match percentages are restricted to mock mode. With no personal job endpoint enabled, the live section explains availability and links to career insights; it does not promise matches after sign-in.

My journey uses the authenticated progress endpoint and the normalized station recommendations. Continue learning remains separate browser navigation history. Passing a quiz refreshes personal data; a later failed quiz does not erase the best score or verification. Reload restores the session using the real HttpOnly refresh cookie.

A job-recommendation endpoint is still absent from the referenced API. The job UI remains signed-only, with live fetching disabled. Dedicated mock scenarios remain available through `npm run dev:mock`; no guessed job URL is requested in live mode.

## Verification performed

- Latest backend source exported to an isolated local snapshot; original modified backend checkout left untouched.
- All 17 backend migrations applied to a separate local integration database.
- 43 real HTTP requests exercised public map/station/graph/quiz reads, pass/fail grading, best-score persistence, protected progress, recommendation changes, all four authenticated roles, submission/review behavior, and session refresh/logout.
- A real Chrome workflow exercised guest browsing, registration/profile dependencies, recommendation rendering, Metro quiz submission, dashboard updates, cookie-backed reload, logout, and desktop/mobile layouts.
- The final browser check recorded 56 API responses, including a reload after installing an old MSW registration; every one came from HTTP rather than MSW. No job-recommendation request was made.
- Reports and screenshots are stored in workspace `output/api-integration/` (`http-results.json`, `browser-results.json`).

### Landing redesign verification — 2026-12-11

Both redesigned landing pages were exercised at `http://127.0.0.1:5192/` in `api` mode, proxying to the existing isolated integration backend on port 3000. The latest real-browser run made 65 HTTP API requests covering registration, profile creation, recommendations, submissions, quiz submission, progress after reload, logout, and returning-learner login with persisted progress. None were served by MSW; no nonexistent job-recommendation endpoint was requested. Public salary endpoints returned successful empty-cohort responses from the local database.

Repeat this setup with `npm run dev:api -- --host 127.0.0.1 --port 5192 --strictPort` after starting a backend at the configured proxy target. This is a live HTTP integration check against a local test database, not a claim that the full production dataset is available. The guest and signed page designs are unchanged by switching between explicit mock and API modes, except for honest empty and unavailable states.
- All 154 frontend tests and 66 backend map tests passed. Production build passed; lint has zero errors and two existing warnings.
- Frontend contract tests cover bare recommendation IDs, partial/null readiness, backend ranking, malformed readiness, authenticated roles and page-based review responses.

## Dataset limitation

The current backend seeder requires schema version `3.0.0`. The complete v3 map seed package is not present locally; the existing full frontend sandbox seed is `2.1.0` and is not passed off as the current production dataset.

Live integration was therefore verified with an explicitly isolated six-station Frontend subset and matching local learning/quiz content, validated by the current backend seeder. The test database contains one line and five quiz-eligible stations. It is test data served by the actual API, not an MSW simulation. Validation of the complete production map still requires the v3 seed package or a populated running API supplied by the backend team.

## Repeat checks

Run `npm test`, `npm run lint`, and `npm run build`. For browser validation against the isolated local API, run `node scripts/live-landing-map-smoke.mjs` with `DEVATLAS_PLAYWRIGHT_MODULE` set when Playwright is installed outside the project. The smoke test creates local test accounts and is limited to localhost. Its station-count assertions describe the isolated six-station dataset and must be updated when the full production seed becomes available.
