# Authentication UI

`npm run dev:mock` uses the supplied API fixture dataset; `npm run dev` uses the real API. See [mock development](../../mocks/README.md) for accounts and scenario controls. In this mode authentication goes through MSW instead of the older in-memory simulation described below.

With `VITE_ENABLE_MOCKS=true`, email/password and OAuth are simulated locally. Mock sessions and credentials are stored only in the current tab's session storage; no email is sent and no auth API is called.

With `VITE_ENABLE_MOCKS=false`, the frontend uses the API contract documented on the backend `authentication` branch: `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/google`, and `GET /api/v1/auth/github`. Register, login, and refresh return an access token and user; refresh cookies are included where needed. The app routes new users to profile setup when `user.hasProfile` is false. OAuth callbacks return to `/auth/callback`, where the app resolves the cookie-backed session with refresh. Email verification is intentionally not wired to the API yet; the check-email and verify-email routes remain mock prototypes for later work.

The original non-fixture mock simulation is used when `VITE_ENABLE_MOCKS=true` without `VITE_MOCK_DATA=fixture`. Use `npm run dev:api` to run the frontend with mocks off and use the configured API base URL/proxy. Mock scenarios:

- Sign up with a valid email and a password with at least eight characters, uppercase and lowercase letters, and a number. The confirmation field must match. New users go directly to profile setup, matching the current API flow.
- Sign in with the same email and password. Users without a profile go to profile setup; returning users go to the requested page or overview.
- Returning user: `returning@example.com` / `DevAtlas123!` signs in without onboarding.
- Mock-only administrator preview: `admin@example.com` / `DevAtlas123!` opens the admin workspace. This account exists only when browser mocks are enabled in development; it is not a backend account and must never be used as production authentication.
- `network-error@example.com`, `server-error@example.com`, and `rate-limited@example.com` exercise request failures. `rejected@example.com` exercises registration rejection.
- OAuth outcomes can be previewed with `/sign-in?oauth=cancelled`, `/sign-in?oauth=failed`, or `/sign-in?oauth=session-error`.
- Verification outcomes can be previewed with `/verify-email?token=demo-success`, `demo-already-verified`, `demo-expired`, `demo-invalid`, `demo-used`, `demo-rate-limited`, `demo-server-error`, or `demo-network-error`.
- Verification pages and scenarios remain mock-only and can be opened directly while that work is deferred.

Verification scenario links are synthetic mock fixtures and must never be used as production tokens.
