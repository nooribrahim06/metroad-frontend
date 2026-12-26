# Frontend architecture

[Documentation](README.md) · [Development setup](development.md)

## Follow a request

Start with `/salaries/backend`. The [router](../src/app/router.jsx) matches `/salaries/:careerSlug`. The page passes the selected track and filters to the salary feature.

1. [Query hooks](../src/features/salaries/hooks.js) supply loading, error, and cached data to the screen.
2. [Salary API functions](../src/features/salaries/analyticsApi.js) build requests and validate responses.
3. The [HTTP client](../src/shared/api/client.js) resolves the base URL, sends the request, and normalizes errors.
4. In live mode, Vite proxies local `/api` requests to the backend. In demo mode, [MSW handlers](../src/mocks/fixture/handlers.js) respond to supported requests using local data.

The [salary walkthrough](salaries-walkthrough.md) explains how to interpret results and missing observations.

## Where code belongs

| Directory | Responsibility |
| --- | --- |
| [app](../src/app/) | Routes, providers, shared layouts, and session boundaries |
| [pages](../src/pages/) | Compose complete screens and pass route parameters into features |
| [features](../src/features/) | Domain-specific components, API calls, query hooks, validation, and tests |
| [shared](../src/shared/) | UI controls, HTTP helpers, and utilities used across features |
| [styles](../src/styles/) | Design tokens, fonts, focus behavior, and global styles |
| [mocks](../src/mocks/) | Browser scenarios, test handlers, and the demo dataset |
| [tests](../src/tests/) | Shared test setup and rendering helpers |
| [public](../public/) | Assets served at fixed URLs, including the train models and mock worker |

Keep feature behavior close to its screen. For example, a salary chart decides what an unavailable observation means. A shared card only renders the supplied label and value. Extract a shared component when a second feature needs the same behavior.

## Route guide

| Area | Entry points |
| --- | --- |
| Discovery | `/`, `/learning-map`, `/jobs`, `/jobs/:jobId` |
| Salary analysis | `/salaries/analytics`, `/salaries/compare`, `/salaries/:careerSlug` |
| Account | `/sign-up`, `/sign-in`, `/profile` |
| Resource review | `/learning-map/submissions`, `/advisor/resources` |
| Administration | `/admin/*` |
| UI development | `/showcase`, `/learning-playground` |

See the [router](../src/app/router.jsx) for redirects and nested routes. Check access with the appropriate [demo account](../src/mocks/README.md#accounts).
