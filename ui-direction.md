# User interface direction

## Primary UI reference

For all AIMSCAMS Enterprise UI design and development, use the user-provided
image at `C:\Users\atili\Downloads\system_reference_UI.png` as the primary
visual reference. Apply its overall visual language across screens, including
colors, compact spacing, typography, grid density, headers, buttons, borders and
interaction styling where applicable. This local path may not exist on other
machines; obtain the reference image before visual comparison if unavailable.

The Ext JS screenshot uses dark charcoal surfaces with bright blue headers and
actions. The interface should
feel compact and data-dense, including tables and grouped rows where appropriate.
Use readable light text on dark surfaces and clear visual separation between grid
rows, headers and controls.

Approximate samples from large areas of the supplied JPEG are bright blue
`#04a9f5`, grid surface `#333033`, group header `#444144` and background
`#2e2b2e`. JPEG compression creates color variation; these samples are starting
points, not exact original design tokens. Verify contrast and rendered appearance
before finalizing shared color tokens.

## Layout and technology

Use the old AIMSCAMS system as the reference for page structure, arrangement and
navigation. Apply the screenshot's visual language to that structure rather than
copying unrelated demo content or assuming every demo panel belongs in CAMS.

## System-wide interaction standards

- Keep page and panel headers concise: show the title and relevant actions
  without explanatory taglines. Keep essential form guidance near its fields.
- Present errors inside a consistently padded and aligned state, with a clear
  message and an appropriate recovery action. Preserve accessible announcements
  and distinguish expired sessions from service failures.
- Use compact, consistently aligned data grids with clear headings and row
  separation. Show all fields established by the relevant page inspection.
  Paginate applicable lists at 10 entries per page by default, with a count and
  accessible previous and next controls. Preserve server-side pagination where
  required for scale and do not imply client-side slicing is server pagination.
- Use blue borders for editable fields and searchable selection controls while
  retaining distinct focus, error, and disabled states. Group and align labels,
  fields, and actions across screens.
- Use the Enterprise blue for action buttons throughout the system, including
  secondary actions. Keep disabled and keyboard-focus states recognizable, and
  clearly label destructive actions instead of relying on color alone.
- Open applicable create and edit forms in a clearly titled popup, with cancel
  and save actions. Make popups movable by dragging their headers, with
  keyboard-accessible and single-pointer movement and recenter controls. Keep
  them within the visible viewport and usable on narrow screens; support focus
  management and Escape dismissal when safe.
- Apply these standards throughout Enterprise as pages are implemented or
  refined. A visual pattern does not establish that a workflow, save action,
  permission, or financial operation is complete or safe.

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
