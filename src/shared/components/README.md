# Shared Components

Place accessible, business-neutral UI primitives here, such as buttons, cards, selects, tabs, loading states, and error states.

Start components inside a feature and move them here only after real cross-feature reuse.

## Select

All product dropdowns use the shared `Select`: muted surfaces, inset labels, burgundy underline on focus/open, and a scrollable custom listbox. Supply `options` (`value`, `label`, optional `disabled`), a controlled `value` or `defaultValue`, and `onChange(value)`. Supports `id`, `name` (hidden form input), `disabled`, `helperText`, `error`, and ARIA attributes. Keyboard arrows, Home/End, typeahead, Escape, and Tab are supported; disabled options are skipped. Salary screens and the design-system showcase use this same component.
