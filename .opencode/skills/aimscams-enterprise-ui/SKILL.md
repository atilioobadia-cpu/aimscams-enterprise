---
name: aimscams-enterprise-ui
description: Apply AIMSCAMS Enterprise visual and interaction standards to pages, grids, forms, and popups.
license: UNLICENSED
metadata:
  source: custom
  date_added: 2026-11-17
  effort: low
---

# Aimscams Enterprise UI

## When to use

Use for any AIMSCAMS Enterprise interface design, implementation, or visual
review. Pair with the relevant frontend and accessibility skills.

## When not to use

Do not use for backend-only work or for changes to the original AIMSCAMS system.

## Workflow

1. From the Enterprise project root, read `CONSTRAINTS.md` and
   `ui-direction.md`. View the reference screenshot named there and inspect the
   relevant old-system or Wakandi screen for page-specific structure and fields.
2. Apply the system-wide grid, input, pagination, and movable popup standards in
   `ui-direction.md`. Reuse verified shared components where possible. Keep
   unverified page behavior and permissions explicitly unverified.
3. Test the affected interaction using synthetic data. For popups, check dragging,
   movement controls, viewport bounds, focus, Escape, and narrow screens. For
   lists, check the page size, navigation, empty state, and accurate counts.
   Check concise title-only headers and aligned, actionable error states.
4. Render the affected screen in a browser, interact with it, inspect errors, and
   capture a screenshot. Run the applicable project checks and report failures.

## Self-check

- The page follows the screenshot's dark, compact, blue-accented visual language.
- The UI does not imply that an unverified save, permission, or financial
  workflow is complete.
- Keyboard and single-pointer alternatives remain available for dragging.

## Rules

- Apply these requirements to Enterprise only; preserve the original system.
- Do not mark a page complete without its required functional and security
  verification.
