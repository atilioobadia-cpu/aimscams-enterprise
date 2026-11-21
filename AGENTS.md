# Project instructions

Read `CONSTRAINTS.md` before changing this project. Do not weaken its checks to
make work pass. Keep enterprise work separate from the original system.

Before designing or changing any user interface, read `ui-direction.md` and use
the specified screenshot as the primary visual reference, alongside the old-system
layout and navigation reference and the agreed technology stack. Load the
`aimscams-enterprise-ui` skill for all Enterprise UI work, including lists,
forms, dialogs, and shared controls.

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
