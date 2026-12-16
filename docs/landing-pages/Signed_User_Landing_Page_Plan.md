# DevAtlas Signed User Landing Page Plan

Status: Product and frontend implementation plan. This document specifies intended behavior and separates existing integrations from proposed contracts.

Companion document: [Guest Landing Page Plan](./Guest_Landing_Page_Plan.md).

## 1. Purpose

The signed-user landing page is **My journey**. It helps an authenticated user understand their progress, resume learning, discover the station recommended by the backend, and view a recommended job.

The page should answer:

1. What have I completed?
2. Where did I stop?
3. Which station is recommended for me?
4. Which job or career direction is recommended for me?
5. What should I do next?

**Recommended job is available only to signed-in users.** It must not appear in the guest landing page or an anonymously accessible personal-home preview.

## 2. User States and Main Action

| User state | Main content | Main action |
| --- | --- | --- |
| Session is being checked | Neutral loading state | None until identity is known |
| Signed in, profile loading | Dashboard skeleton | None until profile state is known |
| Signed in, profile request failed | Recoverable profile error | Retry |
| Signed in, profile missing | Welcome and a concise explanation of profile setup | Complete your profile |
| Profile exists, no path selected | Career choices; relevant interests can be highlighted | Start my journey |
| Path selected, no verified progress | Path introduction, first available station, and genuine zero-progress state | Start learning |
| Path selected, progress exists | Progress, last opened station, and personal recommendations | Continue learning |
| Selected path completed | Completion summary and other available paths | Explore another path |
| Session expired | Remove personal data and apply guest behavior | Sign in |

Do not treat a failed progress request as zero progress. Do not classify a missing profile as a signed-out session.

Completion of one selected path is different from completion of the entire map. Only show a completion state when the relevant station coverage and progress data establish it.

## 3. Default Dashboard Order

1. Header and account navigation.
2. Welcome and continue-learning action.
3. Your progress.
4. Recommended station.
5. Recommended job.
6. Current learning path and station states.
7. My resource submissions, where permitted.
8. Explore other paths and public career insights.
9. Footer.

On mobile, retain this reading order and use a single column. On desktop, progress and recommendation cards may share a row where readability allows.

Users who still need a profile or path should see the relevant onboarding action first. Sections requiring unavailable personal context should show an appropriate setup state rather than invented recommendations.

## 4. Header and Welcome

Header content: logo, My journey, Learning map, Career insights, Compare careers, and account menu with Profile and Log out.

Welcome content:

- A greeting using the user's available display name.
- Current career path, when selected.
- A short status statement based on actual data.
- One prominent action appropriate to the current user state.

**Continue learning** opens the most recently opened valid station for the selected path. A last-opened station is a navigation convenience; it is not proof of completion or a backend recommendation.

If the previous station was removed or is not in the active dataset, offer the current map or an available starting station instead of a broken destination.

## 5. Your Progress

### Visible content

- Overall verification percentage.
- Number of verified stations and total quiz-eligible stations.
- Progress bar with an accessible text equivalent.
- Selected-path progress, only when full path coverage and quiz eligibility are known.
- An action to view the learning map.

Example wording based on the supplied progress fixture:

> 3 of 76 quiz stations verified · 3.95%

### Data rules

- Use backend progress as the source of truth for verified stations and quiz scores.
- Reading resources, opening stations, bookmarking, and local demonstrations do not increase verified progress.
- Merge station progress into the map by `stationId`.
- A station absent from a successful progress response is untouched, rather than an API failure.
- Distinguish verified, attempted but not passed, untouched, and no-quiz stations.
- Use the API's overall summary. Do not recalculate global progress from the six-station fixture map.
- Calculate a path percentage only when the complete quiz-eligible station set for that path is available. Otherwise omit that percentage and show known station states.
- If there are no quiz-eligible stations, show an explanatory state rather than dividing by zero or claiming completion.
- After a quiz submission, refresh progress; do not assume a failed attempt erases earlier verified progress.

### States

| State | Presentation |
| --- | --- |
| Loading | Progress skeleton |
| Successful response with no attempts | Zero-progress state and Start learning action |
| Partial progress | Counts, percentage, and station states |
| Path complete | Path-specific completion message if supported by complete coverage |
| Request failed | Error and Retry; do not display a fabricated 0% |

## 6. Recommended Station

### Product behavior

The backend supplies the recommended station. The frontend displays that recommendation; it must not silently replace it with the next station in map order or the last station the user visited.

Show the highest-priority item first. If multiple recommendations are available, show a small secondary list without competing with the primary action.

### Card content

- Station title.
- Associated career line, when available.
- A short explanation derived from the backend prerequisite counts and readiness. Optional future reason codes may be translated only if supplied.
- Recommended resources, when included.
- Estimated learning time only when provided by the response or the matching map station.
- **Start station** action pointing to the exact station identifier.

Supported explanations can map existing reason codes to readable text, including career-interest matching, prerequisite verification, next-on-line, and foundational content. Unknown codes must not produce invented explanations.

### Integration boundary

The integration has been verified against DevAtlas-api `main` commit `4b34ccd`. The endpoint accepts every authenticated role:

```text
GET /api/v1/map/recommendations
Authorization: Bearer <access-token>
```

Its response contains at most three recommendations, already ordered by the backend:

```json
{
  "recommendations": [
    {
      "stationId": "css",
      "readinessPercent": 67,
      "completedPrerequisites": 2,
      "totalPrerequisites": 3
    }
  ]
}
```

This example illustrates the response shape. Station IDs and prerequisite counts are supplied by the running backend. A station without quiz prerequisites has `readinessPercent: null` and both counts equal to zero. Recommendations may be partially ready; they do not guarantee that every prerequisite has been verified.

The frontend joins station IDs to the full public map through a shared query cache. It preserves backend ordering and displays readiness and completed prerequisite counts. It does not invent interest matching, a generation timestamp, missing prerequisite IDs, or recommended resources. The `limit` accepted by frontend components only limits display; it is not sent as an unsupported server parameter.

### Fixture development

The supplied `DevAtlas_Frontend_Mock_Data2.json` does not contain a recommendation response, despite the backend availability described above. The separate `dashboardScenarios.js` fixture now matches the verified endpoint contract. Do not edit the original supplied JSON to imply that it already contained this data.

### States

- Loading: station-card skeleton.
- Recommendation available: show the backend-selected station.
- Empty response: explain that no station is recommended yet and offer Explore learning map.
- Insufficient profile context: offer profile setup if this is indicated by the endpoint.
- Error: show a local retry action; other dashboard sections remain usable.
- Unavailable endpoint in a development environment: display an explicit unavailable state or the dedicated recommendation fixture when mock mode is selected.
- Missing station in the currently loaded map: resolve it through the supported station API if available, or offer the map without generating a broken station view.

## 7. Recommended Job — Signed Users Only

### Scope

The job-recommendation backend is not implemented yet. Complete the frontend using dedicated mock scenarios and an isolated service boundary so that a compatible endpoint can be connected later.

Authentication is required for rendering this section and requesting its data. Being signed in establishes eligibility; having enough profile information establishes whether a useful recommendation can be shown. Do not restrict this section to the learner role unless a later product or backend permission requires that restriction.

### Content decision still to confirm

“Recommended job” can refer to either a recommended career role or an actual job vacancy. That distinction has not yet been confirmed.

The initial frontend can share a recommendation card and detail view, but the content must declare its type:

| Recommendation type | Required presentation |
| --- | --- |
| Career role | Role title, description, recommended skills, explanation when supplied, and a related learning path |
| Job vacancy | Vacancy title, company and location when supplied, description, skills, and an application destination only when supplied |

Do not invent a company, vacancy, application URL, salary, suitability score, or claim of eligibility for a role recommendation. Any prototype choice of recommendation type must be labeled as a frontend assumption until confirmed.

### Shared card content

- Recommendation title and type.
- Short description.
- Matching or relevant skills when explicitly provided.
- Skills to develop when explicitly provided.
- Explanation of the recommendation when explicitly provided.
- **View recommendation** action opening a frontend detail panel.
- A related learning-path action when a valid path is supplied.

An optional **View job listing** or **Apply** action belongs only to a vacancy with a supplied valid application URL. A local detail panel allows the frontend to be completed without inventing a backend detail route.

### Proposed frontend response model

The following is a proposal for frontend development and backend discussion. It is not an existing endpoint contract:

```ts
type JobRecommendationResponse = {
  generatedAt: string | null;
  status: 'ready' | 'insufficient_profile' | 'no_matches';
  recommendations: Array<{
    id: string;
    type: 'career_role' | 'job_vacancy';
    title: string;
    description: string;
    reason: string | null;
    matchedSkills: string[];
    skillsToDevelop: string[];
    learningPathSlug: string | null;
    company: string | null;
    location: string | null;
    applicationUrl: string | null;
  }>;
};
```

Rules for the proposed model:

- `generatedAt` may be null when no recommendation has been generated.
- `ready` requires at least one usable recommendation; the other statuses use an empty array.
- Career-role recommendations have null vacancy-specific fields.
- Missing arrays use an empty array; absent optional text uses null.
- Identifiers and types must remain stable between card rendering and the detail panel.
- Validate external application links and label them as opening an external site.
- Do not derive a match percentage from verified-station counts. Omit scores until their meaning and source are agreed.

### Frontend architecture

1. Provide a `getJobRecommendations({ signal })` service that owns fetching and response adaptation.
2. Provide a query hook keyed by authenticated user identity and any supported filter inputs.
3. Keep the recommendation card, details panel, loading, empty, setup, and error views independent of mock data imports.
4. Supply separate success, insufficient-profile, no-match, and error mock scenarios through the mock layer.
5. Route production fetching through a configured endpoint only when backend integration is enabled. Do not call a guessed URL before it exists or present mock jobs as live recommendations outside explicit mock mode.
6. When the backend is ready, configure its endpoint and adapt its response in the service if necessary. UI changes should be unnecessary if the backend follows the agreed model.

No endpoint path is confirmed in this plan. Agree the path, authentication requirements, response shape, and recommendation type before declaring the contract final. “Only endpoint connection remains” is achievable only once those choices are aligned.

### Required states

| State | Content and action |
| --- | --- |
| Signed out | Section absent; no request |
| Signed in, loading | Recommendation skeleton |
| Recommendation ready | Card and functional detail panel |
| Profile incomplete | Explain which supported profile information is needed; link to Complete profile |
| No matches | Explain that there is no recommendation yet; offer continued learning |
| Request failed | Error with Retry; preserve the rest of the page |
| Backend integration disabled | Explicit unavailable state; use sample content only in selected mock mode |

## 8. Current Path and Supporting Sections

### Current learning path

- Display the selected path and its ordered stations.
- Distinguish visited stations from quiz-verified stations.
- Open valid station destinations directly.
- Offer Change path without deleting verified backend progress.
- Keep bookmarks and last-opened navigation preferences separate from authoritative progress.

### Resource submissions

- Where the user has permission, show recent submissions with pending, approved, and rejected statuses.
- Link to `/learning-map/submissions`.
- Display rejection feedback when supplied.
- For users with review permission, show a Review resources shortcut to `/learning-map/reviews`.
- Show management actions only when both permissions and the relevant feature availability permit them.
- A review permission must not be inferred merely because a user is signed in.

### Explore further

- Offer other supported paths and public salary analytics.
- Keep these options secondary to continuing the current journey.
- Do not make path selection or career analytics appear to guarantee a job or salary.

## 9. Data Ownership and Refresh Behavior

| Data | Authoritative source | Refresh trigger |
| --- | --- | --- |
| Identity and permissions | Authenticated session and backend role | Sign-in, refresh, role/session change |
| Profile and career interests | Profile API | Profile create, update, or deletion |
| Verified stations and scores | Progress API | Quiz submission and account change |
| Recommended station | Backend station-recommendation endpoint | Relevant progress/profile changes and explicit retry |
| Recommended job | Future job endpoint; dedicated mocks during frontend development | Supported profile/progress inputs change and explicit retry |
| Selected path, bookmarks, last opened station | Existing per-user navigation preferences until a backend preference contract exists | User actions |

All personal query keys must include account identity or be cleared on identity change. Cancel stale requests and remove prior-user data on sign-out. An in-flight refresh must not restore an account after logout.

Keep independent sections independently recoverable. A job endpoint failure must not hide progress, and a station-recommendation failure must not prevent continuing a previously opened station.

## 10. Routes and Authentication Continuity

- Signed-user home: `/`.
- Profile setup and editing: `/profile`.
- Learning map: `/learning-map`.
- Selected station: `/learning-map?path=<line-slug>&station=<station-id>` when both values are known.
- My submissions: `/learning-map/submissions`.
- Review queue: `/learning-map/reviews`, subject to permission and availability.
- Career analytics: `/salaries/analytics`.
- Career comparison: `/salaries/compare`.
- Job details: local detail panel initially; a dedicated route is not yet required or confirmed.

Preserve a guest's selected path and station through authentication and profile setup. Validate internal return destinations and preserve their relevant query parameters. A public preview must not expose personalized recommendations, and must never display a recommended-job card to a signed-out visitor.

## 11. Responsive Design and Accessibility

- Use the shared `--color-page` background for My journey and its header.
- On mobile, show welcome, progress, recommended station, and recommended job in that order.
- Keep actions readable and usable without horizontal scrolling.
- Pair progress bars with numeric text; do not rely on color for verification status.
- Make recommendation cards navigable through named links or buttons rather than clickable containers alone.
- Use focus management, keyboard dismissal, and accessible labeling for the job detail panel.
- Announce meaningful asynchronous results without repeatedly interrupting screen-reader users.
- Respect reduced-motion preferences and do not require animation to interpret progress.

## 12. Frontend Implementation Order

1. Establish authenticated loading, profile-missing, profile-error, and ready states.
2. Implement path selection and continue-learning behavior.
3. Integrate progress cards and authoritative station states.
4. Align the station-recommendation endpoint contract, add dedicated missing mock scenarios, and connect the recommendation section.
5. Confirm the job-recommendation meaning and proposed model; complete the signed-only job card, detail panel, query boundary, and mocks.
6. Add resource shortcuts according to permissions and feature availability.
7. Validate account changes, section failures, mobile layouts, and keyboard behavior.
8. When the job backend arrives, connect the endpoint and run contract/integration checks.

## 13. Test Scenarios

- User without a profile, with a profile but no path, with a fresh path, with partial progress, and with a completed path.
- Loading and failed profile requests without an incorrect guest-page flash.
- Zero attempts versus failed progress loading.
- Last-opened station differs from backend-recommended station.
- Successful, empty, failed, and unavailable station recommendations.
- Recommended station not present in the currently loaded map subset.
- Job recommendation success, no matches, insufficient profile, loading, and failure.
- Signed-out rendering and network checks proving that job recommendations are neither shown nor requested.
- Profile edits and quiz submissions refresh the relevant personal sections.
- Sign-out and switching accounts clear prior-user content.
- Learner versus advisor/administrator resource actions.
- Six-station fixture rendering with the original global progress summary preserved.
- Desktop and mobile layouts, keyboard operation, accessible progress, and detail-panel focus restoration.

## 14. Acceptance Criteria

- The main action matches the user's actual onboarding and learning state.
- Personal progress is visible and derived from backend progress, not browsing history.
- The backend-recommended station is displayed separately from Continue learning.
- Recommended job is signed-user-only, with no anonymous rendering or requests.
- The job frontend is complete against an explicitly documented model, with functioning mock scenarios and details interaction.
- Future job API integration is isolated to configuration and service adaptation when the agreed contract permits it.
- Missing or failed recommendations never produce invented personal recommendations.
- All personal content is isolated between accounts and removed on sign-out.
- The original supplied fixture file remains intact; missing recommendation data is maintained separately.
- The page uses the shared site background and remains usable on mobile and with a keyboard.
