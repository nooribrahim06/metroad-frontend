# Frontend mock development

Run `npm run dev:mock`. Vite uses `.env.mock`, enables MSW and loads the supplied dataset from `fixture/DevAtlas_Frontend_Mock_Data2.json`. No backend is needed. `npm run dev` and `npm run dev:api` use `.env.api` with mocks disabled; `npm run build` uses the normal production configuration.

The imported JSON and `fixture/SOURCE_README.md` are unchanged copies of the provided files. The guide refers to an older JSON filename; this project imports `DevAtlas_Frontend_Mock_Data2.json`.

## Accounts

| Role | Email | Password |
| --- | --- | --- |
| Learner | nour.learner@devatlas.test | DevAtlas123 |
| Advisor | advisor@devatlas.test | AdvisorAtlas123 |
| Administrator | admin@devatlas.test | AdminAtlas123 |

Open `/sign-in` and use these accounts. Login, refresh and logout go through the mocked API, including the map session and role permissions. A refresh restores the current tab's fixture session. Invalid credentials return the supplied error. Administrator and advisor login responses reuse the supplied login shape with the actor's ID, email and role. Their sample profile is the supplied learner profile snapshot.

## Named scenarios

The **Mock scenarios** control appears in development. Choose an endpoint and one of its named scenarios or shared errors, then select **Apply and reload**. Selections and fixture sessions are stored only in the current tab's session storage. **Reset mocks and sign out** clears them. Refreshing a page retains the selected scenario.

Defaults use the first named scenario for each endpoint. Public browsing starts signed out. A newly registered account starts without a profile. Create, update and delete profile actions advance the local profile to the returned fixture snapshot. Form values do not rewrite the supplied responses; use `requestExamples` to reproduce their expected values. Explicit scenario selection overrides the automatic profile snapshot.

The fixture has 29 supplied endpoints, a six-station Frontend map, a Web Foundations quiz and prerequisites, and HTTP resource submission. Open `/learning-map?path=frontend&station=web-fundamentals` for the complete station example. Use the learner for `/learning-map/submissions`. Advisors review and manage content in `/advisor`; the old `/learning-map/reviews` URL redirects to `/advisor/resources`. Advisor workspace data is served by its separate stateful frontend mocks.

Salary charts use the supplied analytics snapshots. Changing filters does not recalculate the fixed responses. The populated distribution has median USD 47,200; `suppressed` keeps salary values null, and top technologies also has an `empty` scenario.

Map management is disabled for this dataset. `fixture/dashboardScenarios.js` adds clearly separated frontend-only station and job recommendation scenarios; the original supplied JSON remains unchanged. The station fixture uses the existing recommendation client contract. `/api/v1/job-recommendations` is a development-only mock URL, not a confirmed backend endpoint. The live job integration stays disabled unless `VITE_JOB_RECOMMENDATIONS_ENABLED=true` and a confirmed `VITE_JOB_RECOMMENDATIONS_PATH` are configured. Requests to endpoints absent from it return `MOCK_SCENARIO_NOT_AVAILABLE` (501), rather than fetching the backend or falling back to the old seed mocks. Other station quiz/prerequisite datasets are not supplied. OAuth redirects are not supplied; use email/password. Signed avatar upload is intercepted locally and returns a placeholder; fixture credentials are never sent to Cloudinary.

## Other modes and verification

`npm run preview:map` retains the older full-map sandbox for existing map-specific development. It is separate from the supplied fixture mode used by `npm run dev:mock`.

Automated feature tests retain their isolated feature fixtures. `fixture/fixture.test.js` installs the supplied dataset handlers explicitly and verifies map data, auth/roles, restoration, onboarding, upload, quizzes, review pagination, analytics and shared errors. Run `npm test`, `npm run lint`, and `npm run build`.


## Landing pages and recommendation integration

The guest homepage provides a career selector, an API-backed map preview, an introductory activity, public salary insights, and account actions that preserve the selected path/station through onboarding. Unsupported map previews show an explicit unavailable state.

Signed users see My journey with authoritative global progress, the station returned by the recommendation service, and signed-only career recommendations. Last-opened station navigation is stored separately from quiz verification and personalized station suggestions. Browser journey preferences are keyed by account identity when authenticated.

The job card and its accessible details dialog support the proposed `career_role` and `job_vacancy` models. The current mock is explicitly a sample career role, without an invented employer or application link. `jobRecommendationsApi.js` owns validation and the future response adapter; UI components do not import mock data. To connect the future backend, agree its response model and configure the two job recommendation environment variables documented in `.env.example`.

The station and job scenario selectors include ready, empty/insufficient-profile and error states. Original fixture bytes are preserved. Production job recommendations remain unavailable until explicitly configured. Run `scripts/landing-smoke.mjs` against `npm run dev:mock` for registration continuity, privacy, keyboard, and desktop/mobile checks; provide `DEVATLAS_PLAYWRIGHT_MODULE` when Playwright is installed outside the project.
