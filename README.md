<p align="center">
  <a href="https://metroad.uaenorth.cloudapp.azure.com/">
    <img src="docs/screenshots/metroad.webp" width="100%" alt="Metroad — Find your direction in tech. Pico waves beside a train at sunset.">
  </a>
</p>

<p align="center">
  <strong>Metroad Frontend</strong> · Follow a learning path, explore salary trends, and find jobs that match your skills.
</p>

<p align="center">
  <strong><a href="https://metroad.uaenorth.cloudapp.azure.com/">Open Metroad ↗</a></strong>
  &nbsp; · &nbsp; <a href="#product-tour">Product tour</a>
  &nbsp; · &nbsp; <a href="#quick-start">Quick start</a>
  &nbsp; · &nbsp; <a href="docs/README.md">Developer docs</a>
  &nbsp; · &nbsp; <a href="CONTRIBUTING.md">Contribute</a>
</p>

## Product tour

These screenshots use sample data from the local demo. Select any image to see it at full size.

### 01 · Learning map

Follow the Frontend line from Web Foundations to CSS. Select a station to see what you’ll learn, then open its guide to check prerequisites and try a quiz.

[![The six stops on the Frontend line, with the CSS station selected and its learning goals visible.](docs/screenshots/map.webp)](docs/screenshots/map.webp)

### 02 · Career insights

Compare median salaries across survey years. Check the number of responses and the range earned by the middle 50% of respondents.

[![The 2024–2026 salary trend and distribution, with a sample median of $47,200 from 448 respondents in 2026.](docs/screenshots/analytics.webp)](docs/screenshots/analytics.webp)

### 03 · Jobs board

Select **Docker** to find roles that use it. Compare the required skills, remote work options, and salary ranges before opening a listing.

[![The Docker filter returns four sample jobs. Two remote roles show their skill tags and annual salary ranges.](docs/screenshots/jobs.webp)](docs/screenshots/jobs.webp)

## Quick start

Use Node.js **22.12+ on the 22.x line** or **24.x**, with npm. Run these commands from the frontend repository root to start the demo without a backend.

```sh
npm ci
npm run dev:mock
```

Open the URL printed by Vite. Try `/learning-map`, `/salaries/analytics`, and `/jobs` as a guest. To try a signed-in session, open `/sign-in` and choose a [demo account](src/mocks/README.md#accounts).

> [!NOTE]
> The sample dataset covers selected API endpoints. Use a compatible live API for `/salaries/compare`. The demo shows an error on that page because the comparison response is missing.

## Connect to the API

Start the Metroad API, then run `npm run dev` from this directory. Vite forwards `/api` requests to `http://127.0.0.1:3000` by default. See [local development](docs/development.md) for proxy overrides, environment settings, and deployment.

| Command | Purpose |
| --- | --- |
| `npm run dev:mock` | Explore the app with local fixtures and Mock Service Worker. |
| `npm run dev` | Use the live API with browser mocks disabled. |
| `npm run lint` | Check JavaScript and JSX with ESLint. |
| `npm test` | Run the Vitest suite once. Use `npm run test:watch` while editing. |
| `npm run build` | Create the production bundle in `dist/`. |
| `npm run preview` | Inspect the latest build locally. |

## Inside the frontend

React 19 and React Router handle screens and navigation. TanStack Query manages server data. React Flow and ELK lay out the learning map, Recharts renders salary charts, and Three.js powers the train on the landing page.

| Start here | Find |
| --- | --- |
| [Routes](src/app/router.jsx) and [pages](src/pages/) | How a URL opens a screen |
| [Features](src/features/) | Learning paths, salary analytics, jobs, Pico, and role-specific workspaces |
| [Shared code](src/shared/) and [design tokens](src/styles/tokens.css) | Reusable UI, HTTP requests, and styling |
| [Mock data](src/mocks/README.md) and [test setup](src/tests/setup.js) | Demo accounts, response scenarios, and test behavior |

Explore the [architecture guide](docs/frontend-structure.md), [map integration notes](docs/metro-map-integration.md), and [salary walkthrough](docs/salaries-walkthrough.md).
