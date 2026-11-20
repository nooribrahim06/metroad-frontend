# Salaries API contract — frontend proposal

This is the contract implemented by the frontend and its MSW handlers. It is a proposal for backend coordination, not confirmation of an existing server or imported survey. All current fixtures are fictional.

Base URL: `VITE_API_BASE_URL`, default `/api`. Requests use GET and accept JSON. No authentication contract has been supplied. React calls the server; it never connects directly to PostgreSQL.

## Salary & Career Analytics filter options

`GET /v1/insights/filters`

This endpoint supplies the options for the analytics and career comparison dropdowns:

```json
{
  "years": [2024, 2025, 2026],
  "countries": [{ "code": "EGY", "name": "Egypt" }],
  "roles": [{ "slug": "backend", "name": "Backend Developer" }],
  "technologies": [{ "id": 47, "name": "Python" }],
  "orgSizes": [{ "id": 3, "label": "20-99 employees" }]
}
```

Each dropdown is single-select and includes an “All” choice. The frontend displays names/labels and sends the selected year, country code, role slug, technology ID, or organization-size ID to the analytics endpoints. Selecting “All” omits that query parameter. The endpoint example is illustrative; the backend response is the source of available choices. The older `/careers/insights/filters` contract below belongs to the legacy career overview and is separate.

## Supported filters

`GET /careers/insights/filters`

```json
{
  "years": [2026, 2025],
  "geographies": [{ "value": "GLOBAL", "label": "Global" }],
  "defaults": { "year": 2026, "geography": "GLOBAL" }
}
```

Only genuinely supported combinations should be advertised. This first contract assumes the listed geographies work for every advertised year. If availability varies by year, agree a dependent-filter contract before adding those groups. Empty arrays produce the no-datasets state. Unsupported URL selections fall back to an available selection with a visible explanation.

## Career observations

`GET /careers/insights?year=2026&geography=GLOBAL`

Example response, with one illustrative row for brevity:

```json
{
  "isDemo": true,
  "surveyYear": 2026,
  "geography": "GLOBAL",
  "geographyLabel": "Global",
  "currency": "USD",
  "salaryPeriod": "ANNUAL",
  "importedAt": null,
  "source": {
    "name": "DevAtlas illustrative dataset",
    "url": null,
    "note": "Fictional development examples."
  },
  "observations": [{
    "careerSlug": "backend",
    "status": "AVAILABLE",
    "medianSalaryUsd": 84000,
    "meanProfessionalYears": 12.4,
    "respondentCount": 1200,
    "salaryRespondentCount": 1200,
    "experienceRespondentCount": 1200,
    "reason": null
  }]
}
```

- Career slugs: `backend`, `frontend`, `devops`, `ai`; at most one observation per slug.
- Status: `AVAILABLE`, `INSUFFICIENT_DATA`, or `UNAVAILABLE`.
- Metrics: nonnegative finite numbers or explicit `null`. Respondent counts should be whole numbers. Omitted values are not silently coerced to zero.
- Unavailable/insufficient salary values are excluded from chart bars and identified in the table. Missing career rows also show Unavailable. An empty observations array produces an empty state.
- Salary is **median annual compensation in USD**. Experience is **mean years of professional experience**, describing respondents rather than entry requirements.
- Keep metric-specific sample counts distinct. Do not average group medians to manufacture an overall median.
- Response year and geography must match the request. Other currencies/periods require an explicit frontend change; they must never inherit the USD/year label.
- `source.url`: HTTPS URL to the exact source table/dataset for real observations; `null` is valid for demo data. `importedAt`: ISO timestamp or `null`.
- Real data requires `isDemo: false` and verified source attribution. Changing this flag alone does not make fictional values verified.
- Role mappings on the Sources page remain proposed until confirmed with the dataset. Licensing and exact source attribution need the data team's confirmation before live release.

## Failures and cancellation

Use non-2xx HTTP status codes for failures, with JSON such as `{ "message": "Unsupported geography" }`. Mock handlers return 400 for unsupported selections. The shared client normalizes HTTP errors, network errors, malformed responses, and cancelled requests.

TanStack Query caches by year/geography and passes an AbortSignal to fetch. Transient failures retry once in the app; the error screen has an explicit retry action. There is no fallback from a failing live API to fictional figures.

## Connecting the real server

Set these values locally and restart Vite:

```env
VITE_API_BASE_URL=http://localhost:3000/api
VITE_ENABLE_MOCKS=false
```

The server must allow the frontend origin through CORS. Verify its contract, source metadata, role mapping, sample thresholds, and filter scope before presenting real observations.
