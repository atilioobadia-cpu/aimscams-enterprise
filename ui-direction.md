# User interface direction

## Primary layout and interaction reference

For the current AIMSCAMS Enterprise UI redesign, use the user-provided PDF
`C:\Users\atili\Downloads\Return_Filing_and_Payment_User_Manual_(1)_New.pdf`
as the primary reference for page structure, navigation, lists, forms, dialogs,
notifications and document previews. Match its layout and component presentation
where a comparable screen exists, while preserving AIMSCAMS terminology,
workflow meaning and product identity. The PDF is an external reference and
should not be copied into this repository.

Use the existing color tokens in `src/tokens.css` as the authoritative AIMSCAMS
palette. Do not adopt the reference portal's yellow/black colors, logo, names or
domain-specific content. For screens that the manual does not show, use the
closest layout pattern from the manual and the current AIMSCAMS route semantics.
The manual shows desktop screens only; adapt those layouts for mobile while
preserving their hierarchy and workflow.

This owner-directed reference supersedes the earlier screenshot choice as the
layout reference for this redesign. The earlier screenshot may inform the
current palette only where its values agree with `src/tokens.css`.

## Layout and technology

Use the supplied PDF identified above as the layout reference for page structure,
arrangement and navigation. Use existing AIMSCAMS routes and page meaning for
product content. Apply the current AIMSCAMS palette from `src/tokens.css`; do not
copy the reference portal's colors, logo or unrelated content. Keep the agreed
stack: React, TypeScript and Vite on the frontend, ASP.NET Core and Entity
Framework Core on the backend, and PostgreSQL for the database. The PDF does not
require switching to its underlying technology.

## System-wide interaction standards

- Keep page and panel headers concise: show the title and relevant actions
  without explanatory taglines. Keep essential form guidance near its fields.
- Present errors inside a consistently padded and aligned state, with a clear
  message and an appropriate recovery action. Preserve accessible announcements
  and distinguish expired sessions from service failures.
- Keep one concise page title and omit redundant subtitles. For list pages,
  place a leading search icon and placeholder inside the search input; show an
  S/N sequence first in the grid; keep pagination and the row-count selector
  attached to the grid; open the record detail popup directly on row activation
  when applicable; and use an unboxed vertical ellipsis for row actions.
- Use the shared `PopupSelect` for dropdowns in filters, table pagination and
  creation/edit wizards. The open menu shows the current selection, follows the
  AIMSCAMS palette, and supports keyboard selection and dismissal.
- Keep the column visibility menu consistent across lists, with distinct checked
  and unchecked checkbox states and hover and keyboard focus feedback. Keep each
  column label unboxed and omit a visible chooser heading. Animate opening and
  closing smoothly while respecting reduced motion.
- Use compact, consistently aligned data grids with clear headings and row
  separation. Show all fields established by the relevant page inspection.
  Paginate applicable lists at 10 entries per page by default, with a count and
  accessible previous and next controls. Keep the pagination visible for empty
  lists too, and show 10 as the first option in the row-count menu. Preserve
  server-side pagination where required for scale and do not imply client-side
  slicing is server pagination.
- Style shared Previous/Next pagination controls as compact rounded buttons with
  directional icons and visible labels. Keep page status readable and preserve
  keyboard focus and disabled states.
- Use blue borders for editable fields and searchable selection controls while
  retaining distinct focus, error, and disabled states. Group and align labels,
  fields, and actions across screens.
- Align wizard labels and controls consistently. Use the shared popup dropdown
  treatment for wizard selects and retain visible keyboard focus states.
- Use the Enterprise blue for action buttons throughout the system, including
  secondary actions. Keep disabled and keyboard-focus states recognizable, and
  clearly label destructive actions instead of relying on color alone.
- Give prominent page actions a relevant icon beside a visible label. Keep the
  primary action filled and the secondary action surface-based with a blue
  border or accent, using consistent spacing, shape and focus states.
- Use the shared compact `ActionButton` pattern for create/save/cancel/submit
  and wizard navigation. Keep action buttons at 32px with a relevant icon and
  visible label; reserve icon-only buttons for familiar controls with an
  accessible name.
- Open applicable create and edit forms in a clearly titled popup, with cancel
  and save actions. Make popups movable by dragging their headers, with
  keyboard-accessible and single-pointer movement and recenter controls. Keep
  them within the visible viewport and usable on narrow screens; support focus
  management and Escape dismissal when safe.
- Open and close entry detail and create/edit dialogs with a brief, subtle flip
  and fade transition; honor reduced-motion preferences.
- Apply these standards throughout Enterprise as pages are implemented or
  refined. A visual pattern does not establish that a workflow, save action,
  permission, or financial operation is complete or safe.
- Style create/edit wizard and form dialogs after the page 19 reference: place
  the form title in black at upper left on a white header and the current AIMSCAMS logo plus close control
  at upper right; keep the form body structured and scrollable; anchor an action
  footer with product copyright on the left and compact form actions on the
  right. Use subtle AIMSCAMS blue accents for section markers, hover and focus
  states, and distinguish filled primary actions from surface-based secondary
  actions. Do not show a personal developer name in the footer or adopt the
  reference portal's colors or branding.

Keep the agreed stack: React, TypeScript and Vite on the frontend, ASP.NET Core
and Entity Framework Core on the backend, and PostgreSQL for the database.
The screenshot does not require switching to Ext JS.

## Current status

This document records the requested direction; it does not mean the existing
screens have already been restyled or visually matched. The sign-in screen is
an incomplete implementation, not production-ready. The dashboard header shows
a profile menu when the session endpoint confirms a user; logout and session
restoration have been exercised in browser tests with simulated responses, not
a verified real email-OTP session. Branch selection, language switching,
profile phone and groups are not connected. Verify future UI changes in a
browser against the relevant old-system screen and the screenshot's color
reference.
