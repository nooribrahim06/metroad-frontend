# Destino — Frontend Design Decisions

## Phase 1: Salaries & Demographics

Use this file to record the UI/UX decisions selected by the frontend team before styling the shared components.

For each section:

1. State the selected values or approach.
2. Give a short explanation of why the choice works for Destino.
3. List any question that still needs approval.

Keep the answers practical and concise. The same decisions must be used in the shared constants, styles, and components.

---

## 1. Colors and Theme

### Theme Support

- Selected option: **Light only**
- Reason: Reduces development complexity, allows us to focus on one polished palette. The warm cream background creates a premium editorial feel inspired by Contributable. Dark mode can be added post-launch if needed.

### Platform Colors

| Purpose | Light value | Short reason |
| --- | --- | --- |
| Primary (accent) | `#006666` (Deep Mineral Teal) | Clean, professional, high-contrast accent inspired by Contributable |
| Primary hover | `#005555` | Slightly darker on interaction |
| Primary pressed | `#004d4d` | Deeper still for active state |
| Accent soft background | `#d2efee` | Subtle tinted background for badges, icon circles |
| Accent glow | `#39bab442` (26% alpha) | Focus rings, button halos |
| Page background | `#faf9f7` (Warm cream) | Warm, editorial, easy on the eyes — not harsh white |
| Card background | `#f6f5f2` (Slightly darker cream) | Distinct surface layer for cards and modals |
| Muted background | `#e7e6e2` (Light warm gray) | Badges, hover states, chart tracks, progress bar tracks |
| Primary text | `#101418` (Near-black) | High contrast, readable headings and body |
| Secondary text | `#474e53` (Dark gray) | Descriptions, inactive nav links |
| Tertiary text | `#5e6468` (Medium gray) | Captions, timestamps, eyebrow labels, disabled text |
| Border (hairline) | `#1014181a` (10% ink opacity) | Subtle dividers, inactive card borders |
| Border (strong) | `#10141833` (20% ink opacity) | Input borders, active card borders, pill buttons |
| Link | `#006666` (= Primary) | Consistent with accent |
| Focus indicator | `0 0 0 4px #39bab442` | Visible glow ring around focused elements |
| Disabled background | `#e7e6e2` | Muted background for disabled controls |
| Disabled text | `#5e6468` | Tertiary text color for disabled labels |

### Career Colors

| Career | Selected color | Short reason |
| --- | --- | --- |
| Backend | `#006666` (Teal) | Primary accent — the "main track" |
| Frontend | `#2a78d6` (Blue) | Distinct, professional, commonly associated with UI |
| DevOps | `#b45309` (Amber/Brown) | Infrastructure feel, warm and grounded |
| AI/ML | `#7c3aed` (Violet) | Creative, futuristic, distinct from other tracks |

### Status Colors

| Status | Selected color | Text or icon used with it |
| --- | --- | --- |
| Success / available | `#047857` on `#d1fae5` bg | ✓ checkmark icon + "Verified" / "Available" label |
| Information | `#006666` on `#d2efee` bg | ℹ info icon + descriptive text |
| Warning / insufficient data | `#b45309` on `#fef3c7` bg | ⚠ warning icon + "Insufficient data" label |
| Error | `#b33830` on `#fee2e2` bg | ✕ cross icon + error message text |
| Neutral / unavailable | `#5e6468` on `#e7e6e2` bg | — dash icon + "Not available" label |

### Checks

- [x] Text is readable against its background.
- [x] Focus indicators are visible.
- [x] Career colors work in the selected light theme.
- [x] Important status is not communicated by color alone.

---

## 2. Fonts and Typography

### Font Selection

- Main font family: **Inter**
- Fallback font stack: `Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif`
- Monospace font: **JetBrains Mono** (`'JetBrains Mono', ui-monospace, Menlo, Monaco, monospace`)
- Serif accent font: **Playfair Display** italic (`'Playfair Display', Georgia, serif`) — used only for emphasized words in `.display` headings
- Reason: Inter is highly readable at all sizes, has tabular-nums support, and is free. JetBrains Mono is developer-friendly for data display. Playfair Display italic adds editorial personality to hero headings (inspired by Contributable's Instrument Serif pattern).

### Typography Scale

| Text role | Size | Weight | Line height | Example use |
| --- | --- | --- | --- | --- |
| Page title (`.display`) | `clamp(2.2rem, 6vw, 4.5rem)` | 600 | 1.08 | Hero headings, letter-spacing: -0.04em |
| Section heading (`.font-display`) | 24px–30px | 500 | 1.2 | Feature card titles, letter-spacing: -0.035em |
| Card heading | 18px–20px | 500 | 1.3 | Card titles inside feature sections |
| Subheading | 16px | 600 | 1.4 | Subsection labels |
| Body text | 16px | 400 | 1.6 | Standard paragraphs and descriptions |
| Small text | 14px | 400 | 1.5 | Card body text, table cells |
| Eyebrow (`.eyebrow`) | 11px | 500 (mono) | 1.2 | Section kickers, uppercase, letter-spacing: 0.12em |
| Badge label | 12px | 500 | 1.2 | Status badges, tag labels |
| Large statistic (`.num`) | 2.6rem (42px) | 500 | 1.0 | Hero counters, tabular-nums, letter-spacing: -0.01em |
| Form label | 14px | 500 | 1.4 | Input labels |

### Checks

- [x] Body text is comfortable to read on mobile and desktop.
- [x] Statistics are easy to scan and compare.
- [x] Small labels remain readable.
- [x] Only the necessary font families and weights are used.

---

## 3. Layout and General Styling

### Spacing

- Selected spacing system: **8px base** with 4px half-step for compact elements
- Reason: 8px grid is the industry standard, provides clean alignment at every level.
- Spacing values: `4, 8, 12, 16, 20, 24, 32, 40, 48, 56, 64, 80, 96`

### Page Layout

| Setting | Selected value | Short reason |
| --- | --- | --- |
| Maximum page width | **1120px** | Matches Contributable; readable line lengths for data-dense pages |
| Header max width | **1600px** | Full-width nav feels spacious on wide screens |
| Mobile page padding | `20px` | Enough breathing room on small screens |
| Tablet page padding | `32px` | Proportional to screen width |
| Desktop page padding | `clamp(20px, 4vw, 40px)` | Fluid scaling |
| Mobile breakpoint | `<768px` | Standard mobile cutoff |
| Tablet breakpoint | `768px – 1023px` | Tablets and small laptops |
| Desktop breakpoint | `≥1024px` | Full desktop layout |

### Component Styling

| Setting | Selected value | Short reason |
| --- | --- | --- |
| Card radius | **16px** (`rounded-2xl`) | Soft, modern, matches Contributable |
| Button radius | **9999px** (`rounded-full`, pill shape) | Distinctive pill buttons, clean and modern |
| Input radius | **10px** (`rounded-xl`) | Slightly rounded, distinct from cards |
| Badge radius | **9999px** (`rounded-full`, pill shape) | Consistent with button pill style |
| Tag radius | **6px** (`rounded-md`) | Compact, utility-like |
| Border style | `1px solid var(--hair)` or `var(--hair-strong)` | Hairline translucent borders, no heavy outlines |
| Small shadow | None (use hairline borders instead) | Depth via surface color + borders, not shadows |
| Elevated shadow | `0 1px 2px #1014180a, 0 12px 32px -18px #09161a2e` | Only for floating elements (dropdowns, search bar) |
| Standard control height | **44px** | Accessible touch target, matches WCAG recommendation |

### Responsive Behavior

- Card-grid behavior on desktop: **Multi-column grid** (2–4 columns depending on content)
- Card-grid behavior on tablet: **2-column grid**
- Card behavior on mobile: **Single column, full-width stack**
- How wide tables should behave on mobile: **Horizontal scroll with fixed first column**
- How long text and source links should wrap: **Wrap normally; URLs truncated with ellipsis if necessary**

---

## 4. Components and Icons

### Icon System

- Selected icon library: **Lucide React**
- Standard icon sizes: `16px` (inline), `18px` (in icon circles), `20px` (mobile tabbar)
- Reason: Lucide is lightweight, consistent stroke-based SVG icons, MIT licensed, and recommended in the project structure docs.

### Shared Components

| Component | Selected design | Required states or notes |
| --- | --- | --- |
| Button | Pill-shaped (rounded-full), 44px height, 14px font-weight-500. Primary: ink bg/bg text. Ghost: transparent bg/hair-strong border. | Default, hover (opacity 0.86), pressed (scale 0.97), focus (glow ring), disabled (muted bg), loading (spinner replaces label) |
| Card | 16px radius, hairline border (var(--hair)), bg-2 background, backdrop-blur optional. Hover: translateY(-2px) + stronger border. Optional radial glow on hover. | Basic and elevated (shadow) treatment |
| Statistic card | Large `.num` value (2.6rem, tabular-nums), label below (13px muted), optional unit and supporting text. | Label, value, unit, supporting text |
| Tabs | Not pill-bar style. Inline underline tabs or segmented pill bar (rounded-full, hair-strong border, p-4px). Active: ink bg/bg text. Inactive: ink-2 text. | Active, inactive, focus, mobile: horizontal scroll |
| Select / dropdown | 44px height, 10px radius, hair-strong border, bg background, 14px text. | Label, focus (accent outline 2px), disabled, error (danger border + message), helper text |
| Filters | Chip pills (rounded-full, mono font, 11px uppercase). Active: accent border + accent-soft bg. Grouped horizontally, wrap on mobile. | Grouping and responsive behavior |
| Badge | Pill-shaped (rounded-full), 12px font-weight-500. Variants: neutral (bg-3), accent (accent-soft), success, warning, error. Always includes text label. | Status text must accompany color |
| Tooltip | 12px radius, bg-2 background, hair-strong border, 12px text, max-width 240px. | Trigger on hover/focus, positioned above by default |
| Loading state | Skeleton rectangles with pulse animation matching component shapes (card skeleton, stat skeleton, text skeleton). | Reserve layout space to prevent content shift |
| Error state | Card with danger accent, clear title (16px bold), helpful message (14px), optional retry button (ghost style). | Message and retry action using shared Button |
| Empty state | Centered layout, 24px icon, title (16px), explanation (14px muted), optional action button. | Explanation and optional action |
| Navigation bar | Sticky top, 64px height, backdrop-blur, hairline border-bottom. Desktop: center pill nav. Mobile: bottom tabbar (56px, 6 columns). | Desktop and mobile behavior |

### Checks

- [x] Keyboard focus is visible.
- [x] Controls are large enough for comfortable interaction.
- [x] Disabled states are clear and non-interactive.
- [x] Form controls have visible labels.
- [x] One consistent icon style is used.
- [x] Emoji are not used as interface icons.

---

## 5. Charts and Data Visualization

### Chart Library

| Library | Advantages | Disadvantages |
| --- | --- | --- |
| Recharts | React-native, declarative API, good defaults, popular | Bundle size (~45KB), limited customization for unusual charts |
| Chart.js + react-chartjs-2 | Small bundle, canvas-based (fast), huge community | Imperative API, harder to style with CSS variables |
| Raw SVG | Full control, smallest bundle, matches Contributable's approach | More manual work, no built-in tooltips/animations |

- Selected library: **Recharts**
- Reason: Best balance of React integration, customization, and development speed. Easy to style with our CSS variables. If we need more control later, we can add raw SVG for specific visualizations.

### Salary Comparison Design

- Selected chart type: **Horizontal bar chart** (comparing 4 career paths side by side)
- How the four career colors will be used: Each bar uses its career color (Teal, Blue, Amber, Violet)
- Axis style: Clean, minimal. Y-axis: career names (14px). X-axis: salary values with `$` prefix, formatted as `$85K`
- Gridline style: Horizontal only, using `var(--hair)` (subtle 10% opacity lines)
- Label style: 13px Inter, tabular-nums for salary values
- Currency format: `$XX,XXX` or `$XXK` for compact display
- Tooltip contents: Career name, median annual salary (USD), mean experience (years), respondent count, survey year
- Legend behavior: Not needed (career names are on the Y-axis). Color-coded labels serve as legend.
- Mobile behavior: Chart stacks vertically; progress-bar style (label above, bar below) replaces horizontal bars
- Unavailable-data behavior: Bar is hidden; row shows "Data not available" in muted text with dash icon
- Insufficient-data behavior: Bar renders with dashed outline, value shows with "~" prefix, tooltip explains low sample size
- Accessible alternative: Data table below the chart with all exact values, always visible

### Checks

- [x] The salary axis begins at zero.
- [x] Career names and values are readable.
- [x] Color is not the only career identifier.
- [x] Exact values are also available in a table.
- [x] Missing data is not displayed as `$0`.
- [x] The chart avoids misleading scales and unnecessary visual effects.

---

## 6. Salaries and Demographics UI/UX

These are design decisions for the feature that will be implemented in Stage 2. Do not implement the complete feature pages during Stage 1.

### Career Insights

- Career selector design: **Chip pills** (rounded-full, career-colored border when active) displayed horizontally above the content area. Active chip fills with career color + white text.
- Statistic-card arrangement: **3-column grid** on desktop (salary, experience, respondents), **stacked** on mobile
- Placement of median annual salary: **Primary stat card** — large `.num` value ($85,000), "Median Annual Salary" label, "USD" unit
- Placement of mean professional experience: **Secondary stat card** — value "8.2 years", "Mean Professional Experience" label, "Survey respondent average" supporting text
- Placement of respondent count: **Third stat card** — value "12,450", "Survey Respondents" label
- Placement of survey year and geography: **Badge row** below stat cards — `Stack Overflow 2026` badge + `Global` geography badge
- Source-link treatment: Small linked text below badges: "View source methodology →" in accent color
- Data-status treatment: Badge showing data freshness: "Updated Oct 2026" (success) or "Insufficient data" (warning)
- Mobile arrangement: Single column, stat cards stack vertically, career selector scrolls horizontally

### Compare Careers

- Chart placement: **Full-width horizontal bar chart** at the top of the section
- Table placement: **Below the chart**, always visible, showing exact values for all 4 careers
- Supported-filter placement: **Above the chart** — geography filter (Select dropdown) and year filter (chip pills)
- Source and limitation-note placement: **Below the table** in a muted card with info icon
- Desktop arrangement: Chart (full width) → Table (full width) → Source note
- Mobile arrangement: Same order, chart switches to vertical progress-bar style

### Data Sources

- Source-summary layout: **Card per source** with source name, URL, date range, and description
- Methodology presentation: **Expandable accordion sections** — "How is median calculated?", "What is included?"
- Limitations presentation: **Callout card** with warning icon — clearly stating "This is global survey data, not Egyptian salary data"
- Role-mapping explanation: **Simple table** showing which survey role maps to which Destino career line
- Mobile arrangement: Cards stack vertically, accordions work as-is

### Navigation

- How users move between Career Insights, Compare Careers, and Data Sources: **Tab bar** (underline style or pill segmented control) fixed at the top of the salaries section
- How the current view is identified: **Active tab** highlighted with accent color underline or filled pill
- Mobile navigation behavior: Tabs scroll horizontally if needed; sticky below the main header

### Data-Meaning Checks

- [x] Median salary is clearly labelled as median.
- [x] Mean experience is described as a survey statistic, not a job requirement.
- [x] Survey year, geography, and source remain visible.
- [x] Unsupported filters are not shown.
- [x] Global data is not presented as Egyptian salary data.
- [x] Missing observations are not treated as zero.

---

## Simple Design Preview

A simple preview is required so the team can confirm that the selected decisions work together.

The preview may be created using Figma, Penpot, Excalidraw, Canva, or another clear visual format. Figma is preferred but not required.

Provide:

- Desktop preview of Career Insights
- Mobile preview of Career Insights
- Desktop preview of Compare Careers
- Mobile preview of Compare Careers
- Desktop preview of Data Sources
- Mobile preview of Data Sources
- Shared-component preview showing the important states

Mark unapproved statistics as sample data.

- Preview link or location: HTML mockup available at `destino-preview.html` in project artifacts
- Tool used: Hand-coded HTML/CSS mockup

---

## References

| Reference link | What was useful |
| --- | --- |
| [contributable.vercel.app](https://contributable.vercel.app/) | Complete design language: warm light backgrounds, teal accent, hairline borders, editorial serif italic headings, pill buttons, card hover effects, typography hierarchy (display/eyebrow/num), responsive patterns |
| [Inter font](https://rsms.me/inter/) | Primary sans-serif font, variable weight, tabular-nums support |
| [Lucide Icons](https://lucide.dev/) | Consistent stroke-based SVG icon library |

Do not copy another product's complete layout or visual identity.

---

## Open Questions

- Final logo design and brand mark for Destino (deferred to later)
- Whether to add dark mode support post-launch
- Exact chart library configuration and custom theme values
- Mobile bottom tabbar: which 5–6 items to show

---

## Final Confirmation

- [x] Every section contains a selected choice and a short reason.
- [ ] The constants file uses the approved values recorded here.
- [ ] Shared components use the same values and naming.
- [ ] The preview matches the recorded decisions.
- [x] Desktop and mobile behavior are explained.
- [x] Remaining questions are listed clearly.
