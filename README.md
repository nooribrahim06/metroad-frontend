# Metroad · DevAtlas Frontend

![Metroad mascot Pico beside a metro train, with the tagline “Find your direction in tech.”](public/metroad-share.jpg)

Metroad turns a career path into a metro line. Each station represents a learning step. Explore Frontend, Backend, DevOps, or AI/ML, then compare salaries and browse jobs to see how those skills fit the market.

**[Open Metroad](https://metroad.uaenorth.cloudapp.azure.com/)** · [Quick start](#quick-start) · [Live API](#connect-to-the-live-api) · [Developer guide](#development) · [Backend repository](https://github.com/nooribrahim06/DevAtlas-api)

## Quick start

Use **Node.js 22.12+ or 24** and **npm**. The demo runs with bundled sample data and requires no database.

```sh
git clone https://github.com/nooribrahim06/DevAtlas-frontend.git
cd DevAtlas-frontend
npm ci
npm run dev:mock
```

Open the local URL printed by Vite. If you already have the repository, start with `npm ci` in its directory.

### Take a tour

| Open | Try |
| --- | --- |
| `/` | Switch career lines and preview the stations on each route. |
| `/learning-map` | Select a station and explore its learning resources. |
| `/salaries/backend` | Change the survey year and check the sample size behind the salary figures. |
| `/salaries/compare` | Compare two careers and read the exact values below the chart. |
| `/jobs` | Filter the sample listings and open a job description. |
| `/sign-in` | Use a [demo account](src/mocks/README.md#accounts) to explore the learner profile, advisor reviews, or admin workspace. |

In mock mode, use **Mock scenarios** to test empty results and errors. **Reset mocks and sign out** clears the current tab’s selections and session. Sample jobs and salaries are for interface testing.

## Connect to the live API

1. Follow the [DevAtlas API setup guide](https://github.com/nooribrahim06/DevAtlas-api#readme) to configure PostgreSQL, Redis, migrations, and seed data.
2. Start the API and check [its health endpoint](http://localhost:3000/health).
3. Run `npm run dev` in the frontend directory. The equivalent command is `npm run dev:api`.

Vite loads [`.env.api`](.env.api) and forwards `/api` to `http://127.0.0.1:3000`. To use another port, set the target in your shell before starting Vite. For example, in PowerShell run

```powershell
$env:DEVATLAS_API_PROXY = "http://127.0.0.1:4000"
npm run dev
```

Keep `VITE_API_BASE_URL=/api`. To direct only map requests to another server, set `DEVATLAS_MAP_API_PROXY`. Variables prefixed with `VITE_` are visible to the browser. Keep credentials on the server.

### Troubleshooting live data

| Symptom | What to check |
| --- | --- |
| Vite reports a proxy connection error | Check the API health endpoint and confirm the proxy port. Restart Vite after changing settings. |
| A map line has no stations | Check `GET /api/v1/map?line=backend` and confirm that the line is published. Other slugs are `frontend`, `devops`, and `ml-engineer`. |
| Salaries show **Not available** | Check `GET /api/v1/insights/filters` and try a broader cohort. Empty or suppressed results have no salary estimate. |
| Session refresh returns 401 while signed out | A guest without a refresh cookie can receive this response from `POST /api/v1/auth/refresh`. |
| Job recommendations return 404 | Check whether the API supports `/api/v1/jobs/recommendations`. The API development mode enables this feature by default. |

## Development

The app uses React 19, JavaScript, Vite, React Router, and TanStack Query. React Flow and ELK handle the learning map, and Recharts renders salary charts.

| Command | Purpose |
| --- | --- |
| `npm run dev:mock` | Start Vite with Mock Service Worker and the local dataset. |
| `npm run dev` | Start Vite with live API requests. |
| `npm run lint` | Check JavaScript and JSX with ESLint. |
| `npm test` / `npm run test:watch` | Run Vitest once or rerun tests as files change. |
| `npm run build` | Generate the production bundle in `dist/`. |
| `npm run preview` | Serve the latest build locally for inspection. |

**Deployment.** The production build uses production environment settings. Keep mocks disabled. When using `/api`, forward those requests to the backend before applying the single-page app fallback to `index.html`. This allows direct visits to routes such as `/jobs` and `/salaries/compare`.

### Where to make changes

Start with the [router](src/app/router.jsx) to find a page. [Pages](src/pages/) compose [features](src/features/), which own their UI and data access. Keep reusable components and utilities in [shared](src/shared/). For a new API interaction, check the [mock handlers and fixtures](src/mocks/) alongside the feature.

- [Frontend structure](docs/frontend-structure.md) and [development guide](docs/development.md)
- [Learning map integration](docs/metro-map-integration.md)
- [Authentication flows](src/features/auth/README.md) and [admin portal](docs/admin-portal.md)
- [Salary API proposal](docs/salaries-api-contract.md) and [salary walkthrough](docs/salaries-walkthrough.md)
- [Design decisions and screenshots](docs/phases/phase-01-design-decisions.md) and [project phases](docs/phases/README.md)
