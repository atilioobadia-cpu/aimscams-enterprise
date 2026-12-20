# AIMSCAMS UI modernization standard

This is the Phase 0 reference for every AIMSCAMS page, module, report, dialog, and wizard. The Applications module is the visual reference implementation.

## Shared foundation

- Use the tokens in `src/tokens.css`; do not introduce page-specific colors for shared controls.
- Use sentence case for headings, labels, tabs, buttons, table headers, validation, empty, and error messages.
- Use the system blue (`--color-blue`) for active states, primary actions, progress, focus, and branded dialog headers.
- Use rounded surfaces and controls from the shared radius tokens. Remove legacy black headers, double borders, gray label blocks, and blurred backgrounds.
- Use the shared motion timing (`--motion-standard`) for dialogs, tabs, dropdowns, and navigation.

## Page and navigation standard

- Page title and supporting copy use compact spacing.
- Navigation uses icon-led items with one consistent active pill treatment.
- Tabs use compact rounded navigation with a clear active state.
- Route changes and tab changes use smooth transitions without layout jumps.

## Filter and table standard

- Filter bars use compact search, rounded selectors, date controls, clear filters, and column visibility actions.
- Table headers are 12px and bold; rows are compact; grid lines appear only where useful in the header.
- Row selection uses checkboxes where selection is required.
- Sensitive values and statuses use semantic background badges.
- Pagination and rows-per-page controls share one compact layout.

## Dialog and wizard standard

- Dialogs are centered rounded white surfaces with an inset blue Mafanikio header and compact footer.
- Wizards use meaningful icons, blue active steps, green completed steps, and connected progress lines.
- Required fields block progression until complete.
- Validation appears in a centered popup with a direct message and a Close action.
- Dropdown menus remain adjacent to their source field.
- Loading uses only the large centered circular spinner; no loading box, progress bar, or visible “Loading” label.

## Phase gate

Before moving to the next phase, verify the affected routes in the visible in-app browser, run type checking, and confirm that no legacy style remains in the affected surface.
