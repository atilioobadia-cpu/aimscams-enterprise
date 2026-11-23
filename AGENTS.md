# Project instructions

Read `CONSTRAINTS.md` before changing this project. Do not weaken its checks to
make work pass. Keep enterprise work separate from the original system.

Before designing or changing any user interface, read `CONSTRAINTS.md` and
`ui-direction.md`. Use the owner-directed PDF reference documented there for
layout and component presentation, and the existing `src/tokens.css` values for
AIMSCAMS colors. Preserve AIMSCAMS route semantics and follow the agreed
technology stack. Apply the available `frontend-design` skill for Enterprise UI work, including
lists, forms, dialogs and shared controls.

For the current PDF-led redesign, that documented reference supersedes the
previous screenshot as the primary layout reference and supersedes the Clients
register as the universal visual template for lists. Keep the remaining project
correctness, accessibility, text, sizing and security requirements unless the
owner explicitly changes them.

## UI text rules

- Do not display "Workspace", "Report data", or
  "Showing records in your granted branch scope." in the dashboard.
- Do not use "records" as a label or link under dashboard metric cards.
- Do not expose developer notes or internal data-model explanations in the UI.
- Use compact, consistently sized fields and concise interface text on future
  pages. Avoid explanatory preview copy when a concise status or disabled action
  communicates the same information.
- Use fixed, non-draggable dialogs without movement controls. This owner
  direction supersedes the dialog movement guidance in `ui-direction.md`.
- Match the height of fields and buttons to the 32px client table data row.
  Avoid mouse-click field highlights while retaining a visible keyboard focus
  indicator.

## System-wide page layout (MANDATORY)

This is a mandatory requirement for all pages in the system. No page may be
considered complete without following this layout pattern.

- Use the Clients register as the mandatory reference layout for all list pages:
  a blue panel header with a bold white title on the left and action buttons
  grouped on the right, followed by filter controls, then a single-line data
  grid with horizontal scroll, column visibility toggle and row actions.
- Keep the same filter row pattern: search input, type/status selectors, clear
  filters button, and a column-visibility toggle after clear filters.
- Use the same tab pattern (Pending/Approved/All or equivalent) above the
  filter row when status filtering is needed.
- Table headers and footer (pagination) must always be visible, even when
  there is no data. The empty state message must be centered.
- Apply the same dialog pattern for all create/edit forms: fixed, non-draggable,
  red X close button at top right, 32px fields, neutral borders, no border
  radius, Back/Next navigation for multi-section forms, and a disabled
  Create/Save button when the backend is not connected.
- No explanatory preview copy or instructional text in the UI. Use concise
  status labels and disabled actions instead.
