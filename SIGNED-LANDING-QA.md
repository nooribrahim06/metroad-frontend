# Signed landing page | Backend QA

Test the authenticated home at `/`. The local integration run used the DevAtlas API snapshot 4b34ccd with PostgreSQL, Redis and a published Frontend line. A checkout exposing only public map and insights routes cannot run this flow.

## Start the app

1. Start your API with its database and Redis. Use the backend project's migrations and seed instructions. Allow `http://127.0.0.1:5191` as the frontend origin. Use a test learner with a completed profile.
2. In the extracted frontend folder, use Node 22.12+ or 24 and run

```sh
npm ci
npm run dev:api -- --host 127.0.0.1 --port 5191 --strictPort
```

3. Open [Sign in](http://127.0.0.1:5191/sign-in) in a fresh browser profile. After login, open [My journey](http://127.0.0.1:5191/). Complete onboarding if prompted. The sample route `/home-preview` and `dev:mock` are for fixtures only.

Vite proxies `/api` to `http://127.0.0.1:3000`. For a different server set `DEVATLAS_API_PROXY=http://127.0.0.1:3037` in `.env.api.local` and restart Vite. Use only a trusted test API. Keep credentials out of VITE variables and shared files.

## Verify in the Network tab

All paths below use the prefix `/api/v1`. Expect 200 for these requests after sign-in. A 401 on the initial anonymous refresh is expected.

| Request | Check |
| --- | --- |
| POST /auth/login | Learner session starts. |
| GET /users/me/profile | The greeting uses the first name. A null profile opens setup. |
| GET /map?line=frontend | The first three stops follow the published order. Choose Start the Frontend line. A missing or empty line cannot be started. |
| GET /map | The full catalog supplies station names and line slugs. |
| GET /map/progress | Overall percentage and verified count match summary. Station checks follow verified results. |
| GET /map/recommendations | Start station opens the first recommended station. An empty list shows the exploration link. |
| GET /map/resource-submissions/me?limit=20&page=1 | A learner sees up to three recent submissions or the empty state. |
| POST /auth/refresh | Reload and confirm that the session and dashboard return. |

Open a station and return home. Continue learning should open that station independently of the recommendation. Selected line, last opened station and saved stations are browser-local per account. Quiz verification comes from the API. The tested backend has no job recommendation route. The job card shows an unavailable message and sends no request.

## Optional browser check

Use Chrome and Playwright with a test learner who has a completed profile and a published Frontend line. Provide `DEVATLAS_TEST_EMAIL` and `DEVATLAS_TEST_PASSWORD` through your local process environment. The script signs in through the UI in a new browser context. It does not register users or submit quizzes.

```sh
npm install --no-save --package-lock=false playwright
node scripts/signed-landing-smoke.mjs
```

If Playwright is already installed elsewhere, set `DEVATLAS_PLAYWRIGHT_MODULE` to its absolute index.mjs path and skip the optional install. The check targets localhost only. Expected final output is `Signed landing and session restore passed.`
