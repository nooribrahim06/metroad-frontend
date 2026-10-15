# DevAtlas — Integrated Product Blueprint

**Working name:** DevAtlas / Navigo (final name undecided)  
**Document status:** Discussion draft v0.1 · 15 October 2026  
**Initial audience:** Egyptian developers and students; international expansion planned  
**Purpose:** One shared product document connecting the four existing features and the AI CV Data Extractor.

> **Guiding decision:** Start implementation with *Salaries & Demographics* because it is the smallest end-to-end feature for establishing project structure and working through one engineering concern at a time. This does **not** make salary analytics the core product, nor does it require an expanded Egyptian salary dataset before the architecture is built.

## 1. Product vision and central idea

DevAtlas helps developers **explore a career path, understand what to learn, document what they already know, verify foundational skills, observe carefully scoped market signals, and find real practice or contribution opportunities** in one connected experience.

Its center is a **canonical learning graph**: career *lines* (such as Backend, Frontend, DevOps and AI), *stations* representing skills/concepts, and reviewed *prerequisites* between stations. The other features provide context or actions around this graph. A shared station exists once, even when it belongs to several lines.

The platform must distinguish **suggested**, **self-reported**, and **verified** knowledge. Neither an AI extraction, a CV claim, a GitHub click, nor an external-market metric is proof of mastery. Under the initial policy, **only a passing station assessment grants Verified status**.

### Five connected questions

| Feature | Main user question | Connection to the rest |
|---|---|---|
| 01. Metro Graph & Verification | What should I learn next, and what have I verified? | Shared skill/station catalog, progress and prerequisites |
| 02. Market & Trends | Which technologies are mentioned in the hiring-post dataset, and how has that changed? | Optional market-technology-to-station mapping |
| 03. Salaries & Demographics | What do published surveys report about compensation and experience for career roles? | Career role-to-line mapping; **not** station salaries |
| 04. Practical Experience Hub | Where can I practice or contribute using this skill? | Curated repositories and GitHub issues linked to stations |
| 05. AI CV Data Extractor | What does my CV say I know, and what should go into my profile/map? | Profile draft and candidate station matches, subject to user review |

## 2. One product, not five dashboards

The *profile*, the *career-line catalog*, and the *station catalog* provide continuity. Features may be released separately, but they should not create independent versions of the same underlying identity or skill.

**Illustrative user journey:** A learner browses the public Backend Career Insights page; creates an account; uploads a CV; reviews suggested experience/education and accepts Git and SQL station matches; sees those stations marked **Self-Reported** on the Metro Graph; takes a Git verification quiz and passes; sees Git **Verified** on every line that shares it; opens a PostgreSQL station to read its prerequisites and resources; optionally views its supported Market Pulse; then finds a reviewed practice repository or candidate GitHub issue. The salary card stays on the **Backend career line**, not on the PostgreSQL or Git station.

**Recommended interaction boundaries:**

- Public browsing should be possible for career insights, the learning map and public discovery pages where appropriate; saving progress and uploading CVs require an account.
- The Metro Graph owns station identities, prerequisites and verification state. CV extraction **proposes** station matches; it does not bypass verification rules.
- Market tracked technologies and survey-defined career roles are separate analytical catalogs, linked deliberately to learning stations/lines only where the mapping is defensible.
- The Practical Experience Hub recommends external work; activity and contributions remain on GitHub. Personal contribution tracking can come later.

## 3. Feature 01 — Metro Graph & Station Verification

**Initial scope from existing spec:** four lines (Backend, Frontend, DevOps, AI) and approximately 40–50 curated **unique** stations, with shared nodes, ordered line membership, mandatory/optional designation, and prerequisite edges reviewed for direction and cycles.

**Station card:** name, description, difficulty, optional time estimate, 3–5 measurable outcomes, prerequisites, 1–3 reviewed resources, belonging lines, user status and assessment availability. A collapsed card should stay simple; detail opens on demand.

**Progress and assessment:** `not_started`, `in_progress`, `self_reported`, `verified`. The user may mark progress as in progress or self-reported, but may **not** set verified directly. For assessed stations, the service serves five questions without revealing answers, grades on the server, and marks verified on **4/5 (80%)** correct. Attempts, assessment versions and feedback are retained. Stations without a published quiz display **Assessment Unavailable**; prerequisite-based “next to learn” uses verified dependencies.

**Integration point:** stations are the single reference for CV skill matching, practical opportunities and optionally mapped market technologies. Verified progress for a shared station is consistent across all lines.

## 4. Feature 02 — Market & Trends

**Goal:** show mention counts and shares for a reviewed catalog of languages, frameworks/libraries and tools in the monthly Hacker News “Who is Hiring?” discussions, with 12 completed months initially. A category directory supports searching and comparing up to three technologies; each result includes evidence links, data coverage and last update.

**Measurement:** one eligible top-level hiring post contributes at most one mention for each tracked technology; a post does not equal a job opening. Monthly share is `distinct eligible posts mentioning technology / all eligible posts in the month`. Trend labels (`RISING`, `STABLE`, `FALLING`, `INSUFFICIENT_DATA`) depend on complete coverage and sufficient evidence; incomplete current months are marked partial. Aliases and ambiguous names need reviewed matching rules.

**Integration point:** `market_technology` may reference an existing station. Only those matches may show a compact **Market Pulse** on a station card. No signal should be invented for concepts that the dataset does not measure. These metrics represent Hacker News posts, **not Egyptian labor-market demand**.

## 5. Feature 03 — Salaries & Demographics

**Goal:** publish traceable role-level salary and experience statistics. The first defined dataset is the **2026 Stack Overflow Developer Survey**, with four global role mappings: Backend Developer, Frontend Developer, DevOps Engineer and AI/ML Engineer. Each insight has median annual USD compensation, mean professional experience of survey respondents, respondent count, survey year, geography and original source.

**User experience:** one Career Insights view per line plus a four-role comparison chart/table. Never present median as mean, survey experience as a requirement, or global data as Egyptian salary data. Unsupported role-country combinations are shown as **Insufficient data** or hidden; a missing observation is not zero. Survey populations and measurement limitations must be visible.

**Integration point:** published **career roles** map to a line; salaries do not map to skills/stations. A learning line can contain many stations but one role-level salary figure is not a predicted outcome of completing them. Later datasets/countries are feasible only after source and licensing review.

**Phase 1 rationale:** implement this feature **first for engineering simplicity**—a small read-only dataset exercises migrations, seeding, API contracts, React rendering, source attribution, tests and deployment without authentication, quiz state or complex external sync.

## 6. Feature 04 — Practical Experience Hub

**Goal:** connect practical Metro stations to real GitHub activity with two separate tabs:

- **Practice:** approved repositories that a learner can read, run and extend; show why the repo matches the station, an actionable exercise, difficulty, README/start link, maintenance and license signals.
- **Contribute:** specific candidate GitHub issues; show title, repository, match reason, labels, assignee state, open state, contribution guidance and last verification time. “Good first issue” is a signal, **not** a guarantee of availability or suitability.

**Initial proposed scope:** curate roughly 25–40 repositories across 15–20 practical stations, without forcing coverage for conceptual topics. Use GitHub REST metadata, local PostgreSQL matching and review, scheduled refreshes, and last-good cached results with stale warnings on failure. External code and issues stay on GitHub; DevAtlas does not automatically accept PRs as station verification.

**Integration point:** repositories/issues link to canonical `station_id` through curated many-to-many match records. The Metro card shows counts or an entry point; the dedicated hub shows full cards. A CV-extracted/self-reported skill may guide the user to a relevant station, but automatic individualized ranking is **not yet a committed MVP requirement**.

## 7. Feature 05 — AI CV Data Extractor

**Source of the feature:** the *Team 8 Project Proposal* explicitly includes CV upload, re-upload and deletion; extraction of personal details, education, experience and skills; station matching; user review/edit/accept/reject; and saving **confirmed matches as Self-Reported**. This section makes those relationships explicit and adds separately labeled production recommendations.

### 7.1 Proposed learner flow

1. **Upload:** authenticated learner uploads a CV (a replacement or updated CV may be submitted later). The system records an upload and processing state.
2. **Extract a draft:** an AI-assisted extraction service identifies profile fields, education, experience and skill phrases. Each suggested skill can retain a source excerpt and extraction confidence, as described in the proposal.
3. **Match cautiously:** a normalization/matching layer proposes links from extracted skill phrases to existing Metro stations. Preserve the original text and distinguish matched, ambiguous and unmatched terms; do not invent stations to force a result.
4. **Review:** learner sees proposed profile changes and station matches and may **accept, edit or reject** them. Nothing becomes accepted user profile/progress merely because the AI returned it.
5. **Commit:** only accepted fields update the profile. Accepted station matches create or update **Self-Reported** progress, unless the station is already Verified; they never downgrade or overwrite Verified status.
6. **Continue:** the user can open matched stations, read resources, and take available verification quizzes. Re-uploading a CV begins a new reviewed extraction, not an unconfirmed mass overwrite. The user can request CV deletion.

### 7.2 Trust and progress rules

| Event / evidence | Allowed result | Never implies |
|---|---|---|
| AI extracts “PostgreSQL” from CV | Proposed station match awaiting review | User has learned or verified PostgreSQL |
| Learner confirms a matched skill | `self_reported` if not already verified | Passing a quiz |
| Learner passes station quiz | `verified` for that canonical station | Verification of all prerequisites or a professional certificate |
| User uploads a new CV | New draft suggestions / explicit comparison | Automatic deletion of confirmed edits or Verified status |
| User rejects a suggestion | No profile/progress change from that suggestion | A negative skill judgment |

### 7.3 Production safeguards — recommendations, not yet specified choices

CVs contain personal data. Before implementation, define accepted file types/size, malware and unsafe-file checks, encrypted private storage, access control, provider/data-transfer policy, processing timeouts, source retention, deletion behavior, and auditability. Never expose extracted CV fields to public analytics or ordinary administrators by default; show only strictly authorized data. Validate structured AI output; handle low-confidence/ambiguous skills explicitly; avoid feeding untrusted CV instructions into agent tooling. Provider, model, confidence threshold and retention period are **open decisions**, not existing commitments.

### 7.4 Candidate data objects (not frozen schema)

`cv_documents` (owner, upload metadata, status, storage pointer); `cv_extraction_runs` (document, model/pipeline version, processing status); `extracted_profile_fields` (field/value/source/review decision); `extracted_skills` (raw phrase, supporting excerpt, confidence, mapped station if any, user decision). Accepted results ultimately flow into canonical `user_profiles` and `user_station_progress`; CV extraction must not create a parallel “verified skills” system.

## 8. How the features connect — shared contracts

| Shared concept | Source of truth / owner | Consumers and guardrails |
|---|---|---|
| Account and user profile | Identity/Profile module | CV suggestions only update profile after approval; admin access restricted |
| Career line | Learning catalog | Salary role mappings; stations belong to lines; adding lines should not require DB redesign |
| Station and prerequisites | Metro/Learning catalog | CV station matches; Practical Hub matches; optional Market Pulse; unique canonical station |
| Station progress and quiz evidence | Progress/Assessment module | CV can propose `self_reported` only; only grading service writes `verified` |
| Career role and salary observation | Career Insights module | Sourced role/line statistics; no station salary |
| Market technology and monthly metric | Market module | Mapped station only if appropriate; source is hiring-post mentions, not role salary |
| GitHub repository/issue and station match | Practical Hub module | Reviewed links, last-sync timestamps, issue eligibility; not automatic verification |
| Data provenance | Every importing module | Source URL, reporting period, method/license notes and import/refresh time |

**Suggested rule for cross-feature APIs:** modules expose deliberate service methods / endpoints rather than querying each other's tables arbitrarily. Keep mappings as separate objects; do not force CV phrases, market technologies, survey roles and Metro stations into one universal “skill” table simply because their labels overlap.

### Integration sequences

**CV → profile → progress:** `CV upload → extraction draft → mapped station suggestions → learner review → accepted profile values / SELF_REPORTED → optional assessment → VERIFIED`.

**Metro → context → application:** `career line → station/prerequisites → (optional Market Pulse) + (Practice/Contribute) → GitHub`.

**Career context:** `career line → survey role mapping → sourced Career Insights / comparison`, independent from station verification.

## 9. Roles and administration

**Learner:** manage account and profile; browse paths and stations; track progress; take quizzes and review attempts; upload/manage CVs and approve extraction results; compare market/salary data; discover practice repositories/issues.

**Administrator:** manage users and other administrators; maintain learning lines, stations, resources and reviewed assessment questions; maintain technology alias catalog; run/import data pipelines and recalculate market trends; curate repository/issue matches; view aggregate managerial/detailed reporting. The Team 8 proposal identifies an initially manually created administrator who can create other administrators. Administrative reports include engagement/verification, market metrics, repository coverage and **aggregate CV suggestion/acceptance metrics**; individual CV contents should not be generally available as report data.

## 10. Delivery architecture and repository boundaries

**Chosen working direction:** two independent Git repositories with independent CI and deployments, while retaining one modular Express backend rather than creating a microservice per feature.

**Repository A — API / database**

```text
devatlas-api/
  src/
    modules/
      identity-profile/
      learning-metro/
      assessments-progress/
      career-insights/
      market-trends/
      practical-hub/
      cv-extraction/
    common/               # configuration, errors, auth, logging
  db/migrations/          # numbered raw SQL
  db/seeds/
  data/                   # controlled fixtures and source manifests
  tests/
  openapi/                # versioned API contract
```

**Repository B — web application**

```text
devatlas-web/
  src/
    app/                  # routing, providers, app entry
    features/             # career-insights, metro, market, hub, cv
    components/           # reusable accessible primitives
    api/                  # shared typed API client
    styles/               # design tokens / themes
  tests/
```

The planned stack is **PostgreSQL + Express/Node + React/Vite**. Existing technical specs prefer parameterized raw SQL through `pg`, SQL in repositories, numbered migrations, and one frontend API-client layer. The two-repo arrangement is the current architectural preference, not evidence that repositories or deployment pipelines already exist. API contracts should be versioned and published from a single owning location, with compatibility tests to coordinate independent deployments.

**Scaling principle:** begin with a modular monolith and one relational database, enforce module boundaries, add caching/queues/workers only where workloads justify them, and keep imports / AI processing isolated from web request latency when needed. The latter is a design recommendation, not a decided infrastructure stack.

## 11. Quality, privacy and data truthfulness

- **Source-first:** each sourced number/recommendation can be traced to an official source or a reviewed editorial decision. Keep importer versions, source date and reviewer where relevant.
- **Data separation:** CV content is personal data; hiring posts are source-specific observations; salaries describe surveyed role groups; no one signal proves another.
- **Security:** authenticated user-only CV operations, protected sessions, constrained file handling, rate limiting, input validation, parameterized queries, and secure secret management.
- **Reliability:** database constraints and transaction-safe idempotent imports; scheduled sync recovery; useful failure/empty/stale states; migration tests and backups.
- **Accessibility:** keyboard-operable Metro Graph and forms, visible focus states, meaningful non-color status labels, mobile-friendly layout.
- **Operational readiness:** separate environments, CI/CD, observability, backups, and documented rollback; exact vendors and targets remain open.

## 12. Recommended phased delivery — revised from the previous roadmap

The existing project phases plan began with Metro Graph, while an alternative Phase 1 document begins with Salaries. **Current user direction takes precedence: Salaries is first as the smallest foundation-building vertical slice.** The schedule below is a recommendation, not a final commitment.

| Phase | Focus | Exit condition |
|---|---|---|
| 1 — Foundation + Career Insights | Two-repo setup; PostgreSQL migrations; Express API; React shell; sourced four-role Salaries slice | Fresh checkout builds, tested API serves sourced data, frontend renders it, deployable independently |
| 2 — Metro + identity + verification | Canonical stations/lines/prerequisites, account/profile, progress, reviewed quizzes | Shared stations display once; server-graded pass verifies across every line |
| 3 — AI CV extractor | Upload, extraction, station mapping, review, profile merge, Self-Reported status | User controls every accepted suggestion; none become Verified automatically |
| 4 — Market & Trends | HN backfill, alias matching, monthly statistics, evidence links, optional Market Pulse | Reproducible counts with coverage and insufficient-data handling |
| 5 — Practical Experience Hub | Curated GitHub repositories/issues, station matching, refresh and cached results | Useful explained recommendations; issue freshness and empty states work |
| 6 — Integration and launch hardening | Cohesive user journeys, permissions, source center, QA, operations | New user can navigate learning, context, verification, CV and practical opportunities consistently |

The roadmap is intentionally modular; if market-data feasibility or content curation changes timelines, delivery order can be revisited without changing the underlying domain boundaries.

## 13. Decisions register

**Confirmed from this discussion:** (1) publicly deployed product intended to grow; (2) initial users in Egypt, international expansion later; (3) two independent web/API Git repositories preferred; (4) Salaries implemented **first for structural simplicity**; (5) naming deferred.

**Specified in current proposal/features:** five feature behaviors described above; user confirmation of AI CV results; CV-confirmed station matches become **Self-Reported**; quiz pass at **80%** marks Verified; separate market-vs-salary measurement scope; curated GitHub suggestions.

**Suggested but still to decide:** contract distribution between repos; JavaScript versus TypeScript; auth/session implementation; file storage and AI provider; CV retention/deletion policy; station-match confidence/review rules; admin authorization granularity; hosting vendors; scheduling, prioritization and deadlines; which salary geographies will be ready at first public release.

## 14. Source documents used

- *Team8_Project_Proposal.pdf*, Idea 1: DevAtlas, pp. 2–4 — integrated product scope, learner/admin functions, and AI CV Extractor with user review and Self-Reported mapping.
- *DevAtlas_Metro_Graph_Feature.md* — line/station graph, progress, quizzes and content safeguards.
- *DevAtlas_Feature_02_Market_and_Trends_v2.md* — Hacker News dataset, measurement and trend methodology.
- *DevAtlas_Feature_03_Salaries_and_Demographics.md* — sourced career-role salary statistics and survey guardrails.
- *DevAtlas_Feature_04_Practical_Experience_Hub.md* — repository/issue recommendations and GitHub ingestion.
- *DevAtlas — Project Phases Plan.pdf* and both *Phase 1* documents — development structure and previously proposed phase sequencing.
- Four HTML feature demos — interaction prototypes; sample/demo data is **not** evidence that production data pipelines or the backend are implemented.

**Status note:** This document consolidates the provided sources and current discussion. It is a product/architecture working draft, **not** a claim that any production service has already been deployed or that every design decision has been finalized.
