# Features

Each product domain receives its own feature folder. A feature owns its business-specific components, API functions, hooks, constants, utilities, and tests.

A feature may gradually adopt this internal shape when needed:

```text
feature-name/
├── api/
├── components/
├── hooks/
├── utils/
└── index.js
```

Do not create every subfolder in advance. Create it when the feature has code that belongs there.
