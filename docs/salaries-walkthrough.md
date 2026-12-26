# How the salary pages work

Start with `npm run dev:mock` to explore the pages using sample data. Use `npm run dev` to connect to the live API. Both modes use the same page components.

## Design and shared components

[Design tokens](../src/styles/tokens.css) define colors, typography, spacing, button sizes, and motion timing. [Global styles](../src/styles/global.css) load local fonts and handle keyboard focus and reduced motion.

[Shared components](../src/shared/components/) include Button, Select, and StatCard. A StatCard receives a label and value through props. The salary feature supplies the data, so the card can display other metrics without knowing how to fetch them.

## Routing and layout

The [router](../src/app/router.jsx) maps `/salaries/backend` to CareerInsightsPage. The page reads the career slug from the URL and passes it to the salary feature. [AppLayout](../src/app/layouts/AppLayout.jsx) keeps navigation and the footer in place while React Router renders the current page in its Outlet.

## Reading the results

- Open `/salaries/backend` to review annual compensation, professional experience, and the number of respondents. The median is the middle value in a sorted sample. Average experience describes respondents and does not set a job requirement.
- Open `/salaries/compare` to compare tracks using the same year and geography. Check the table for exact values and review the data source and sample sizes before drawing conclusions.
- Open `/showcase` to examine shared components, loading states, and errors.

## From a page to a response

1. The page selects a career and filters.
2. [Query hooks](../src/features/salaries/hooks.js) use TanStack Query to track loading, errors, and cached results.
3. The [salary API module](../src/features/salaries/analyticsApi.js) selects endpoints and checks response shapes.
4. The [HTTP client](../src/shared/api/client.js) sends requests and handles network errors consistently.

In mock mode, [Mock Service Worker](../src/mocks/README.md) intercepts requests and returns sample responses. In live mode, check the available survey years and geographic coverage against the server responses. The [salary API proposal](salaries-api-contract.md) documents the intended contract.

## Filters and navigation

Try `/salaries/backend?year=2025`. Storing the year in the URL lets you share the view, reload it, and return to an earlier selection with Back. If the requested year is unavailable, check the year actually displayed before comparing results.

## Verification

Run these commands from the frontend directory.

```sh
npm run lint
npm test
npm run build
npm run preview
```

Check the filters with a keyboard and test both mobile and desktop layouts. Exercise retry and empty states. Missing salary data should remain unavailable instead of appearing as zero.

The original [learning exercise](../src/pages/LearningPlaygroundPage.jsx) is available at `/learning-playground`.
