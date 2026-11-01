# DevAtlas - Frontend Design Decisions

## Phase 1: Foundation and Salaries & Demographics

Updated: 24 October 2026.

The user approved the light editorial/metro visual direction shown below. Exact values in this document translate that direction into an implementation specification; they are not sampled measurements from the generated image. Refine values after browser review when necessary.

**Status:** light-theme tokens, shared components, homepage, and Salaries pages implemented. Screens use explicitly labelled fictional data. Browser checks cover desktop and mobile; remaining backend/data dependencies are listed below.

Stage 1 establishes shared infrastructure; Stage 2 adds the salary pages. The user explicitly authorized implementing both in this iteration, superseding the original assignment's Stage 1-only restriction.

## Visual Direction

- Theme: Light only; no dark palette or theme toggle. This user decision supersedes the assignment's light/dark requirement.
- Identity: warm editorial typography with precise technical metro-map details.
- Palette: warm off-white, white surfaces, dark burgundy ink, and burgundy actions.
- Composition: clear alignment, generous whitespace, thin dividing rules, and asymmetry where content benefits.
- Typography: sans-serif interface; occasional italic serif phrase in prominent editorial headlines.
- Geometry: small corner radii, circular station markers, deliberate route segments.
- Decoration: minimal; no geographic scenery, decorative contour maps, gradients, glow effects, or emoji icons.
- Motion: short interaction feedback and purposeful station/panel transitions.
- Name: DevAtlas remains the working name; Destino is a visual reference, not a rename decision.
- Scope: the homepage concept establishes identity; it does not add a full landing page or Metro implementation to Stage 1.

## 1. Colors and Theme

### Theme Support

- Selected option: Light only.
- Reason: deliver and review one cohesive, readable theme before expanding theme support.
- Use semantic CSS tokens; do not repeat raw color values inside component styles.

### Platform Colors

| Purpose | Light value | Token | Short reason |
| --- | --- | --- | --- |
| Primary | `#A32143` | `--color-primary` | Burgundy brand and main actions |
| Primary hover | `#891B38` | `--color-primary-hover` | Darker interaction feedback |
| Primary pressed | `#70162E` | `--color-primary-pressed` | Clear activation feedback |
| On primary | `#FFFFFF` | `--color-on-primary` | Text on filled primary buttons |
| Secondary | `#FFFFFF` | `--color-secondary` | Quiet outlined controls |
| Page background | `#F7F4F2` | `--color-page` | Warm editorial foundation |
| Card background | `#FFFFFF` | `--color-surface` | Content distinct from page |
| Muted background | `#F0E9E7` | `--color-surface-muted` | Grouping and subtle hover surfaces |
| Accent background | `#F9E8ED` | `--color-accent-soft` | Restrained blush emphasis |
| Primary text | `#24151B` | `--color-text` | Dark burgundy ink |
| Secondary text | `#65565E` | `--color-text-muted` | Readable supporting text |
| Border | `#DDD3D6` | `--color-border` | Thin content separators |
| Strong border | `#8C737D` | `--color-border-strong` | Visible inputs and outlined controls |
| Link | `#A32143` | `--color-link` | Underlined text actions |
| Focus indicator | `#A32143` | `--color-focus` | Solid keyboard focus |
| Disabled background | `#ECE7E9` | `--color-disabled-bg` | Explicit inactive surface |
| Disabled text | `#75666E` | `--color-disabled-text` | Legible inactive label |

Focus: 2px solid ring with 3px offset. Avoid applying opacity to whole disabled controls; use the explicit disabled tokens.

### Career Colors

| Career | Selected color | Token | Short reason |
| --- | --- | --- | --- |
| Backend / 01 | `#A32143` | `--career-backend` | Burgundy lead route |
| Frontend / 02 | `#247C78` | `--career-frontend` | Teal contrast with warm palette |
| DevOps / 03 | `#B84B2B` | `--career-devops` | Distinct rust route |
| AI/ML / 04 | `#5151A6` | `--career-ai` | Distinct indigo route |

Use career names and route numbers alongside colors. Connections in the concept are illustrative, not validated prerequisites.

### Status Colors

| Status | Foreground | Background | Required text or icon |
| --- | --- | --- | --- |
| Success / available | `#166044` | `#E8F3EC` | Check + Available / Verified as appropriate |
| Information | `#285E8E` | `#EAF1F8` | Info + descriptive text |
| Warning / insufficient data | `#854B0A` | `#FFF1DA` | Alert + Insufficient data |
| Error | `#B02B30` | `#FCEBED` | Alert + clear explanation |
| Neutral / unavailable | `#65565E` | `#F0E9E7` | Unavailable / Not started |

Use names such as `--color-success` and `--color-success-soft`. Status and career identity are separate meanings; color alone never communicates either.

### Checks

- [x] One theme and semantic colors selected.
- [x] Text labels accompany route/status colors in the specification.
- [ ] Verify implemented text contrast: 4.5:1 normal text, 3:1 large text.
- [ ] Verify focus rings and meaningful control boundaries at 3:1 against adjacent colors.
- [x] Review route/chart identification without relying on color perception: names, route numbers, and exact-value tables accompany colors.

## 2. Fonts and Typography

### Font Selection

- Main: Inter, weights 400, 500, 600, 700.
- Sans fallback: `Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`.
- Editorial: Playfair Display Italic, weight 500; fallback `Georgia, serif`.
- Optional metadata: JetBrains Mono 400/500; fallback `ui-monospace, SFMono-Regular, Consolas, monospace`.
- Reason: readable interface text, distinctive editorial emphasis, and precise route indices.
- Limit serif emphasis to one short phrase in a prominent headline. Controls, data titles, and figures stay sans-serif.
- Prefer local WOFF2 assets with their license notices and `font-display: swap`. Use fallbacks until font files are added.
- Body and form controls: minimum 16px. Small text is supplementary, never essential instructions or primary figures.
- Numerical comparisons use `font-variant-numeric: tabular-nums`.

### Typography Scale

| Text role | Size | Weight | Line height | Example use |
| --- | --- | --- | --- | --- |
| Landing display | `clamp(40px, 5vw, 72px)` | 600; serif 500 | 1.05 | Concept hero |
| Page title | `clamp(32px, 3vw, 48px)` | 600 | 1.12 | Career Insights |
| Section heading | `clamp(24px, 2.2vw, 32px)` | 600 | 1.2 | Comparison section |
| Card heading | 20px | 600 | 1.3 | Card title |
| Subheading | 18px | 600 | 1.4 | Source details |
| Body | 16px | 400 | 1.6 | Explanation |
| Small text | 14px | 400/500 | 1.5 | Survey metadata |
| Form label | 14px | 600 | 1.5 | Year/geography |
| Badge | 12px | 600 | 1.4 | Status |
| Eyebrow / route index | 12px | 500 | 1.5 | Short monospace metadata |
| Large statistic | `clamp(32px, 4vw, 48px)` | 600 | 1.1 | Annual median |

Tracking: -0.03em display/page titles; -0.02em section headings; normal body; 0.08em short uppercase eyebrows. Tokenize sizes, weights, line heights, and tracking.

### Checks

- [x] Font roles, scales, and fallbacks specified.
- [ ] Test narrow screens, fallback fonts, and 200% zoom.
- [x] Verify statistic scanning and small-label readability in desktop/mobile screenshots.
- [x] Load only the font weights/styles used: variable Inter normal, Playfair Display 500 italic, JetBrains Mono 400/500.

## 3. Layout and General Styling

### Spacing

- System: 4px base; primarily 8px layout steps.
- Scale: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96px.
- Reason: a shared rhythm across dense data and spacious editorial sections.
- Usage: 4/8px icon gaps; 16/24px internal groups; 48/64/80px between sections. Store in `--space-*` tokens.

### Page Layout

| Setting | Selected value | Reason |
| --- | --- | --- |
| Maximum content width | 1200px, excluding outer padding | Room for comparisons |
| Prose width | 65ch | Comfortable methodology reading |
| Mobile page padding | 20px | Clear narrow-screen gutters |
| Tablet page padding | 32px | More breathing room |
| Desktop page padding | 40px | Shared content alignment |
| Mobile range | Below 640px | Base single-column layout |
| Tablet breakpoint | 640px | Two columns where content fits |
| Desktop breakpoint | 1024px | Full navigation and wider compositions |
| Header minimum height | 72px desktop; 64px mobile | Consistent navigation space |

Use mobile-first `min-width` breakpoints. CSS variables cannot directly supply media-query conditions; use the agreed thresholds consistently in CSS.

### Component Styling

| Setting | Selected value | Reason |
| --- | --- | --- |
| Card radius | 12px | Restrained content surfaces |
| Button radius | 8px | Clear action geometry |
| Input radius | 8px | Matches controls |
| Badge radius | 999px | Compact status labels only |
| Content border | 1px solid border token | Quiet separation |
| Control border | Strong border token | Visible form boundaries |
| Small shadow | `0 2px 8px rgb(36 21 27 / 0.04)` | Optional slight lift |
| Elevated shadow | `0 12px 32px rgb(36 21 27 / 0.10)` | Floating menus/panels |
| Control height | 48px; minimum 44px | Comfortable interaction |
| Icon-only target | At least 44 x 44px | Independent of icon dimensions |
| Card padding | 24px desktop; 20px mobile | Consistent rhythm |

Default cards have no shadow. Static cards do not lift or show a pointer cursor; clickable cards use actual links and clear feedback.

### Responsive Behavior

- Desktop: three statistic columns; comparison charts/tables get full-width sections. Editorial landing content may use a 5/7 split.
- Tablet: two columns; let a third statistic span the remaining row if necessary.
- Mobile: one column, full-width controls, wrapping action groups, no page-level horizontal overflow at 320px.
- Wide tables: labelled, keyboard-scrollable overflow region with real headers and caption. Do not shrink text to fit.
- Long links/text: `overflow-wrap: anywhere` where needed; grid children use `min-width: 0`.
- Future Metro: fit-to-view presentation plus an equivalent station list; do not simply squeeze a desktop map.

## 4. Components, Icons, and Motion

### Icon System

- Library: Lucide React, already installed.
- Sizes: 16px supplementary, 20px control, 24px standalone state illustration.
- Consistent 1.75px or 2px stroke within a component family.
- Decorative icons: `aria-hidden="true"`. Icon-only actions need accessible names.
- Station circles/route lines can use simple SVG geometry. No emojis or second icon library.

### Shared Components

| Component | Selected design | States and behavior |
| --- | --- | --- |
| Button | Burgundy primary, white outlined secondary, burgundy ghost | Default/hover/pressed/focus/disabled/loading; optional leading/trailing icons; keep label and width while loading; block repeat activation |
| Card | White, thin border, 12px radius | Children; optional elevation; no generic hover lift for static cards |
| StatCard | Muted label, dominant tabular value, visible unit | Optional support text/icon/status; no salary business rules |
| Tabs | Text with burgundy active underline | Content tabs: arrows/Home/End, linked panels, proper tab order; route navigation: links and aria-current instead |
| Select | Shared soft-surface select with inset label and active underline | Default/selected/disabled/error; unique ID; helper/error association; aria-invalid |
| Filters | Labelled group, no pill enclosure | Wrap desktop, stack mobile; supported API options only |
| Badge | Semantic text on soft background | Neutral/success/information/warning/error; never color alone |
| Tooltip | Optional white small-radius panel | Later enhancement; focus/hover access, Escape dismissal; essential information visible elsewhere |
| LoadingState | Layout-matched skeleton or small spinner + text | role=status; reserve space; avoid decorative looping |
| ErrorState | Title, useful message, optional shared retry Button | Preserve filters; announce appropriately; distinguish network/server errors |
| EmptyState | Quiet title/explanation, optional action | Successful response with no results; separate from insufficient evidence |
| PageContainer | Centered content and responsive gutters | Common alignment across header/pages/footer |
| Navigation bar | Wordmark, simple text links, thin rule | Explicit active link; no theme switch; labelled mobile disclosure with expanded state |

No full Metro map, landing search, or feature tooltip system is needed for Stage 1 completion.

### Motion

| Interaction | Duration | Treatment |
| --- | --- | --- |
| Button/link hover | 140ms | Color and border feedback |
| Button press | 100ms | Optional 1px downward translation |
| Active tab indicator | 180ms | Underline movement/color |
| Detail-panel entrance | 220ms | Opacity and at most 8px vertical movement |
| Section entrance | 240ms | Optional once-only reveal |
| Future station selection | 180ms | Stroke/ring emphasis, no perpetual pulse |

- Easing: `cubic-bezier(0.2, 0, 0, 1)`.
- Prefer transform/opacity; do not use `transition: all`.
- Reduced motion: remove travel, decorative animation, and nonessential chart motion; preserve instant state feedback.
- Content remains visible if animation fails. Never delay navigation for animation.
- Avoid number counters, parallax, floating decorations, and endlessly drawing routes.

### Checks

- [x] Component states, motion, and icon rules documented.
- [ ] Verify keyboard/focus, unique labels, touch targets, and disabled/loading states.
- [ ] Verify mobile navigation and reduced motion.
- [ ] Review every shared component state in the showcase.

## 5. Charts and Data Visualization

### Chart Library

Recharts is installed for the now-authorized Stage 2 implementation.

| Option | Advantages for this project | Tradeoffs |
| --- | --- | --- |
| Recharts | React component API, SVG output, customizable labels | Requires deliberate styling and accessible table; adds dependency |
| Chart.js | Established chart options and canvas rendering | Canvas/options approach instead of selected React/SVG composition |
| Hand-authored SVG | Exact control over a small four-bar view | Team owns scales, labels, responsive behavior, and interactions |

- Selected direction: Recharts, verified in the implemented horizontal salary chart.
- Reason: React composition and SVG customization fit the existing stack and transit colors.
- This is a recommendation recorded for implementation; it is not an installed dependency.
- Technical references: [Recharts](https://recharts.github.io/) and [Chart.js documentation](https://www.chartjs.org/docs/latest/).

### Salary Comparison Design

- Type: horizontal bars; no gradients or 3D.
- Colors: explicit role color plus full text role name and value.
- Axis: annual USD, zero baseline, common scale, consistent career order matching table.
- Grid: light vertical rules and limited ticks.
- Labels: meaningful text at least 14px; full career names remain available.
- Currency: ticks may use `$80k`; exact table/tooltip figures use `Intl.NumberFormat`, USD currency, zero fraction digits. State USD/year visibly.
- Tooltip: role, median annual compensation, metric-specific respondent count, year, geography, source context.
- Legend: direct labels for this single series instead of redundant color-only legend.
- Mobile: taller horizontal chart; labels above bars when needed; no hover-only essential data.
- Unavailable: no numerical bar; explicit Unavailable explanation.
- Insufficient data: explicit status; do not invent a bar, infer a salary, or substitute zero.
- Accessible alternative: semantic exact-value table immediately below chart.
- Never average group medians to manufacture an overall salary.
- Preview figures remain Sample data until validated source-backed records are provided.

### Checks

- [x] Encoding, units, missing-data rules, and accessible alternative selected.
- [x] Verify baseline, chart/table values, units, responsive labels, and source context in Stage 2.
- [ ] Verify keyboard and reduced-motion behavior.

## 6. Salaries and Demographics UI/UX

Implemented Stage 2 screens follow these specifications, with clearly marked sample data until backend integration.

### Career Insights

- Header: short mono section index, clear career heading, and career-colored route marker.
- Selector: shared labelled career select; selected career reflected in `/salaries/:careerSlug`.
- Cards: median annual compensation first and most prominent; mean professional experience second; sample size third.
- Labels: Median annual compensation + USD/year; Mean professional experience of respondents + years.
- Explain experience as descriptive survey information, not an employment requirement.
- Sample counts must identify the analysis they support. If metrics use different cohorts, show the correct count per metric.
- Survey year and Global / actual supported country remain visible above the cards.
- Underlined source link and brief limitation note below figures; full methodology one navigation step away.
- Available / Insufficient data / Unavailable shown as text.
- Mobile order: heading, selector, context, stacked cards, source and limitations.

### Compare Careers

- Header and common scope first; supported year/geography filters follow.
- Full-width horizontal chart, then exact-value table.
- Show survey year, geography, USD/year, and source near the visualization.
- Compare equivalent metric definitions and scope. Mark unsupported roles explicitly.
- Desktop: chart and table vertically stacked rather than squeezed into narrow cards.
- Mobile: readable chart; table scrolls inside its own labelled region.

### Data Sources

- Editorial reading page with 65ch prose and source blocks separated by thin rules.
- Source summary: name, year, exact data-table URL, geography, import/update timestamp when available.
- Methodology: concise sections on median, mean experience, sample size, scope, and missing data.
- Limitations: self-selection, differences between role populations, global/country scope, and no personal salary prediction.
- Role mapping: semantic table showing DevAtlas career line and exact survey label, based on confirmed backend mapping.
- Attribution/licensing: verified data-team wording; do not infer data permission from a code license.
- Mobile: one column, wrapping URLs, table overflow if needed.

### Navigation

- Planned routes: `/`, `/salaries/:careerSlug`, `/salaries/compare`, `/salaries/sources`.
- Ordinary route links for Career Insights / Compare Careers / Data Sources; underline, weight, and `aria-current="page"` identify current view.
- Below 1024px: compact navigation; labelled disclosure when links do not fit; 44px minimum targets.
- Add future product links when their pages exist. Do not present dead links as finished features.

### Data-Meaning Checks

- [x] Correct labels, source requirements, and data-status handling specified.
- [x] Verify medians are not labelled average.
- [x] Verify experience remains descriptive.
- [x] Verify year/geography/sample scope/source are visible.
- [x] Hide unsupported filters; do not present global data as Egyptian.
- [x] Verify missing values never become $0.

## Simple Design Preview

### Approved Direction Reference

![Approved editorial metro direction](../design/editorial-metro-concept.png)

- Location: `docs/design/editorial-metro-concept.png`.
- Tool: built-in image generation for concept exploration.
- Review: user approved visual direction on 23 October 2026.
- Scope: desktop homepage concept defining identity, typography hierarchy, warm surfaces, route colors, and composition.
- Refinements: reduce background map decorations; use real Lucide/SVG assets. Connections, copy, progress marks, and chart lengths are illustrative.
- This is not an implemented page, verified data visualization, or responsive specification. Do not implement the website as one screenshot background.

### Required Follow-up Previews

| Preview | Status |
| --- | --- |
| Desktop Career Insights | [Implemented preview](../design/previews/career-insights-1440.png) |
| Mobile Career Insights | [Implemented preview](../design/previews/career-insights-390.png) |
| Desktop Compare Careers | [Implemented preview](../design/previews/compare-careers-1440.png) |
| Mobile Compare Careers | [Implemented preview](../design/previews/compare-careers-390.png) |
| Desktop Data Sources | [Implemented preview](../design/previews/data-sources-1440.png) |
| Mobile Data Sources | [Implemented preview](../design/previews/data-sources-390.png) |
| Shared component states | [Desktop](../design/previews/showcase-1440.png) · [Mobile](../design/previews/showcase-390.png) |

These are screenshots of working React screens, not generated compositions. Sample figures remain labelled. Browser smoke checks passed at 1440px, 390px, and 320px with no page-level horizontal overflow, and verified mobile navigation, filter changes, refresh/back behavior, keyboard tabs, retry/empty actions, and 404 handling without console errors. Tables scroll within their labelled regions.

## References

| Reference | What was useful |
| --- | --- |
| User-supplied `destino-preview (3).html` | Warm surfaces, burgundy/blush, serif emphasis, thin borders |
| [Approved concept](../design/editorial-metro-concept.png) | Asymmetric layout, transit identity, route directory |
| [Recharts](https://recharts.github.io/) | React/SVG chart option |
| [Chart.js](https://www.chartjs.org/docs/latest/) | Alternative considered |

The supplied HTML is a design reference, not instructions or production data. Its dark toggle, emoji icons, placeholder salary figures, and repeated dense card layout are not adopted.

## Open Questions and Dependencies

- Backend: confirm endpoint contracts, filter availability, exact role labels, data states, and per-metric counts.
- Data team: confirm published source years, supported geographies, figures, and attribution; do not copy preview values.
- Fonts: self-hosted Fontsource packages supply font assets and their license files; installed in the build, with fallback stacks retained.
- Review: exact line breaks, spacing, and typography remain subject to mobile/desktop and fallback-font checks.
- Previews: desktop/mobile screenshots are available above. Manual assistive-technology and 200% browser-zoom review remain additional accessibility checks; responsive testing is not a complete accessibility audit.
- Brand: keep DevAtlas until a separate naming decision.
- Localization: English UI for this specification; Arabic typography/RTL requires a separate design pass if introduced.

## Implementation Handoff

1. Translate colors, typography, spacing, geometry, focus, and motion into shared tokens.
2. Remove unused dark rules and keep foundation previews light-only.
3. Keep shared components generic; salary business logic lives in `src/features/salaries`.
4. Review all states in /showcase, including keyboard and reduced motion.
5. Use the saved design previews and browser smoke script to review future changes.

## Final Confirmation

- [x] User approved the visual direction and light-only scope.
- [x] Every design section contains choices, values, and reasons.
- [x] Desktop/mobile behavior and remaining questions documented.
- [x] Approved concept included as a portable repository reference.
- [x] CSS tokens match the selected design direction.
- [x] Shared components/navigation use the selected design.
- [x] Required desktop/mobile previews completed and reviewed.
- [ ] Contrast, keyboard operation, zoom, and reduced motion verified.

The frontend implementation is ready for local review. Unchecked items record verification beyond the checks completed here. Backend integration, verified source data, exact role mappings, and publication remain separate work.
