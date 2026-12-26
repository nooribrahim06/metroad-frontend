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

Explore a learning path, read a salary chart, and find jobs that fit your skills. These short demos use sample data. Select a demo to open a still image.

### 01 · Learning map

Choose the **Frontend** line and select a station. **Web Foundations** explains how a browser loads a page, **HTML** covers its structure, and **CSS** shows how to adapt it to different screens.

<a href="docs/screenshots/map.webp">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/screenshots/map.webp">
    <img src="docs/screenshots/map.gif" width="100%" alt="Selecting Web Foundations, HTML, and CSS updates the learning goals below the map.">
  </picture>
</a>

Try **Open station** on Web Foundations to see its prerequisites and take the five-question quiz. Four correct answers earn a pass.

### 02 · Career insights

Open **How percentiles work** to interpret the salary range. In the sample distribution, half of the reported salaries fall between **$28,500 and $73,500**. The median is **$47,200**.

<a href="docs/screenshots/analytics.webp">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/screenshots/analytics.webp">
    <img src="docs/screenshots/analytics.gif" width="100%" alt="The salary dashboard explains percentiles, then shows annual medians and response counts for 2024 through 2026.">
  </picture>
</a>

Open **View yearly data** to check the sample behind each point on the chart. The 2026 median draws on 448 responses, compared with 390 in 2024.

### 03 · Jobs board

Start with 21 sample listings. Select **Docker** to see four matches. Add **Git** and the list grows to seven because a listing can match either skill.

<a href="docs/screenshots/jobs.webp">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/screenshots/jobs.webp">
    <img src="docs/screenshots/jobs.gif" width="100%" alt="Selecting Docker and then Git changes the job count from 21 to four to seven. Clear all restores the full list.">
  </picture>
</a>

Check the location on each card. A remote role may still require you to live in a specific country.

### 04 · Pico, your in-app guide

Open **Chat** on the jobs board and choose **How can I find remote jobs?** Pico suggests a skill search and shows where to find the **Remote** filter.

<a href="docs/screenshots/pico.webp">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/screenshots/pico.webp">
    <img src="docs/screenshots/pico.gif" width="100%" alt="Pico opens on the jobs board and recommends selecting Remote under Work mode after searching by skill.">
  </picture>
</a>

### More to explore

| Feature | What you can do |
| --- | --- |
| Compare careers | Pick two career paths to compare median pay, junior openings, remote jobs, and shared skills. This screen requires the live API. |
| Learner workspace | Track station progress, take quizzes, and suggest learning resources for review. |
| Advisor workspace | Review suggested resources and manage learning outcomes and quiz questions. |
| Admin portal | Manage user access and permissions. See the [admin guide](docs/admin-portal.md) for details. |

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
