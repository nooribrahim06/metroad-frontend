# Authentication UI

`npm run dev:mock` uses the supplied API fixture dataset; `npm run dev` uses the real API. See [mock development](../../mocks/README.md) for accounts and scenario controls. In this mode authentication goes through MSW instead of the older in-memory simulation described below.

With `VITE_ENABLE_MOCKS=true`, email/password and OAuth are simulated locally. Mock sessions and credentials are stored only in the current tab's session storage; no email is sent and no auth API is called.

With `VITE_ENABLE_MOCKS=false`, the frontend uses the API contract documented on the backend `authentication` branch: `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`, `POST /api/v1/auth/email-verification/request`, `POST /api/v1/auth/email-verification/confirm`, `GET /api/v1/auth/google`, and `GET /api/v1/auth/github`. Email registration creates a pending, logged-out account and navigates to `/check-email`; it never creates a frontend session. Confirming the verification token shows a success state and routes the user to sign in. Only login, OAuth callback completion, and refresh establish a session; refresh cookies are included where needed. The app routes new users to profile setup when `user.hasProfile` is false. OAuth callbacks return to `/auth/callback`, where the app resolves the cookie-backed session with refresh. `/register` and `/login` redirect to the canonical `/sign-up` and `/sign-in` routes while preserving a safe `returnTo`.

The original non-fixture mock simulation is used when `VITE_ENABLE_MOCKS=true` without `VITE_MOCK_DATA=fixture`. Use `npm run dev:api` to run the frontend with mocks off and use the configured API base URL/proxy. Mock scenarios:

- Sign up with a valid email and a password with at least eight characters, uppercase and lowercase letters, and a number. The confirmation field must match. New users go to Check your email with a pending account; open the mock verification link, then sign in to continue. Users without a profile then go to profile setup; returning users go to the requested page or overview.
- Sign in with the same email and password. Pending accounts must verify their email first. Returning user: `returning@example.com` / `DevAtlas123!` signs in without onboarding.
- `network-error@example.com`, `server-error@example.com`, and `rate-limited@example.com` exercise request failures. `rejected@example.com` exercises registration rejection. `queue-failed@example.com` exercises a registration where the verification email could not be queued and resend is available immediately.
- OAuth outcomes can be previewed with `/sign-in?oauth=cancelled`, `/sign-in?oauth=failed`, or `/sign-in?oauth=session-error`.
- Verification outcomes can be previewed with `/verify-email?token=demo-success`, `demo-already-verified`, `demo-expired`, `demo-invalid`, `demo-used`, `demo-rate-limited`, `demo-server-error`, or `demo-network-error`. Invalid, expired, and used demo tokens intentionally render the same safe recovery state as the backend contract.

Verification scenario links are synthetic mock fixtures and must never be used as production tokens.
