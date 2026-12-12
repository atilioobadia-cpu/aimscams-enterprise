# AIMSCAMS Enterprise UI redesign reference

**Status:** Phase 0 design baseline
**Owner direction:** Match the supplied system screenshots for layout and component presentation; retain AIMSCAMS's current color palette and branding.
**Copyright:** Copyright © Alpha Integrated Management System. Developer: Atilio Obadia.

## Source references

- **Layout and interaction reference:** `C:\Users\atili\Downloads\Return_Filing_and_Payment_User_Manual_(1)_New.pdf` (23 pages). The PDF is a user-provided reference and remains outside this repository; do not copy it into the repository.
- **Color reference:** the existing AIMSCAMS Enterprise tokens in `src/tokens.css`. These are authoritative for the redesign. Do not adopt the reference portal's yellow/black branding or its text/content.
- **Product and workflow source:** existing AIMSCAMS routes and page labels. Preserve AIMSCAMS terminology and intended workflows.

## What to carry over from the reference

Use the manual's screenshots as the visual blueprint for the application shell and page composition:

- Persistent top application header and left-side module navigation.
- Compact, task-oriented content areas, with a clear relationship between page title, controls, data and actions.
- Dense but legible list and table screens, including selection, status and row-level actions where shown.
- For the Client register, use the page 20 Bill Management pattern: a separate page heading, filters above a horizontally scrollable list, an S/N sequence, and paging controls attached to the list. Selecting a row opens its profile in a dialog with a blurred, dimmed backdrop; keep row actions as a vertical ellipsis without a filled button box.
- Apply the same interaction baseline across all modules: a single page title without a redundant subtitle; search icon inside the search field with placeholder text; selected-option dropdown menus for filters and pagination; a leading S/N column; direct row-to-detail popup behavior where details exist; and unboxed vertical ellipsis row actions.
- Use the shared `PopupSelect` component for filter, page-size and creation-wizard dropdowns. Creation wizards use the same dropdown menu treatment, with aligned labels and controls, keyboard operation, and the existing fixed modal with a blurred, dimmed backdrop.
- Grouped, aligned form fields and section-based workflows; follow the reference's placement of actions and supporting panels when a comparable screen exists.
- Consistent modal/confirmation treatment, notification affordances and document/print previews where applicable.
- Reuse the nearest reference pattern for AIMSCAMS screens that are not pictured. Do not invent a new visual system for individual modules.

The reference is desktop-only. Keep the desktop composition faithful while adapting it for smaller screens: collapse navigation into a usable drawer, preserve access to table data with responsive overflow or an appropriate narrow-screen presentation, stack form fields, and keep dialogs within the viewport.

## AIMSCAMS color and brand tokens

Keep current tokens from `src/tokens.css`; this is a design-preservation requirement, not a request to change the palette. Current core values include:

| Purpose | Current token/value |
| --- | --- |
| App background | `--color-app-bg: #1e1e1e` |
| Surfaces | `--color-surface: #2b2b2b`; `--color-surface-2: #303030`; `--color-surface-3: #333333`; `--color-surface-4: #3a3a3a` |
| Sidebar/sub-navigation | `--color-sidebar: #2b2b2b`; `--color-subnav: #262626` |
| Borders | `--color-border: #3f3f3f`; `--color-border-strong: #555555` |
| Main/muted text | `--color-text: #f5f5f5`; `--color-text-muted: #bdbdbd`; `--color-text-dim: #a3a3a3` |
| Primary blue | `--color-blue: #03a9f4`; `--color-blue-panel: #006da3`; `--color-blue-strong: #039be5` |
| App bar | `--color-appbar: #03a9f4` |
| Status colors | success `#81c784`; warning `#ffb74d`; danger `#ef9a9a` |

Treat the token file as the source of truth if values change. Avoid one-off color literals when shared tokens apply. Check contrast and visible focus states as screens are implemented.

## Scope and guardrails

- This is a frontend UX/UI redesign. It does not imply backend, database, financial-rule, authorization or API changes.
- Keep synthetic/sample UI data where the application currently uses it. Do not add real customer information.
- Preserve existing AIMSCAMS route names, content meaning and workflow semantics; the PDF supplies presentation patterns, not product content.
- Continue to follow `CONSTRAINTS.md`, accessibility expectations, project text rules, and the current field/control sizing and dialog behavior requirements unless the owner explicitly changes them.
- The new PDF-led layout direction supersedes the earlier visual-reference choice for this redesign. The current AIMSCAMS palette remains unchanged.

## Module-to-pattern map

| AIMSCAMS module | Reference pattern to apply |
| --- | --- |
| Dashboard | Portal landing/dashboard composition, summary panels, charts and clear module entry points; retain AIMSCAMS metrics and labels. |
| Client | Page 20 register/list pattern, S/N sequence, filters, row-opened profile dialog, vertical row actions and create/edit form presentation. |
| Accounts: Applications | Work queue/list plus application review and grouped form/detail workflow. |
| Accounts: Loans | Loan register, status/context presentation, loan detail and relevant forms. |
| Accounts: Savings | Savings register, account detail and relevant forms. |
| Transactions: Teller, Online, All | Consistent transaction registers with filters, status, row actions, detail and confirmation states as applicable. |
| Accounting: Chart of accounts, Entries, Ledger entries, Asset types, Fixed asset, Reports | Apply the reference's compact registers, grouped forms, detail/preview and report-output patterns according to each existing AIMSCAMS page. |
| Requests | Queue/list and request detail/status treatment. |
| Messages | Inbox/list, message detail and compose presentation. |
| Campaigns: Run campaign, Active campaigns | Guided setup/action form and active-campaign list/status pattern. |
| Reports: Loan, Savings, Transactions, Client, MSP, Statement | Report selection/filter area, results presentation and print/export preview where the current page supports it. |
| Import: Member, Account, Transaction | Import setup, field/mapping preview, validation/status and completion presentation; do not change import behavior in a visual pass. |
| Business account | Existing account workspace/tab structure using the reference's header, panel, form and table presentation. |
| Settings: General, Accounting, Branches, Products, Policies, Auto debit, Users, Roles, Services | Reuse compact list, grouped settings form, detail and confirmation patterns consistently. |

## Delivery sequence

1. Phase 0: record the reference, preserve the palette, map page patterns and establish an isolated redesign branch.
2. Phase 1: shared shell and reusable UI presentation.
3. Redesign one module at a time, reviewing and committing each module before moving on. Start with Client, then Accounts, Transactions, Accounting, Requests, Messages, Campaigns, Reports, Import, Business account, and Settings.
4. Redesign Dashboard last, after the module patterns are settled, then finish with a responsive and cross-module consistency review.
