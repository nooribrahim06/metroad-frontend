# DevAtlas Frontend Mock Data Guide

Use `DevAtlas_Frontend_Mock_Data.json` to develop and verify the DevAtlas frontend before every backend workflow is available in the development environment. The file contains request examples, successful responses, alternative UI states, and shared errors that follow the currently implemented API contract.

The fixture is frontend test data only. It is not a database seed, and its tokens, Cloudinary credentials, and signatures cannot access real services.

## Files

- [`DevAtlas_Frontend_Mock_Data.json`](./DevAtlas_Frontend_Mock_Data.json) contains the mock accounts, request bodies, route responses, and shared errors.
- [`openapi-site/openapi.json`](../openapi-site/openapi.json) remains the source of truth for endpoint schemas and validation rules.

If the README and the OpenAPI document disagree, follow the OpenAPI document and notify the backend team so the fixture can be updated.

## Quick start

1. Import the JSON file into the frontend mock layer.
2. Match the incoming HTTP method and URL to a key under `routes`.
3. Select the named scenario required by the page or test.
4. Return its `status` and `body` without changing the response shape.
5. Use `sharedErrors` for authentication, authorization, validation, missing-resource, rate-limit, and server-error states.

Example lookup:

```ts
import mockData from "./DevAtlas_Frontend_Mock_Data.json";

const scenario =
  mockData.routes["GET /api/v1/map/progress"].mixedProgress;

return HttpResponse.json(scenario.body, {
  status: scenario.status,
});
```

For a `204 No Content` response, return no JSON body:

```ts
const scenario =
  mockData.routes["DELETE /api/v1/users/me/profile"].deleted;

return new HttpResponse(null, { status: scenario.status });
```

## Top-level structure

```text
_meta
├── fixture version and usage notes
actors
├── learner
├── administrator
└── advisor
requestExamples
├── request bodies sent by the frontend
routes
├── endpoint keys
│   └── named response scenarios
sharedErrors
└── reusable API error responses
```

### `_meta`

This section identifies the fixture version and records important limitations. Read its `notes` before connecting the data to a mock server.

### `actors`

This section provides stable identities and mock credentials. IDs are reused across responses so the frontend can join authentication, profile, progress, submissions, and review data consistently.

### `requestExamples`

These are valid request bodies for forms and mutation endpoints. They show what the frontend sends, not what it receives.

### `routes`

Each route key contains one or more named scenarios:

```json
{
  "GET /api/v1/map/progress": {
    "mixedProgress": {
      "status": 200,
      "body": {}
    },
    "noProgress": {
      "status": 200,
      "body": {}
    }
  }
}
```

The scenario name is a frontend testing label. It is not returned by the API.

### `sharedErrors`

These errors use the common DevAtlas response envelope:

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable message.",
    "details": []
  }
}
```

`details` is included only when the backend has structured information to return.

## Test accounts

| Actor | Email | Password | Role | Primary use |
| --- | --- | --- | --- | --- |
| Learner | `nour.learner@devatlas.test` | `DevAtlas123` | `learner` | Profile, map progress, quizzes, and resource submission |
| Administrator | `admin@devatlas.test` | `AdminAtlas123` | `administrator` | Role assignment and privileged UI |
| Advisor | `advisor@devatlas.test` | `AdvisorAtlas123` | `advisor` | Resource review and approval or rejection |

These credentials exist only in the JSON fixture. Do not expect them to work against the real API or development database.

The learner identity is reused throughout the data:

```text
userId:    11111111-1111-4111-8111-111111111111
profileId: aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa
```

## Authentication data

The authentication responses match the backend controller behavior:

- The response body contains `accessToken` and `user`.
- The refresh token is not in the JSON response body.
- The real backend stores the refresh token in an HttpOnly cookie.
- `providers` can contain more than one identity provider for the same user.
- `hasProfile` controls whether the frontend should start onboarding.

Available states include:

- Newly registered learner without a profile.
- Successful login with an existing profile.
- Successful access-token refresh.
- Invalid credentials.
- Temporarily locked account with `retryAfterSeconds`.
- Current-session logout.
- Logout from all sessions.
- Authenticated `/auth/me` response.

The mock access tokens are intentionally invalid JWT strings. A mock handler should accept them as fixture values; a real backend will reject them.

OAuth start and callback routes are not represented because they return browser redirects rather than JSON response bodies.

## Profile and onboarding data

The profile fixture provides two primary states:

- `profilePresent` contains a completed learner profile.
- `onboardingRequired` returns `{ "profile": null }`.

Important rules reflected by the fixture:

- `fullName` is required.
- Country and career roles use database-backed options.
- The real career-role IDs `5` and `28` represent Backend and Frontend in the current seed data.
- `experienceLevel` is derived by the backend from `yearsOfExperience`.
- Optional text and URL fields can be `null`.
- The frontend sends `avatarUpload`; the backend returns `avatarUrl`.
- The user cannot submit an arbitrary avatar URL.

Profile deletion requires the current password. A successful delete returns `204 No Content`, so the frontend must not attempt to parse JSON from that response.

Profile deletion removes the profile and Cloudinary avatar. It does not delete the user account, role, sessions, identities, or map progress.

## Avatar upload data

The avatar authorization response represents the first step of direct browser-to-Cloudinary upload:

1. The frontend requests `/api/v1/uploads/avatar/signature`.
2. The backend returns `uploadUrl`, public Cloudinary information, signed parameters, and expiry time.
3. The frontend sends the file and parameters directly to Cloudinary.
4. Cloudinary returns `public_id`, `version`, and `signature`.
5. The frontend sends that proof as `avatarUpload` in the profile request.

The fixture Cloudinary URL, API key, and signature are non-functional. Do not send a real upload using them.

## Map data

The map fixture uses the actual seed identifiers and values for a representative part of the Frontend line. It deliberately contains six stations instead of the complete production map so frontend tests remain readable.

Included station kinds:

- `start`: `frontend-start`
- `station`: `web-fundamentals`, `html`, and `css`
- `interchange`: `git` and `http-web`

The interchange stations contain multiple `lineIds`, which allows the frontend to test transfer-station rendering even though the response is filtered to the Frontend line.

The map response separates:

- `lines`, which define drawing order, color, lane, career roles, and ordered stops.
- `stations`, which provide the station content referenced by those stops.
- `meta`, which provides response counts and the active line filter.

`topologicalRank` is nullable and is represented as `null` in this fixture.

The filtered fixture is internally consistent: every line stop resolves to a station in the same response, and `meta` counts match the included arrays.

## Learner progress

The main learner has deliberately mixed progress:

| Station | Score | Verified | Purpose |
| --- | ---: | --- | --- |
| Web Foundations | 100 | Yes | Perfect-score UI |
| Git | 80 | Yes | Exact passing-threshold UI |
| HTTP and the Web | 60 | No | Failed-attempt UI |
| HTML | 80 | Yes | Additional completed station |
| CSS | No progress row | No | Untouched-station UI |

The progress response includes only stations for which the user has submitted a quiz. A station missing from `stations` should be treated as untouched, not as an API error.

The summary represents all quiz-eligible stations:

```text
totalQuizStations:   76
verifiedStations:     3
verificationPercent:  3.95
```

The file also includes a `noProgress` scenario for a newly onboarded learner.

## Station details and prerequisites

The Web Foundations station-detail response contains:

- Station display fields.
- Its Frontend-line membership and position.
- Learning outcomes.
- Approved learning resources.
- Quiz availability and passing requirements.

The prerequisite-map scenario contains a two-node graph:

```text
Frontend Career Start → Web Foundations
```

For every prerequisite edge:

- `source` is the prerequisite station.
- `target` is the dependent station.
- `level` controls the node's depth in the returned subgraph.
- `isTarget` identifies the station requested in the URL.

## Quiz data

The quiz fixture uses the five real Web Foundations questions and their four options.

The public quiz response intentionally does not contain:

- `isCorrect`
- `is_true`
- Correct option indices

Correctness remains private on the backend.

Two submission scenarios are included:

- `passed` returns five correct answers and an empty `incorrectQuestionIds` array.
- `failed` returns two correct answers and the three incorrect question IDs.

Both passing and failing quiz submissions return HTTP `200`. The frontend determines the result from `passed`; it should not treat a failed quiz as an HTTP error.

The backend persists the best score. Passing requires at least four correct answers out of five, equivalent to 80 percent.

## Resource submissions and review

The learner resource data covers every lifecycle status:

- `pending`: waiting for advisor or administrator review.
- `approved`: accepted and eligible to appear in the station's public resources.
- `rejected`: includes a rejection reason.

The resource endpoints include:

- Creating a submission.
- Listing the current user's submissions.
- Rendering an empty submission list.
- Displaying the reviewer queue.
- Approving a submission.
- Rejecting a submission with a reason.

Pagination always uses this shape:

```json
{
  "page": 1,
  "limit": 20,
  "total": 3,
  "totalPages": 1,
  "hasNextPage": false,
  "hasPreviousPage": false
}
```

An approved decision has a positive `displayOrder`. A rejected decision has `displayOrder: null` and a non-null `rejectionReason`.

The learner can view and submit resources. Only an advisor or administrator can access the review queue and make review decisions.

## Analytics data

The analytics fixture includes:

- Filter values for years, countries, roles, technologies, and organization sizes.
- Salary distribution percentiles.
- Salary by experience bracket.
- Salary trend by survey year.
- Ranked technologies.
- Suppressed salary results.
- An empty technology cohort.

All salary values use:

```json
{
  "currency": "USD",
  "period": "year"
}
```

When a cohort has fewer than the minimum allowed responses, `suppressed` is `true` and its salary values are `null`. The frontend must not interpret `null` as zero or draw a zero-value salary bar.

For technology rankings:

- `cohortSize` is the total filtered cohort.
- `respondents` is the number who selected that technology.
- `denominator` is the relevant answered population.
- `percentage` is based on `respondents / denominator`, not the entire cohort.

The numeric values are realistic mock values that satisfy the response schema; they are not intended to reproduce a specific production query result.

## Role assignment data

The administrator role-assignment response includes two valid outcomes:

- `changed: true` means the user's role was updated.
- `changed: false` means the user already had the requested role.

The role-assignment UI should not treat `changed: false` as an error. Both cases return HTTP `200`.

DevAtlas roles are disjoint. A user has exactly one of:

```text
learner
advisor
recruiter
administrator
```

## Error handling

The `sharedErrors` section covers the main page-level error states:

| Scenario | Status | Code |
| --- | ---: | --- |
| Missing authentication | 401 | `UNAUTHORIZED` |
| Invalid or expired access token | 401 | `INVALID_ACCESS_TOKEN` |
| Insufficient permission | 403 | `FORBIDDEN` |
| Invalid input | 400 | `VALIDATION_ERROR` |
| Missing station | 404 | `STATION_NOT_FOUND` |
| Station without a quiz | 404 | `QUIZ_NOT_FOUND` |
| Duplicate resource URL | 409 | `RESOURCE_ALREADY_SUBMITTED` |
| Global rate limit reached | 429 | `RATE_LIMIT_EXCEEDED` |
| Unexpected backend failure | 500 | `INTERNAL_SERVER_ERROR` |

Frontend code should branch on `error.code`, not by comparing the human-readable message.

Validation errors can include a `details` array. Each entry contains a request path and a field-specific message suitable for form error mapping.

## Scenario selection

Mutation scenarios are independent snapshots. For example, the file contains both approved and rejected responses for the same resource ID. They are alternative outcomes and cannot both describe the database at the same moment.

Select scenarios explicitly in the mock-server configuration:

```ts
const activeScenarios = {
  profile: "profilePresent",
  progress: "mixedProgress",
  quizSubmission: "failed",
  salaryDistribution: "populated",
};
```

Avoid selecting scenarios based on array position. Scenario names are more stable and explain the state being tested.

## Example MSW handlers

```ts
import { http, HttpResponse } from "msw";
import mockData from "./DevAtlas_Frontend_Mock_Data.json";

const routes = mockData.routes;

export const handlers = [
  http.get("/api/v1/auth/me", () => {
    const mock = routes["GET /api/v1/auth/me"].authenticatedLearner;
    return HttpResponse.json(mock.body, { status: mock.status });
  }),

  http.get("/api/v1/map/progress", () => {
    const mock = routes["GET /api/v1/map/progress"].mixedProgress;
    return HttpResponse.json(mock.body, { status: mock.status });
  }),

  http.post(
    "/api/v1/map/stations/web-fundamentals/quiz/submit",
    () => {
      const scenario = "failed";
      const mock =
        routes[
          "POST /api/v1/map/stations/web-fundamentals/quiz/submit"
        ][scenario];

      return HttpResponse.json(mock.body, { status: mock.status });
    },
  ),
];
```

For deterministic component tests, choose the scenario directly instead of recalculating backend behavior inside the handler.

## What the fixture does not provide

The fixture intentionally excludes:

- A recommendations response, because that endpoint is not implemented.
- Functional JWTs or refresh cookies.
- Functional Cloudinary credentials.
- Real OAuth redirects or provider pages.
- The complete 91-station map dataset.
- Live database mutation between scenarios.
- Production analytics results.

Use the existing map seed files when a test specifically requires every station or every map edge.

## Frontend verification checklist

Before integrating with the real API, verify that the frontend can:

- Redirect a user without a profile to onboarding.
- Restore an authenticated session using `/auth/me` and refresh.
- Render nullable profile fields safely.
- Upload an avatar through the signed-upload sequence.
- Handle `204 No Content` without parsing JSON.
- Draw normal, start, and interchange stations.
- Merge progress into map stations by `stationId`.
- Distinguish verified, failed, and untouched stations.
- Render the prerequisite graph with the correct edge direction.
- Display five quiz questions without expecting answer flags.
- Handle both passing and failing quiz results returned with HTTP `200`.
- Display pending, approved, and rejected resource states.
- Render empty and populated paginated lists.
- Hide reviewer actions from learners.
- Hide suppressed salary values instead of treating them as zero.
- Render empty analytics results.
- Handle `changed: false` role assignment as a successful no-op.
- Map field errors from `error.details`.
- Show suitable UI for `401`, `403`, `404`, `409`, `423`, `429`, `500`, and `502` responses.

## Keeping the fixture current

Update the fixture whenever any of these change:

- Endpoint path or HTTP method.
- Response envelope or required field.
- Enum value.
- Seed identifier used by the fixture.
- Authorization rule that affects frontend visibility.
- Quiz passing rule.
- Profile validation or avatar workflow.

After an update:

1. Parse the JSON to confirm valid syntax.
2. Compare affected responses with the OpenAPI schema.
3. Check that repeated actor, profile, station, resource, and question IDs still match.
4. Confirm public quiz responses contain no correctness flags.
5. Confirm summary counts agree with their arrays.
6. Test at least one success, empty, validation-error, authorization-error, and server-error state.

