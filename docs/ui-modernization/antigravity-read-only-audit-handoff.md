# Antigravity Read-Only Audit Handoff

## Mission

Perform a read-only, evidence-based audit of AIMSCAMS Enterprise. Return findings and recommendations only. Do not edit files, commit, deploy, migrate databases, create or modify data, send messages, or change server configuration. Preserve the existing working tree.

This audit is an independent review input. It does not replace the required visible in-app-browser acceptance review by the primary Codex agent, and it must not mark any route or project phase PASS based on code inspection alone.

## Source project

- Checkout: `C:\Users\atili\aimscams-enterprise`
- Stack: React, TypeScript, Vite; ASP.NET Core/C# and Entity Framework Core; PostgreSQL.
- Check `AGENTS.md`, `CONSTRAINTS.md`, and `ui-direction.md` before reviewing. They define project boundaries and UI direction.
- Current source has a dirty working tree (`.gitignore` was modified when this handoff was prepared). Do not reset, clean, switch branches, or overwrite any user changes. Recheck `git status --short` before and after your review.

### Top-level directory map

- `src/` — frontend routes, modules, shared UI, styles, tokens, and client data flows.
- `backend/` — ASP.NET Core API and domain/infrastructure source.
- `backend.tests/` — API tests.
- `backend.*.integration/` — integration projects for accrual, dashboard defaults, reporting, transactions, and related behavior.
- `tests/` — frontend/browser test source.
- `tools/` — local database/API startup and maintenance scripts. Do not run scripts during this read-only audit.
- `deploy/` — deployment configuration and operating notes.
- `docs/` — architecture, audit, modernization plans, and project documentation.
- `ui-evidence/`, `evidence/`, `test-results/` — evidence and generated artifacts. Treat these as read-only; do not regenerate or replace them.
- `.github/` — CI workflow and repository automation.
- `aimscams-regulatory-intelligence/` — regulatory research material; verify authority/date and distinguish research from approved product rules.

### Audit source documents

- `docs/ui-modernization/phase-1-verification-plan.md` — phase plan, gates, and current handoff.
- `docs/ui-modernization/phase-1-route-checklist.md` — route-by-route verification checklist.
- `docs/ui-modernization/full-route-inventory.txt` — route inventory.
- `docs/ui-modernization/phase-1-evidence-log.md` — existing verification notes; check dates and status.
- `docs/ui-modernization/system-audit-findings.md` — historical development audit findings. These may be stale; reproduce before relying on them.
- `docs/ui-modernization/systemwide-route-code-audit.md` and `.csv` — source audit artifacts.
- `docs/ui-modernization/route-component-usage.csv` — route/component mapping.
- `docs/ui-modernization/ui-component-motion-inventory.md` — shared UI/motion inventory.
- `docs/ui-modernization/erpnext-design-adoption-reference.md` — ERPNext design reference notes.

### Documentation conflict to resolve

`README.md` says the repository has only a frontend/backend foundation and no business application. The current phase plan and route inventory describe a multi-module implementation and say systemwide verification remains open. Treat the README as potentially stale. Inspect the current source, route table, tests, and dated evidence, and report this documentation inconsistency rather than assuming either statement is current.

## Visual references

### Wakandi screenshot corpus

- Root: `F:\Wakandi`
- Current scan found 145 `FULL.png` screenshots. No `pages.json` exists at the corpus root.
- Screens are organized into route-like folders with screenshots such as `FULL.png` and timestamped captures. Find the relevant folder first; do not infer a missing screen from a neighboring page.
- Use these images as visual evidence for layout and behavior. Preserve AIMSCAMS terminology, Mafanikio branding, and AIMSCAMS color tokens; do not copy Wakandi branding or customer data.

### Local Frappe/ERPNext source

- WSL distribution/user context: WSL user `unix`.
- Bench checkout: `/home/unix/frappe-bench`.
- Frappe source example: `/home/unix/frappe-bench/apps/frappe/frappe/public/js/frappe/views/dashboard/dashboard_view.js`.
- Additional dashboard source exists under `/home/unix/frappe-bench/apps/frappe/frappe/core/page/dashboard_view/`.
- Inspect this local checkout directly through WSL when needed. The owner explicitly wants local source inspection, not GitHub as a substitute. Do not run migrations, bench install/update commands, or modify the checkout.

## Local development endpoints (verify before use)

These are documented development endpoints, not production credentials or a guarantee that services are currently running:

- Frontend: `http://localhost:5173`
- API: `http://127.0.0.1:5042`
- Development PostgreSQL: port `55440`, database `aimscams_enterprise_dev` (historical configuration; verify current target before any connection).
- The API health endpoints are documented in `README.md`: `/health/live` and `/health/ready`. A successful health response is not proof of correct database contents or complete product behavior.
- `tools/start-enterprise-api.ps1` and `tools/start-enterprise-db.ps1` are references only. Do not start, stop, or restart services during this audit.

## Credentials and data safety

No passwords, tokens, private keys, DPAPI material, credential-file paths, or application login details are included here. Do not inspect or dump `.env` files, process/user environment variables, Windows credential stores, DPAPI files, browser storage state, shell history, or secret-manager contents. Do not include credentials or customer identifiers in findings.

If database inspection is required, stop and ask the owner to provision a separate least-privilege, read-only database identity and deliver its secret through an approved secure channel. Do not use the application's runtime/owner/migration credentials or an already signed-in browser session as a substitute for dedicated audit access. Use read-only transactions and avoid exporting personal or financial data. If no suitable read-only account is provided, mark database-backed checks BLOCKED and continue the source/UI audit.

## Audit method

1. Confirm checkout path, branch, current `git status --short`, and whether the frontend/API are already running. Do not start or stop anything.
2. Read the three governing files (`AGENTS.md`, `CONSTRAINTS.md`, `ui-direction.md`) and the current route checklist.
3. Review routes/components against the route inventory. Separate implementation facts from historical audit claims.
4. Compare relevant desktop screens with exact matching `F:\Wakandi` captures and, where applicable, inspect the local Frappe source for its documented layout/component patterns.
5. Review shared components, tables, forms, dialogs, wizards, page states, permissions, API/data flow, and tests for defects or incomplete behavior. Do not change anything.
6. Report each finding with: severity, exact route/file/line, reproducible observation or source evidence, impact, recommendation, and confidence/limitation. Separate confirmed defects from risks and questions.
7. Mark checks as PASS, ISSUE, BLOCKED, or UNVERIFIED. Do not call the system complete; the canonical plan requires current visible evidence for every registered route/state/interaction and the full phase gate.
8. End with a prioritized recommendations list and any access blockers. Return results to the owner; do not create or edit project files unless separately authorized.

## Known limitations to keep explicit

- A route list, old screenshot, or code review is not current visual verification.
- Empty tables may reflect the selected data/filter; do not invent financial data to populate them.
- Database contents and live configurations must not be inferred from source or a previous dated report.
- The full route inventory is large; identify exact routes and evidence coverage. Do not generalize one route's result to sibling routes.
- Recommendations must preserve maker-checker, branch/institution scope, permission checks, accounting integrity, and integer minor-unit handling.

## Requested output format

Start with a short scope and access summary. Then provide a table with columns:

`Area/route | Status | Evidence | Finding/impact | Recommendation | Confidence`

Include separate sections for security/data access, UI parity, architecture/API, automated coverage, documentation conflicts, and blockers. Do not include secret values, customer PII, or unsupported claims.