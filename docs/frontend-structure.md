# Recommended Frontend Structure

Use React, Vite, and JavaScript with a feature-first organization.

```text
DevAtlas-frontend/
├── docs/                 # Architecture and phase documentation
├── public/               # Static files copied directly to the build
└── src/
    ├── app/              # Application setup, routing, providers, and layouts
    ├── pages/            # Route-level screens that compose features
    ├── features/         # Business modules grouped by product feature
    │   ├── career-lines/ # Shared career-line domain
    │   └── salaries/     # Phase 1 Salaries & Demographics feature
    ├── shared/           # Reusable API, UI, hooks, and utilities
    ├── styles/           # Global tokens, themes, and base styles
    ├── mocks/            # Development-only API mocks and fixtures
    ├── assets/           # Images, fonts, and other bundled assets
    └── tests/            # Shared test setup and test helpers
```

## Dependency direction

```text
pages → features → shared
          ↓
        API
```

## Team rules

1. Pages arrange complete screens; they do not contain API implementations.
2. Business-specific code stays inside its feature.
3. Components do not call `fetch` directly; feature API functions and hooks handle server data.
4. Shared code must not contain salary-specific, market-specific, or Metro-specific behavior.
5. Start components inside their feature. Move one to `shared/` only when another feature genuinely reuses it.
6. Do not create folders for future features until their phase begins.
7. Keep design values in shared style tokens instead of hardcoding them throughout components.
8. Each feature should expose a small public API through an `index.js` when implementation begins.

## Suggested Phase 1 routes

| Route | Responsibility |
| --- | --- |
| `/` | Product introduction and career entry points |
| `/salaries/:careerSlug` | Career Insights |
| `/salaries/compare` | Compare Careers |
| `/salaries/sources` | Data Sources and methodology |

Exact filenames and components may evolve. The boundaries between app, pages, features, and shared code are the important part.
