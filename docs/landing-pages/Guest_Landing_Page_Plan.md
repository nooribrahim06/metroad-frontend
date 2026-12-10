# DevAtlas Guest Landing Page Plan

Status: Product and frontend implementation plan. This document defines intended behavior; it does not mean every feature is already implemented.

Companion document: [Signed User Landing Page Plan](./Signed_User_Landing_Page_Plan.md).

## 1. Purpose

The guest landing page introduces DevAtlas and helps a visitor choose a technical career direction, explore a learning map, and try the learning experience before creating an account.

The page must answer these questions:

1. What is DevAtlas?
2. Which career paths can I explore?
3. What will learning through a map look like?
4. What can I do without signing in?
5. What will an account let me save and continue?

Primary outcome: the visitor opens a learning path.

Secondary outcomes: the visitor compares careers, tries an introductory activity, or creates an account to save progress.

## 2. Audience and Page Selection

| User state | Intended destination |
| --- | --- |
| Authentication check is still running | A neutral loading state; do not briefly render personalized content or the guest invitation |
| Signed out | Guest landing page at `/` |
| Signed in, profile missing | Signed-user onboarding state, not the guest landing page |
| Signed in, profile available | My journey, according to the signed-user plan |
| Session expired | Return to guest behavior, clear personal content, and offer sign-in |
| Session cannot be checked because of a connection failure | Show a recoverable session-check error; do not interpret every failure as a confirmed sign-out |

The authenticated state and profile-loading state must be evaluated separately. A profile request that is loading or failing must not accidentally classify a signed-in user as a guest.

## 3. Core Product Rules

- Public learning-map browsing, public station content, and public career analytics remain accessible without an account.
- Personal progress, submitted quiz results, resource submissions, and personalized recommendations require authentication and applicable permissions.
- **Recommended job is exclusively for signed-in users.** Do not render a recommended-job section, personalized job preview, or personalized job request on this page.
- Recommended stations are personalized signed-user content. A guest may see a clearly labeled example station, not a claim that it was recommended for that visitor.
- A guest activity is a demonstration. It must not create verified progress or submit a protected quiz result anonymously.
- Avoid mandatory registration before a visitor has a chance to understand or explore the product.
- Do not show fabricated user counts, employer logos, testimonials, placement rates, or claims that mock salary figures are real survey results.

## 4. Visual Direction

- Retain the existing transit-map identity: career lines, stations, route colors, and a restrained metro illustration.
- Use the shared website background token, `--color-page`, currently `#f7f4f2`, for page and header backgrounds.
- Keep route colors as accents for navigation and selection; do not recolor the entire website background when a route changes.
- Use clear action labels such as **Explore this path**, rather than requiring the visitor to understand a ticket metaphor.
- Use the shared typography, buttons, spacing, cards, focus indicators, and responsive layout rules.
- Illustrations should support the explanation and remain secondary to the page title and primary action.

## 5. Page Structure and Content

The following sections appear in this order.

### 5.1 Header

Content:

- DevAtlas logo linked to `/`.
- Learning map: `/learning-map`.
- Career insights: `/salaries/analytics`.
- Compare careers: `/salaries/compare`.
- Sign in: `/sign-in`.
- Create account: `/sign-up`.

Behavior:

- On mobile, collapse secondary navigation into the existing menu.
- Keep the primary account action easy to find without duplicating large buttons throughout the header.
- Restore focus to the menu trigger when the mobile menu closes.

### 5.2 Hero: Explain the Product

Suggested headline:

> Find your direction in tech.

Suggested supporting copy:

> Explore career paths, follow a learning map, and test your understanding one station at a time.

Actions:

| Action | Destination and behavior |
| --- | --- |
| Explore learning map | Open `/learning-map`; when a visitor has already selected a supported path, open that path |
| Compare careers | Open `/salaries/compare` |

The hero illustration should communicate that different career lines contain ordered learning stations. It must not imply that the visitor already has personal progress.

### 5.3 Choose a Career Path

Present four introductory career cards or tabs:

| Career | Short explanation |
| --- | --- |
| Frontend | Build user interfaces and interactive web experiences |
| Backend | Build APIs, data models, and application services |
| DevOps | Build deployment workflows and operate application infrastructure |
| AI | Explore models, data, and model evaluation |

Each option includes its name, a short description, a route color, and an accessible selected state.

Selection updates the map preview, introductory activity, and path action consistently. Preserve the selected path in the page URL, using the existing `line` parameter where appropriate.

Distinguish descriptive career information from an available interactive map. Do not provide an apparently working map action for a route that the active dataset cannot load.

### 5.4 Learning Map Preview

Show a small, readable portion of the selected path:

- The career name and a short description.
- A start point and several ordered stations.
- Station titles and a simple explanation of prerequisites or sequence.
- A visible **Explore this path** action.

Use real station identifiers from the active map response. Clicking a station opens its public station view. A decorative preview must not show personal completion badges.

For the supplied fixture dataset, use the Frontend path and its six stations. Other careers can retain their introductory descriptions, but unavailable interactive previews must be explicitly labeled.

### 5.5 Try a Station

Offer a short interaction that illustrates the type of work associated with the chosen career. The existing CSS Grid, SQL filter, pipeline, and model-threshold demonstrations can be reused where appropriate.

Requirements:

- Explain the task in one or two sentences.
- Provide immediate feedback and a reset action when the interaction needs one.
- State that the activity is an example when it is separate from a real station quiz.
- Link to the corresponding station only when that station exists in the active dataset.
- Do not award account progress or present demonstration output as a submitted quiz result.
- If the visitor chooses to submit an actual station quiz, ask them to sign in and preserve the station destination.

### 5.6 How DevAtlas Works

Present a short sequence:

1. Choose a career path.
2. Learn from the resources attached to each station.
3. Test your understanding with a station quiz.
4. Sign in to save results and track your journey.

Explain that visiting a station or reading a resource does not automatically verify a skill.

### 5.7 Explore Career Insights

Provide a compact introduction to salary analytics, experience brackets, and commonly used technologies.

- Use public analytics endpoints and their existing filters.
- Clearly label supplied fixture figures as sample data in mock mode.
- Preserve suppressed or missing salary values as unavailable; do not turn them into zero.
- Do not imply that group salary statistics predict an individual's salary.
- Provide **Explore career insights** and **Compare careers** links.
- This section is public career information. It must not contain recommended jobs.

### 5.8 Create an Account

Suggested headline:

> Make this your learning journey.

Explain the account benefits: save quiz results, track verified stations, and continue a selected path later.

Primary action: **Create account**.

Secondary action: **Already have an account? Sign in**.

Preserve the selected path and station through sign-up, sign-in, and profile setup. Avoid adding a separate “Issue my ticket” confirmation before navigation.

### 5.9 Footer

Include the logo, Sources and methodology, and existing project information links. Do not introduce links to pages that do not exist. Development-only previews and mock controls are not permanent product navigation.

## 6. Visitor Journeys

| Starting intent | Journey |
| --- | --- |
| “I want to learn Frontend” | Select Frontend → preview the map → explore a station → sign in when saving progress is needed |
| “I do not know which career to choose” | Read career introductions → compare careers → explore a path |
| “I want to try the site first” | Try an introductory activity → open its available station → optionally create an account |
| “I already have an account” | Sign in → complete profile setup if needed → continue to My journey or the preserved destination |

Return destinations must be internal application paths. Preserve relevant query parameters and reject external or malformed redirect destinations.

## 7. Data and Frontend Responsibilities

| Data | Source | Rule |
| --- | --- | --- |
| Introductory product copy and career descriptions | Frontend content | Keep statements factual and concise |
| Map, lines, and station identifiers | Existing public map API | Do not invent station links |
| Public station quizzes | Existing public quiz API | Viewing a quiz does not authorize submitting a result |
| Salary filters and analytics | Existing public insights APIs | Respect empty, suppressed, and error states |
| Selected path before registration | URL and temporary browser state | Treat as a preference, not verified progress |
| Personal progress or recommendations | Not requested for guests | Clear any cached previous-user content |

Suggested component responsibilities: guest page composition, hero, career selector, map preview, introductory activity, how-it-works section, insights preview, and account invitation. Reuse existing shared components and feature API services.

## 8. Loading, Empty, and Error States

- Keep static introductory content usable while map or analytics data loads.
- Use section-level skeletons rather than blocking the entire page for one request.
- If a map is empty or unsupported, explain that the preview is unavailable and offer an available path.
- If analytics are empty or suppressed, show the appropriate unavailable state without invented figures.
- Provide retry actions for recoverable request failures.
- A failed public API request must not automatically redirect the visitor to sign-in.

## 9. Responsive and Accessibility Requirements

- Support narrow mobile screens without horizontal page scrolling.
- Stack hero text and illustration on mobile; keep the primary action near the introduction.
- Make career selection and activities operable using keyboard and touch.
- Use real buttons for selection and links for navigation.
- Expose selection through labels and `aria-pressed` or an appropriate tab pattern.
- Do not communicate a career, status, or result using color alone.
- Respect reduced-motion preferences; avoid automatic scrolling or animation that is necessary to understand the page.
- Provide a logical heading hierarchy and visible keyboard focus.

## 10. Implementation Order

1. Separate guest routing from authenticated onboarding and My journey.
2. Align the header, hero, copy, colors, and primary actions.
3. Connect career selection to an available map preview.
4. Refine the existing introductory activities and direct path navigation.
5. Add the how-it-works and public insights sections.
6. Preserve guest selections through authentication and onboarding.
7. Validate loading, empty, failure, mobile, and accessibility behavior.

## 11. Acceptance Criteria

- A signed-out visitor understands the product and can open a supported learning path without registering.
- Career selection consistently updates the relevant preview and actions.
- Every interactive station link resolves to an identifier available in the current dataset.
- Demonstrations never create verified personal progress.
- Account-required actions explain the benefit of signing in and preserve the destination.
- Recommended jobs and personalized station recommendations are absent from guest rendering and guest requests.
- Mock figures are identified as sample data; unavailable salary values are not displayed as zero.
- A signed-in user without a profile sees onboarding rather than guest marketing content.
- The page remains usable when a secondary API section fails.
- The page is usable with a keyboard and on mobile, with the shared website background.
