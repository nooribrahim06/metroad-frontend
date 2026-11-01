# DevAtlas Frontend

DevAtlas uses **React + Vite + JavaScript** with a feature-first structure. The approved light editorial/metro design is implemented across the homepage, shared components, and Salaries screens. The user authorized Stage 2 alongside the foundation work.

Salary figures are **fictional development examples**, visibly labelled Sample data. No verified survey or backend database has been connected.

## Run locally

1. Use a supported Node.js LTS release compatible with the installed dependencies (22.12+ or 24).
2. Copy `.env.example` to `.env` if you need to change environment values.
3. Run `npm install`.
4. Run `npm run dev` and open the local URL printed by Vite.

Useful commands:

- `npm run dev` — start the development server.
- `npm run build` — create a production build in `dist/`.
- `npm run build:demo` — build an explicitly mocked demo.
- `npm run preview` — inspect the latest build locally.
- `npm run preview:demo` — rebuild and preview with labelled sample data, without requiring a backend. Use this for design reviews; ordinary `npm run build` expects a live API and can produce HTTP 404 errors when no backend is connected.
- `npm run lint` — check JavaScript/JSX for code issues.
- `npm run test` — run component tests.
- `npm run test:watch` — run tests while developing.

Development enables mock responses by default. Ordinary production builds use the live API unless an environment file explicitly enables mocks. See the development guide before switching modes.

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
