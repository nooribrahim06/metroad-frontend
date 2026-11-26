# API Mocks

MSW handlers mirror the feature API contracts for automated tests and optional local UI development. To use them in the browser, set `VITE_ENABLE_MOCKS=true` in `.env.local` and start the Vite development server. The worker intercepts the API calls before they reach the configured backend; the mock profile starts absent and persists in local storage under `devatlas:mock-profile`.

Clear that local storage key to return to profile setup. Mock fixtures are development data and must match the real response shape. Browser mocks are disabled in production builds.
