# DevAtlas Frontend

DevAtlas uses **React + Vite + JavaScript** with a feature-first structure. The approved light editorial/metro design is implemented across the homepage, shared components, and Salaries screens. The user authorized Stage 2 alongside the foundation work.

Salary and career analytics pages read their data from the DevAtlas API. The API must be running and connected to its database for those pages to load; the frontend does not fall back to demo data.

## Run locally

1. Use a supported Node.js LTS release compatible with the installed dependencies (22.12+ or 24).
2. Copy `.env.example` to `.env` if you need to change environment values.
3. Run `npm install`.
4. Run `npm run dev` and open the local URL printed by Vite.

Useful commands:

- `npm run dev` — start the development server.
- `npm run build` — create a production build in `dist/`.
- `npm run preview` — inspect the latest build locally.
- `npm run lint` — check JavaScript/JSX for code issues.
- `npm run test` — run component tests.
- `npm run test:watch` — run tests while developing.

Development and production both use API responses. During local development Vite forwards `/api` requests to `http://localhost:3000`; start DevAtlas-api first. MSW fixtures remain available to automated frontend tests only.

## Guest landing page with a real backend

Start the backend with PostgreSQL and Redis available, then run `npm run dev:api`.
This loads `.env.api`, disables mocks, and forwards `/api` to `http://127.0.0.1:3000`.
For a different backend address, set `DEVATLAS_API_PROXY` in `.env.local` before
starting Vite. Keep `VITE_API_BASE_URL=/api` and `VITE_ENABLE_MOCKS=false`.

The guest page reads these public endpoints:

- `GET /api/v1/map?line=<slug>` for station names, descriptions, and links.
  The configured slugs are `frontend`, `backend`, `devops`, and `ml-engineer` (AI / ML).
- `GET /api/v1/insights/filters` for available role identifiers and labels.
- `GET /api/v1/insights/salary-distribution`, `/salary-by-experience`,
  `/salary-trend`, and `/top-technologies` under the same insights prefix.

The backend must contain the published map and survey data. An unpublished line
shows an empty state; an empty or suppressed salary cohort shows `Not available`.
The frontend never substitutes sample stations or salary figures in API mode.
Personal job recommendations remain disabled until their authenticated endpoint
is available; they are not required for guest browsing. Session checking uses
`POST /api/v1/auth/refresh`; a guest without a refresh cookie should receive 401.

Heading motion follows scrolling and stops when scrolling stops. The map and
preview button also animate, with reduced-motion support. For a deployed build,
configure the hosting server to forward `/api` to the backend; Vite's development
proxy does not run in production.

## Screens to try

| Route | Purpose |
| --- | --- |
| `/` | Homepage with an interactive four-career map |
| `/salaries/backend` | Salary, professional experience, sample sizes, and filters |
| `/salaries/frontend`, `/salaries/devops`, `/salaries/ai` | Other career snapshots |
| `/salaries/compare` | Salary chart and exact-value comparison table |
| `/salaries/sources` | Dataset context, definitions, proposed role mapping, limitations |
| `/showcase` | Shared controls and their interactive states |
| `/learning-playground` | Preserved original learning exercise |

Try AI / ML in 2025 to see insufficient data. Change the year, refresh, and use Back to check URL persistence. The only demo geography is Global; no Egyptian salary estimates are implied.

## Documentation

- [Frontend structure](docs/frontend-structure.md)
- [Phase documentation](docs/phases/README.md)
- [Phase 1 scope](docs/phases/phase-01-salaries-demographics.md)
- [Implemented design and preview screenshots](docs/phases/phase-01-design-decisions.md)
- [Local development, API modes, and tests](docs/development.md)
- [Proposed salary API contract for the backend team](docs/salaries-api-contract.md)
- [Arabic walkthrough of the implemented frontend](docs/salaries-walkthrough-ar.md)

## Main rule

Pages compose features, features own business behavior, and shared code contains only genuinely reusable utilities or UI.
