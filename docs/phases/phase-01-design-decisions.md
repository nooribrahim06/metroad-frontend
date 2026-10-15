# DevAtlas — Frontend Design Decisions

## Phase 1: Salaries & Demographics

Use this file to record the UI/UX decisions selected by the frontend team before styling the shared components.

For each section:

1. State the selected values or approach.
2. Give a short explanation of why the choice works for DevAtlas.
3. List any question that still needs approval.

Keep the answers practical and concise. The same decisions must be used in the shared constants, styles, and components.

---

## 1. Colors and Theme

### Theme Support

- Selected option: Light only / Dark only / Light and dark
- Reason:

### Platform Colors

| Purpose | Light value | Dark value | Short reason |
| --- | --- | --- | --- |
| Primary |  |  |  |
| Primary hover |  |  |  |
| Primary pressed |  |  |  |
| Secondary |  |  |  |
| Page background |  |  |  |
| Card background |  |  |  |
| Muted background |  |  |  |
| Primary text |  |  |  |
| Secondary text |  |  |  |
| Border |  |  |  |
| Link |  |  |  |
| Focus indicator |  |  |  |
| Disabled background |  |  |  |
| Disabled text |  |  |  |

### Career Colors

| Career | Selected color | Short reason |
| --- | --- | --- |
| Backend |  |  |
| Frontend |  |  |
| DevOps |  |  |
| AI/ML |  |  |

### Status Colors

| Status | Selected color | Text or icon used with it |
| --- | --- | --- |
| Success / available |  |  |
| Information |  |  |
| Warning / insufficient data |  |  |
| Error |  |  |
| Neutral / unavailable |  |  |

### Checks

- [ ] Text is readable against its background.
- [ ] Focus indicators are visible.
- [ ] Career colors work in both selected themes.
- [ ] Important status is not communicated by color alone.

---

## 2. Fonts and Typography

### Font Selection

- Main font family:
- Fallback font stack:
- Optional monospace font:
- Reason for the selection:

Inter, Archivo, and Manrope are suggested starting points, but the team may choose another suitable font.

### Typography Scale

| Text role | Size | Weight | Line height | Example use |
| --- | --- | --- | --- | --- |
| Page title |  |  |  |  |
| Section heading |  |  |  |  |
| Card heading |  |  |  |  |
| Subheading |  |  |  |  |
| Body text |  |  |  |  |
| Small text |  |  |  |  |
| Form label |  |  |  |  |
| Badge label |  |  |  |  |
| Large statistic |  |  |  |  |

### Checks

- [ ] Body text is comfortable to read on mobile and desktop.
- [ ] Statistics are easy to scan and compare.
- [ ] Small labels remain readable.
- [ ] Only the necessary font families and weights are used.

---

## 3. Layout and General Styling

### Spacing

- Selected spacing system:
- Reason:
- Spacing values:

An 8px spacing system is suggested. A smaller 4px step may be included for compact details.

### Page Layout

| Setting | Selected value | Short reason |
| --- | --- | --- |
| Maximum page width |  |  |
| Mobile page padding |  |  |
| Tablet page padding |  |  |
| Desktop page padding |  |  |
| Mobile breakpoint |  |  |
| Tablet breakpoint |  |  |
| Desktop breakpoint |  |  |

### Component Styling

| Setting | Selected value | Short reason |
| --- | --- | --- |
| Card radius |  |  |
| Button radius |  |  |
| Input radius |  |  |
| Badge radius |  |  |
| Border style |  |  |
| Small shadow |  |  |
| Elevated shadow |  |  |
| Standard control height |  |  |

### Responsive Behavior

- Card-grid behavior on desktop:
- Card-grid behavior on tablet:
- Card behavior on mobile:
- How wide tables should behave on mobile:
- How long text and source links should wrap:

---

## 4. Components and Icons

### Icon System

- Selected icon library:
- Standard icon sizes:
- Reason:

Lucide Icons is suggested, but the team may propose another consistent SVG icon library.

### Shared Components

For each component, briefly describe the selected appearance and important behavior.

| Component | Selected design | Required states or notes |
| --- | --- | --- |
| Button |  | Default, hover, pressed, focus, disabled, loading |
| Card |  | Basic and elevated treatment |
| Statistic card |  | Label, value, unit, supporting text |
| Tabs |  | Active, inactive, focus, mobile behavior |
| Select / dropdown |  | Label, focus, disabled, error |
| Filters |  | Grouping and responsive behavior |
| Badge |  | Status text must accompany color |
| Tooltip |  | Trigger, position, and content style |
| Loading state |  | Spinner or skeleton |
| Error state |  | Message and retry action |
| Empty state |  | Explanation and optional action |
| Navigation bar |  | Desktop and mobile behavior |

### Checks

- [ ] Keyboard focus is visible.
- [ ] Controls are large enough for comfortable interaction.
- [ ] Disabled states are clear and non-interactive.
- [ ] Form controls have visible labels.
- [ ] One consistent icon style is used.
- [ ] Emoji are not used as interface icons.

---

## 5. Charts and Data Visualization

### Chart Library

Briefly compare the considered options.

| Library | Advantages | Disadvantages |
| --- | --- | --- |
| Option 1 |  |  |
| Option 2 |  |  |
| Optional third option |  |  |

- Selected library:
- Reason for the final selection:

### Salary Comparison Design

- Selected chart type:
- How the four career colors will be used:
- Axis style:
- Gridline style:
- Label style:
- Currency format:
- Tooltip contents:
- Legend behavior:
- Mobile behavior:
- Unavailable-data behavior:
- Insufficient-data behavior:
- Accessible alternative:

A horizontal bar chart is suggested for comparing the four career paths.

### Checks

- [ ] The salary axis begins at zero.
- [ ] Career names and values are readable.
- [ ] Color is not the only career identifier.
- [ ] Exact values are also available in a table.
- [ ] Missing data is not displayed as `$0`.
- [ ] The chart avoids misleading scales and unnecessary visual effects.

---

## 6. Salaries and Demographics UI/UX

These are design decisions for the feature that will be implemented in Stage 2. Do not implement the complete feature pages during Stage 1.

### Career Insights

- Career selector design:
- Statistic-card arrangement:
- Placement of median annual salary:
- Placement of mean professional experience:
- Placement of respondent count:
- Placement of survey year and geography:
- Source-link treatment:
- Data-status treatment:
- Mobile arrangement:

### Compare Careers

- Chart placement:
- Table placement:
- Supported-filter placement:
- Source and limitation-note placement:
- Desktop arrangement:
- Mobile arrangement:

### Data Sources

- Source-summary layout:
- Methodology presentation:
- Limitations presentation:
- Role-mapping explanation:
- Mobile arrangement:

### Navigation

- How users move between Career Insights, Compare Careers, and Data Sources:
- How the current view is identified:
- Mobile navigation behavior:

### Data-Meaning Checks

- [ ] Median salary is clearly labelled as median.
- [ ] Mean experience is described as a survey statistic, not a job requirement.
- [ ] Survey year, geography, and source remain visible.
- [ ] Unsupported filters are not shown.
- [ ] Global data is not presented as Egyptian salary data.
- [ ] Missing observations are not treated as zero.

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

- Preview link or location:
- Tool used:

---

## References

Optional references may be included for inspiration.

| Reference link | What was useful |
| --- | --- |
|  |  |
|  |  |
|  |  |

Do not copy another product's complete layout or visual identity.

---

## Open Questions

- List decisions that still need approval.
- List missing information needed from the backend or project lead.

---

## Final Confirmation

- [ ] Every section contains a selected choice and a short reason.
- [ ] The constants file uses the approved values recorded here.
- [ ] Shared components use the same values and naming.
- [ ] The preview matches the recorded decisions.
- [ ] Desktop and mobile behavior are explained.
- [ ] Remaining questions are listed clearly.
