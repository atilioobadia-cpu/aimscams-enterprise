# Project instructions

## Agent responsibilities and completion gate

## Mandatory operating model

### Protect the source

- Work only in `C:\Users\atili\aimscams-enterprise` for source changes.
- Do not edit audit-artifact folders as if they were source.
- Never use `git reset --hard`, broad deletes, or overwrites of unrelated work.
- Run `git status --short` before every implementation batch.

### Phase gates

- Keep the canonical Phase 0–16 execution plan in
  `docs/ui-modernization/phase-1-verification-plan.md`.
- Do not begin Phase N+1 until Phase N is `PASS`.
- `PASS` requires typecheck, build, tests, accessibility/security review, and
  current visible-browser evidence.
- Code inspection and old screenshots are `UNVERIFIED`, not `PASS`.
- A phase or the system may be called `DONE`, `COMPLETE`, or `PASS` only after
  systemwide verification has covered the full registered inventory: every
  page, exact route, nested route, module, dialog, wizard, report, dashboard
  view, loading/empty/error/permission state, required interaction, and
  required responsive viewport. Representative samples or partial route
  sweeps never satisfy this gate.
- If the system is not verified systemwide, it cannot be said to be done.
  Verification must be full: page by page, route by route, module by module,
  interaction by interaction.
- Any inventory item without current visible in-app-browser evidence is
  `UNVERIFIED`; one `UNVERIFIED`, `ISSUE`, or `BLOCKED` item prevents the phase
  and the overall system from being declared complete.

### Responsibility separation

- Orchestrator: defines scope and accepts or rejects handoffs.
- Frontend: implements UI and shared components.
- Backend/security: reviews APIs, validation, permissions, and financial rules.
- QA: runs automated interaction tests.
- Accessibility: reviews keyboard, focus, contrast, and reduced motion.
- Performance/data/release: reviews loading, reports, exports, and production
  behavior.
- UI verifier: opens every exact route visibly and records evidence.
- No helper or implementer may approve its own work.

### Safe execution loop

Inventory routes and legacy components; implement shared tokens and components;
migrate one module at a time; run typecheck, build, and tests; verify the exact
route in visible Chrome; record `PASS`, `ISSUE`, `BLOCKED`, or `UNVERIFIED`;
fix and repeat until the phase gate is green.

Every route, nested route, dialog, wizard, report, dashboard view, and state
needs current evidence. If browser control is unavailable, stop at
`UNVERIFIED`. Preserve existing functionality and backend/security behavior
while modernizing visuals.

### Systemwide verification is mandatory

- Verification is page-by-page, route-by-route, module-by-module, and
  interaction-by-interaction across the entire system.
- Agents may implement, inspect, test, or prepare evidence, but only the
  primary Codex agent performs the required visible browser acceptance review.
- Never describe a partial sweep, representative sample, code inspection,
  automated test, or historical screenshot as systemwide completion.
- The master orchestrator must maintain a complete inventory and publish the
  remaining `UNVERIFIED`, `ISSUE`, and `BLOCKED` items before advancing a gate.

- The primary Codex agent owns Phase 1 verification and must use the visible
  browser when browser evidence is requested.
- Delegated agents and OpenCode may assist with implementation or diagnostics
  only when explicitly requested; they do not replace Codex's visual review.
- Record route-by-route UI evidence in the repository under
  `docs/ui-modernization/` before declaring a phase complete.
- Never mark Phase 1 complete without visible evidence for every route and
  nested route in the Phase 1 checklist, including desktop and responsive
  behavior where required.
- If browser-control tools are unavailable, state that clearly and leave the
  phase incomplete. Do not convert code inspection, automated tests, or prior
  screenshots into a claim of current visual verification.

The current phase handoff and checklist live in
`docs/ui-modernization/phase-1-verification-plan.md` and
`docs/ui-modernization/phase-1-route-checklist.md`.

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
- BANNED UI TEXT (permanent): never show "Workspace", "Report data", "Showing records in your granted branch scope", or the word "records" as a label under numbers. Never show raw error text, stack traces, HTTP codes, enum codes (like REDUCING_BALANCE_EQUAL_INSTALLMENTS), "undefined", "â€—" or developer notes (like "Values are integer minor units") to users.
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

- Use the PDF page 20 register pattern as the mandatory list reference: one
  separate page title without a redundant subtitle; filter controls above the
  table; a leading S/N column; a single-line grid with horizontal scroll; and
  attached count and pagination controls.
- Use a leading search icon with placeholder text inside the search field. Use
  the shared `PopupSelect` component for filter dropdowns, page-size controls,
  and dropdown fields in creation/edit wizard forms. Menus must show the
  selected option, use AIMSCAMS tokens, and support keyboard interaction.
- Column-visibility menus across all lists use the shared interactive checkbox
  treatment: clearly checked/unchecked states, hover and keyboard focus feedback,
  while keeping each column label unboxed and omitting a visible chooser heading.
  Open and close the chooser with a short, smooth animation and respect reduced
  motion preferences. Keep the options easy to scan.
- Keep list pagination visible with the grid, including empty states. Start at
  10 rows per page by default; show 10 as the first visible page-size option in
  every open menu, followed by larger sizes.
- Give pagination controls clear icon-led Previous/Next buttons with visible
  labels, a compact rounded shape, and keyboard-focus and disabled states.
  Preserve accessible names when adapting the controls for narrow screens.
- Give prominent page actions such as Add Client and Add Group a relevant icon
  beside a visible text label. Keep the primary action filled and the secondary
  action surface-based with a blue accent, using consistent spacing, shape,
  hover, pressed, disabled and keyboard-focus states.
- Use the shared `ActionButton` for labeled create, save, cancel, submit and
  wizard navigation actions. Keep standard action buttons compact at the 32px
  control height, use a relevant 15px icon with a visible text label, and retain
  AIMSCAMS colors and accessible focus/disabled states. Use icon-only controls
  only for familiar single-purpose actions with an accessible name.
- For lists with a record detail view, activating a row opens its detail popup
  directly over a dimmed, blurred backdrop. Row actions use the vertical
  ellipsis icon with no filled button background.
- Keep the same filter row pattern: search, relevant selectors, clear filters,
  then the column-visibility toggle when the table supports it.
- Use the same tab pattern (Pending/Approved/All or equivalent) above the
  filter row when status filtering is needed.
- Use the shared AIMSCAMS calendar picker for all date fields in wizards, forms,
  and filter bars. Keep the month popup palette-aware, compact, keyboard
  navigable, and clear about the selected date.
- Table headers and footer (pagination) must always be visible, even when
  there is no data. The empty state message must be centered.
- Apply the same dialog pattern for all create/edit forms: fixed, non-draggable,
  red X close button at top right, dimmed blurred backdrop, 32px fields, neutral
  borders, no border radius, aligned labels and controls, Back/Next navigation
  for multi-section forms, shared dropdown menus, and a disabled Create/Save
  button when the backend is not connected.
- Style wizard and form dialogs after the page 19 reference: use a compact,
  full-width AIMSCAMS blue header with the title, white logo, and close control
  aligned in one row. Keep the form body
  plain and structured without a step banner or decorative fieldset boxes;
  preserve clear focus states and an anchored footer with product copyright at
  lower left and compact actions at lower right. Keep forms responsive and do
  not copy reference branding. Do not show a personal developer name in footers.
- Dialogs for opening entries and create/edit forms use a brief, subtle
  perspective flip and fade on entry and an equally smooth close transition.
  Keep motion short and respect reduced-motion preferences.
- No explanatory preview copy or instructional text in the UI. Use concise
  status labels and disabled actions instead.

- Keep a fixed, visible S/N column first in ordinary record lists, independent
  of column visibility settings. Number rows continuously across pages. Preserve
  meaningful leading columns in hierarchy, schedule, and report views when a
  serial column would obscure their structure; Chart of Accounts is an example.
