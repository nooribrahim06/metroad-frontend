<p align="center">
  <a href="https://metroad.uaenorth.cloudapp.azure.com/">
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcset="docs/product/assets/night-line.webp">
      <img src="docs/product/assets/night-ride.webp" width="100%" alt="Metroad — Find your direction in tech. Pico misses the night train, finds your ticket and offers three stops to learn skills, compare pay or find jobs.">
    </picture>
  </a>
</p>

<p align="center">
  <strong><a href="https://metroad.uaenorth.cloudapp.azure.com/">Explore Metroad ↗</a></strong>
  &nbsp; · &nbsp; <a href="docs/product/README.md">Full product catalog</a>
  &nbsp; · &nbsp; <a href="#quick-start">Quick start</a>
  &nbsp; · &nbsp; <a href="https://metroad-pico-express.ampleanchovy512.chatgpt.site/">Play with Pico</a>
</p>

**Metroad maps tech careers like metro lines.** Follow a route to learn new skills, compare salaries and find jobs that use what you know.

![Metroad home with its interactive train on desktop and mobile](docs/product/assets/arrival.webp)

## Product tour

<p align="center">
  <a href="docs/product/README.md#first-ride"><img width="168" src="docs/product/assets/stop-1.webp" alt="Home"></a> <a href="docs/product/README.md#learning-map"><img width="168" src="docs/product/assets/stop-2.webp" alt="Learning map"></a> <a href="docs/product/README.md#career-insights"><img width="168" src="docs/product/assets/stop-3.webp" alt="Salary insights"></a> <a href="docs/product/README.md#compare-careers"><img width="168" src="docs/product/assets/stop-4.webp" alt="Compare"></a><br>
  <a href="docs/product/README.md#job-board"><img width="168" src="docs/product/assets/stop-5.webp" alt="Job board"></a> <a href="docs/product/README.md#pico"><img width="168" src="docs/product/assets/stop-6.webp" alt="Ask Pico"></a> <a href="docs/product/README.md#profile-and-progress"><img width="168" src="docs/product/assets/stop-7.webp" alt="My profile"></a> <a href="docs/product/README.md#mobile"><img width="168" src="docs/product/assets/stop-8.webp" alt="Mobile"></a>
</p>

<p align="center"><sub><a href="docs/product/README.md#account-access">Account access</a> &nbsp; · &nbsp; <a href="docs/product/README.md#advisor-workspace">Advisors</a> &nbsp; · &nbsp; <a href="docs/product/README.md#administration">Administration</a></sub></p>

### The lost ticket

**[Play the interactive story](https://metroad-pico-express.ampleanchovy512.chatgpt.site/)** · [Offline HTML file](public/pico-express.html)

Pick a lead, help Pico catch the train and punch your ticket.

Or try the case here. The title is missing. **Where do you look for Python?**

<details>
<summary>Check Pico’s bag</summary>

“You rang?” Pip pokes his head out. Right python, wrong kind. Try the Skills filter.

[Meet Pico](docs/product/README.md#pico)

</details>

<details>
<summary>Search the job board by skill</summary>

In the product tour, **Python** narrows 135,553 listings to **15,352**. Flip the ticket over. It says *SQL, JavaScript, turn leads into sales*. Which role fits?

<details>
<summary>Reveal the destination</summary>

**GTM Engineer (Sales Ops).** The posting mentions Python, SQL and JavaScript. Search for “Python developer” in the title and you could miss it.

[Read the job posting](docs/product/README.md#check-the-fine-print) · [Ask Pico about similar roles](docs/product/README.md#pico)

</details>

</details>

## Quick start

[Developer documentation](docs/README.md) · [Contributing](CONTRIBUTING.md)

<details>
<summary>Run Metroad locally, connect the API and explore the frontend</summary>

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

</details>
