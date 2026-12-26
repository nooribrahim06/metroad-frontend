<p align="center">
  <a href="https://metroad.uaenorth.cloudapp.azure.com/">
    <img src="public/metroad-share.jpg" width="760" alt="Metroad — Find your direction in tech. Pico waves beside a metro train.">
  </a>
</p>

<h1 align="center">Metroad Frontend</h1>

<p align="center">
  Explore a tech career one station at a time.<br>
  Follow a learning path, check salary trends, and find jobs that use the skills you learn.
</p>

<p align="center">
  <strong><a href="https://metroad.uaenorth.cloudapp.azure.com/">Open Metroad ↗</a></strong>
  &nbsp; · &nbsp; <a href="#product-tour">Product tour</a>
  &nbsp; · &nbsp; <a href="#quick-start">Quick start</a>
  &nbsp; · &nbsp; <a href="docs/README.md">Developer docs</a>
  &nbsp; · &nbsp; <a href="CONTRIBUTING.md">Contribute</a>
</p>

## Product tour

Say you want to become a frontend developer. Open the learning map to see how HTML connects to CSS and JavaScript. Then use Career Insights to explore pay by experience and location, and search the jobs board for roles that mention JavaScript.

| Learning map | Career insights | Jobs board |
| :--- | :--- | :--- |
| [![Learning map with the Frontend Developer line and its stations](docs/screenshots/map.jpg)](docs/screenshots/map.jpg) | [![Salary trends, survey filters and a distribution chart](docs/screenshots/analytics.jpg)](docs/screenshots/analytics.jpg) | [![Job listings with filters for skills, location and work mode](docs/screenshots/jobs.jpg)](docs/screenshots/jobs.jpg) |
| Search for a station, explore prerequisites, and open learning resources. | Filter by year, country, role, and technology. Check sample sizes alongside salary figures. | Search by keyword, narrow the results by skill or work mode, and open a job description. |

*Select a screenshot to enlarge it. These previews use sample data.*

## Quick start

Use Node.js **22.12+ on the 22.x line** or **24.x**, with npm. The local demo includes its own data and runs without a backend.

```sh
git clone https://github.com/nooribrahim06/metroad-frontend.git
cd metroad-frontend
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
