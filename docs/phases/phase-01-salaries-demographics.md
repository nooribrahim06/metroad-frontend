# DevAtlas — Frontend Team Assignment

## Stage 1: Establish the Frontend Foundation

The repository already contains the agreed frontend folder structure and a README inside each folder explaining its responsibility. Use that structure as the starting point. Do not create a different architecture or move responsibilities between folders without discussing it first.

In this stage, establish everything the team will need before feature development begins: React/Vite setup, application configuration, shared styles, reusable components, routing, providers, API infrastructure, mock infrastructure, and testing support.

Use **React, Vite, and JavaScript**. Do not write the real Salaries & Demographics feature code yet. Career Insights, Compare Careers, Data Sources, salary queries, filters, and charts belong to **Stage 2 of the frontend assignment**.

Record all selected colors, fonts, spacing values, radii, breakpoints, and similar choices in the separate [design decisions file](phase-01-design-decisions.md).

Figma is not required.

---

## Stage Goal

At the end of this stage, the repository should contain:

- A working React/Vite project
- The provided folder structure populated with the correct foundation files
- Application routing, providers, and a shared layout
- Shared design tokens and global styles
- Reusable shared components
- A central API client and environment configuration
- Development mock and test infrastructure
- A temporary component showcase page
- Basic component tests
- Clear setup instructions

The result should be a stable frontend foundation. In Stage 2, developers should be able to start writing real feature code without reorganizing the project or rebuilding shared infrastructure.

---

## Task 1 — Initialize the Project Inside the Existing Structure

Set up React, Vite, and JavaScript in the repository root. The folder structure has already been prepared; add the required implementation files inside the existing folders.

Do not create another nested frontend project such as `DevAtlas-frontend/devatlas-app/`. Do not replace the provided feature-first structure with a flat `components`, `api`, and `hooks` structure.

Add only the packages needed for this stage:

- React Router for navigation
- TanStack Query for future server-state handling
- Mock Service Worker for development and test mocks
- A testing setup suitable for Vite and React
- Lucide React for icons, unless another icon library is approved

Create the application entry point, shared providers, router, main layout, and a temporary route for the component showcase.

Use the agreed repository structure:

```text
src/
├── app/               # App setup, router, providers, and layouts
├── pages/             # Route-level pages
├── features/          # Business features; leave feature implementation for Stage 2
├── shared/            # Reusable components, hooks, API helpers, and utilities
├── styles/            # Design tokens, themes, and global styles
├── assets/            # Imported images, icons, and fonts
└── tests/             # Shared test setup and helpers
```

Keep the README files where they remain useful. They document the intended responsibility of each folder.

### Deliverable

A React project that runs locally, follows the provided structure, and displays the component showcase route without errors.

---

## Task 2 — Design Decisions and Style Tokens

Complete the separate [design decisions file](phase-01-design-decisions.md) before styling the components.

Use those decisions to create shared style files for:

- Light and dark theme colors
- Four career colors: Backend, Frontend, DevOps, and AI/ML
- Status colors
- Font families, sizes, weights, and line heights
- Spacing scale
- Border radii
- Borders and shadows
- Breakpoints
- Maximum page width
- Standard control heights
- Focus style

Do not hardcode brand colors, font sizes, or spacing values independently inside each component. Components should use the shared tokens.

### Deliverable

Completed design-decisions document and reusable style-token files.

---

## Task 3 — Implement Shared Components

Create the following components inside `src/shared/components/`.

### `Button`

Support:

- Primary style
- Secondary style
- Text or ghost style
- Optional leading or trailing icon
- Disabled state
- Loading state
- Visible keyboard-focus state

The button should accept its label and behavior through props. Do not create a different component for every button style.

### `Card`

Create a reusable card container that accepts content through `children`.

It should provide consistent:

- Background
- Border
- Radius
- Padding
- Optional shadow

Do not include salary-specific text or data inside the shared card.

### `StatCard`

Create a reusable statistic card that accepts:

- Label
- Value
- Optional unit
- Optional supporting text
- Optional icon
- Optional status

It will later display values such as salary, experience, and respondent count, but it must remain generic.

### `Badge`

Support at least:

- Neutral
- Success
- Information
- Warning
- Error

The badge must display text. Color must not be the only indication of its meaning.

### `Select`

Support:

- Visible label
- List of options
- Selected value
- Change handler
- Disabled state
- Error message
- Optional helper text
- Visible keyboard focus

Use a real accessible form control. Do not use a clickable `div` to imitate a select.

### `Tabs`

Support:

- Tab labels
- Active tab
- Tab-selection handler or navigation target
- Keyboard access
- Clear active state
- Horizontal scrolling or wrapping on small screens

### `LoadingState`

Create a reusable loading indicator or skeleton. It should clearly communicate that content is being loaded and reserve enough space to avoid large layout movement.

### `ErrorState`

Accept:

- Clear error title
- Helpful message
- Optional retry action

The retry action should use the shared `Button` component.

### `EmptyState`

Accept:

- Title
- Explanation
- Optional action

Use it when a request succeeds but has no content to display.

### `PageContainer`

Provide consistent:

- Maximum page width
- Responsive horizontal padding
- Centered page content

This component should be reusable by every future page.

### Deliverable

All components implemented as reusable React components with styles kept beside the component or in the agreed shared style system.

---

## Task 4 — Component States and Accessibility

For every interactive component, verify the applicable states:

- Default
- Hover
- Pressed or active
- Keyboard focus
- Disabled
- Loading
- Error

Follow these rules:

- Normal body text should be at least 16px unless the design decisions justify another accessible value.
- Interactive controls should be approximately 44px high or larger.
- Keyboard focus must remain visible.
- Form controls must have visible labels.
- Icon-only buttons must have an accessible name.
- Decorative icons beside visible text should be hidden from screen readers.
- Status must not depend on color alone.
- Components must remain usable on small screens.
- Reduced-motion preferences should be respected if animations are added.

### Deliverable

Responsive and keyboard-accessible versions of all shared components.

---

## Task 5 — Establish Shared Application Infrastructure

Prepare the shared infrastructure that feature developers will use in Stage 2.

### Application Setup

Add:

- Main React entry point
- Root application component
- Shared providers component
- TanStack Query client/provider
- React Router configuration
- Shared application layout with header, navigation area, main content, and footer

Only add the routes required to run the application and open the component showcase. Feature routes will be added in Stage 2.

### Shared API Setup

Inside `src/shared/api/`, create a generic HTTP client that handles:

- Base API URL from environment configuration
- JSON requests and responses
- Successful responses
- Network failures
- Non-successful HTTP responses
- One consistent error shape

Do not add salary endpoints or feature-specific request functions in this stage.

### Environment Configuration

Establish and document environment values such as:

- API base URL
- Mock-mode flag

Provide an `.env.example` without real secrets.

### Mock Infrastructure

Set up Mock Service Worker for development and tests. Establish the browser worker, test server, and handler organization, but leave salary-specific handlers and fixtures for Stage 2.

### Test Infrastructure

Create shared test setup and a helper for rendering components with the required providers.

### Deliverable

Routing, providers, layout, HTTP client, environment configuration, mock setup, and test setup are ready for feature code without containing Salaries-specific behavior.

---

## Task 6 — Component Showcase Page

Create one temporary development page that displays every shared component and its important states.

The page should include:

- All button variants and states
- Basic card and statistic-card examples
- Badge variants
- Select states
- Tabs
- Loading state
- Error state with retry button
- Empty state
- Page container example
- Light and dark theme preview or theme switch, if both themes are supported

Use sample labels and values only. Do not begin building the real Career Insights, Compare Careers, or Data Sources pages.

### Deliverable

One route where the team can review all shared components together.

---

## Task 7 — Basic Tests

Add focused tests for important component behavior.

At minimum, test that:

- Button variants render correctly.
- A disabled button cannot be used.
- A loading button communicates its state.
- Select has a visible label and calls its change handler.
- Tabs identify the active item.
- ErrorState displays its message and retry action.
- Optional actions are not rendered when they are not provided.

Prefer queries based on visible text, role, and label. Avoid using test IDs when an accessible query is available.

### Deliverable

Passing component tests covering the most important states and interactions.

---

## Rules

- Use JavaScript and JSX, not TypeScript, unless the team receives approval to change the language.
- Components must be reusable and receive data through props.
- Shared components must not contain Salaries-specific business logic.
- Do not call APIs from shared UI components.
- Do not duplicate the same styles in several components.
- Use shared design tokens instead of unrelated hardcoded values.
- Use one icon library consistently.
- Do not use emoji as interface icons.
- Keep each component focused on one clear responsibility.
- Do not create unnecessary abstractions or components.
- Do not start the complete Salaries & Demographics feature in this stage.

---

## What Starts in Stage 2

Stage 2 is where the team will write the real Salaries & Demographics feature code inside `src/features/` and `src/pages/`.

Stage 2 will include:

- Career-line data and components
- Career Insights page
- Compare Careers page
- Data Sources page
- Salary API functions and query hooks
- Supported filters
- Salary chart and comparison table
- Source attribution and limitations
- Salary fixtures and mock handlers
- Feature-specific tests

Stage 1 must make this work easier, but must not implement it early.

---

## Final Deliverables

Submit:

1. Working React/Vite project setup.
2. Completed [design decisions file](phase-01-design-decisions.md).
3. Shared design tokens and global styles.
4. Reusable shared components.
5. Routing, providers, application layout, and environment configuration.
6. Generic HTTP client and mock/test infrastructure.
7. Component showcase page.
8. Basic component tests.
9. README instructions explaining how to install, run, lint, and test the project.
10. One pull request containing Stage 1 work only.

---

## Completion Checklist

- [ ] The project installs and runs without errors.
- [ ] The design-decisions file is complete.
- [ ] Shared design tokens are used consistently.
- [ ] All required shared components are implemented.
- [ ] Components accept data and behavior through props.
- [ ] Hover, focus, disabled, loading, and error states work where applicable.
- [ ] Components work on mobile and desktop widths.
- [ ] Keyboard navigation and visible labels are present.
- [ ] Routing, providers, and the shared application layout are established.
- [ ] The generic API client and environment configuration are ready.
- [ ] Mock and test infrastructure are ready for feature-specific additions.
- [ ] The showcase page displays every component and state.
- [ ] Component tests pass.
- [ ] Setup and test commands are documented.
- [ ] No full Salaries & Demographics page has been implemented yet.

After this stage is reviewed and approved, the team can use these components to build the Salaries & Demographics feature.
