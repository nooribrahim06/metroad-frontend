# Metro Map frontend implementation and handoff

Date: 2026-12-05. References: `DevAtlas_Map_Upcoming_Endpoints_Contract.md`, dated 2026-12-04, and the subsequently supplied OpenAPI source in `message.txt`. The newer OpenAPI supersedes the earlier quiz-grade and learner submission-pagination shapes.

## Latest backend alignment

The supplied OpenAPI documents authenticated quiz submission, own progress, resource submission, own submission pages, and resource decisions. Their frontend adapters are aligned with that document.

- Quiz grades include `passed`, `correctCount`, `questionCount`, and `incorrectQuestionIds`. Results display server-supplied counts and missed questions without calculating correctness from selected options. The older `{ passed }` response remains accepted during rollout; partial or inconsistent grading details are rejected.
- Learner submissions send `page` (starting at 1), `limit`, and an optional `status`. Responses contain `submissions` and `pagination` with `page`, `limit`, `total`, `totalPages`, `hasNextPage`, and `hasPreviousPage`. Loading more appends pages, failures preserve already loaded rows, and changing the status selects a separate query starting at page 1.
- The OpenAPI contains the approve/reject endpoint but **does not contain a GET reviewer queue endpoint**. The existing queue UI and its cursor mock follow the older proposed contract only. They are not verified against the current backend and must be aligned after the backend supplies the queue path, filters, and pagination schema. Do not use the learner's own-submissions endpoint as an advisor queue.
- Authentication responses now document `accessToken` and `user.role`, but no effective `permissions` array. The session bridge still needs the backend's permissions response or an agreed role policy; authorization is not inferred from profile data.
- Recommendations and map/quiz management remain planned frontend integrations from the older contract; they are not documented as available in the newly supplied OpenAPI.

## Delivered frontend behavior

- Public map exploration, search, guided paths, resources, prerequisite graphs, and quiz viewing remain available anonymously.
- `GET /api/v1/map/progress` supplies the verification summary, verified markers, best scores, and the member journey's passed stations. Legacy browser verification flags are discarded. Bookmarks, route selection, and browsing position remain browser preferences.
- Quiz submission sends five question/option pairs with a Bearer token, displays server grading feedback, prevents repeat clicks while pending, and invalidates progress and recommendation queries after both passing and failing submissions. The browser does not grade real quizzes or persist attempts.
- Recommendations come from the API. Stable reason codes map to UI labels; unknown future codes are omitted rather than interpreted as prose. Station-only links open the appropriate guided path, including shared stations. Stations without a line have a detail view.
- Learners can suggest HTTPS resources from a station and track their own pending, approved, and rejected submissions, including reviewer feedback, status filters, and numbered pagination.
- Reviewers have a station-filtered pending queue, approval and rejection controls, required rejection reasons, immediate removal after a decision, and visible conflict feedback when another reviewer has already acted.
- Map administrators can create/edit lines and stations, archive/restore stations, replace/reorder line stops, select direct prerequisites, edit ordered learning outcomes, and reorder approved resources.
- Quiz administrators can load protected drafts, create/edit four-option questions, delete draft questions, and publish complete five-question quizzes. Creation, editing, and publishing controls respect their individual permissions. Correct-answer data is confined to the protected editor.
- Personal and editor query keys include the authenticated user's ID. Changing or clearing a session cancels and removes those caches and remounts account-specific map screens. A protected `401` clears the expired session; a `403` does not sign the user out.
- The mobile routes drawer hides its closed controls from keyboard navigation, traps focus while open, supports Escape, and restores focus when closed.

## Routes

| Route | Purpose | Permission |
| --- | --- | --- |
| `/learning-map` | Public exploration with optional personalized overlays | Public; each personal panel checks its own permission |
| `/learning-map/submissions` | Learner submission list | `RESOURCE_SUBMISSION_VIEW_OWN` |
| `/learning-map/reviews` | Pending review queue | `RESOURCE_REVIEW_QUEUE_VIEW`; decisions additionally require `RESOURCE_REVIEW_DECIDE` |
| `/learning-map/manage` | Map/content/quiz editors | Each section checks the operation's documented permission |

## Authentication integration still required

The checked frontend `main` has no login/session implementation. The newer supplied OpenAPI documents register/login/refresh/logout and OAuth endpoints, but it supplies roles without effective permission names. Wiring that authentication flow and confirming its permission policy remain necessary. The map session bridge does not invent a role-to-permission mapping.

The authentication feature should restore its session at app startup and call:

```js
import { setAuthSession } from './shared/auth/session';

setAuthSession({
  accessToken: loginResponse.accessToken,
  userId: loginResponse.user.userId,
  permissions: loginResponse.permissions,
});

// On logout:
setAuthSession(null);
```

The example demonstrates the map's session interface, **not an agreed login-response schema**. Adapt the actual login response at this boundary. Permissions must come from the authenticated service; do not infer them from the presence of a profile or an editable profile field. The map keeps tokens in memory and never sends user IDs, scores, resource statuses, or reviewer identities in submission bodies. UI permission checks complement backend enforcement.

If a sign-in route exists later, set `VITE_AUTH_SIGN_IN_URL` to that route. Without it, protected features show an access message instead of linking to a nonexistent login page.

## Backend availability and contract details to confirm

The local API checkout still contains the original public map routes and old quiz submission handler. The newer supplied OpenAPI documents the five added/edited workflows above. Live verification needs the updated backend URL or checkout and authentication. The reviewer GET queue, recommendations, and administrative routes remain absent from the new OpenAPI.

Learner and resource-review adapters follow the explicit request/response bodies in the upcoming contract. The administration section gives endpoint summaries without complete request schemas. Its following request bodies are isolated in `src/features/learning-map/adminApi.js` and must be confirmed against the backend OpenAPI before production integration:

| Operation | Frontend request body |
| --- | --- |
| Create/update line | Supplied `title`, `slug`, `colorHex`, `displayOrder`, `preferredLane` |
| Create/update station | Supplied `title`, `slug`, `description`, `kind`, `difficulty`, `gridColumn`, `gridRow`, `estimatedTimeMinutes` |
| Replace line stops | `{ stops: [{ stationId, position, isMandatory }] }` with positions starting at 1 |
| Replace prerequisites | `{ prerequisiteStationIds: [...] }` |
| Replace learning outcomes | `{ learningOutcomes: [{ outcomeNumber, outcomeText }] }` |
| Reorder approved resources | `{ resourceIds: [...] }` |
| Create/update question | `{ questionText, options: [{ optionIndex, optionText }], correctOptionIndex }` |
| Archive/restore/publish/delete question | No request body |

New line and station IDs are expected in the server response. Restore uses an explicit station ID because the contract provides no archived-station listing endpoint. The existing public quiz contract specifies option indexes 1–4 and passing with 4/5 (80%); the frontend retains those rules.

Database migrations, permanent verification, recommendation ranking, transactional review locking, ordering constraints, and audit events remain backend responsibilities. The browser does not claim to implement those server guarantees.

## Local development and automated checks

For manual exploration, run `npm run preview:map` and open `http://127.0.0.1:5179/learning-map`. The development-only preview starts with a sample learner and provides a top bar for switching between Guest, Learner, Advisor, and Administrator. The selected persona survives reloads in that tab; mock map data stays in that browser. This mode always uses local MSW data, including the proposed reviewer queue and management endpoints. Those are previews of workflows awaiting backend confirmation, not proof of live availability. Normal development and production do not enable these personas. Set `DEVATLAS_PREVIEW_PORT` to use a different local port.

Set `VITE_ENABLE_MOCKS=true` for local UI development. Stateful MSW handlers implement the map workflows for testing without changing the real API. Their data is saved only in the mock namespace `devatlas:mock-map:v3`. Real verification never falls back to browser mock data when mocks are disabled.

For manual development only, initialize a mock account from the browser console on the Vite development server:

```js
const { setAuthSession } = await import('/src/shared/auth/session.js');
setAuthSession({
  userId: 'demo-learner',
  accessToken: 'demo-token',
  permissions: [
    'QUIZ_SUBMIT', 'PROGRESS_TRACK_OWN', 'RECOMMENDATION_VIEW_OWN',
    'RESOURCE_SUBMIT', 'RESOURCE_SUBMISSION_VIEW_OWN',
  ],
});
```

Mock tokens are not real credentials and do not authorize access to the real backend. This console example does not create a production account or replace login.

Run the feature tests and normal project checks:

```sh
npm test -- src/features/learning-map --maxWorkers=2
npm run lint
npm run build
```

`scripts/metro-map-smoke.mjs` runs the complete learner → reviewer → administrator browser journey against a development server with mocks. It checks desktop/mobile overflow, server progress after reload, resource approval, five-question quiz publication, and mobile keyboard navigation. It uses a local Playwright installation, or `DEVATLAS_PLAYWRIGHT_MODULE` pointing to an installed Playwright entry point. `DEVATLAS_PREVIEW_URL` selects the server (default `http://127.0.0.1:5177`). Its session injection imports Vite development modules, so run it against the development server, not a production preview.

Screenshots and the machine-readable browser report are in `docs/design/previews/metro-*`.

## Validation notes

- Final feature tests after the new OpenAPI alignment: 60 tests covering existing exploration, authenticated workflows, server quiz feedback, numbered submission pages, error recovery, and management workflows.
- Headless Chrome: learner/reviewer/admin workflows and widths 1440, 390, and 320; server grade feedback, loading 22 submissions across pages, and resetting pagination on status changes also passed. No runtime or browser console errors. Reviewer queues and management checks use the older proposed mocks, not a verified live backend.
- Production build succeeds; Vite reports the existing large application/graph chunks.
- ESLint has no errors; the existing profile avatar cleanup warning remains in `MyProfile.jsx`.
- The full-suite checkpoint passed 91 tests and failed the same two salary tests observed before this work: `shows a recoverable service error and retries` and `shows an honest empty state for a successful empty response`. They intercept the older salary endpoint while the component uses its newer insights flow. Salary behavior was left outside this change.
- A Node/jsdom storage compatibility issue discovered in the baseline run is handled in test setup; profile tests pass with the updated setup.
