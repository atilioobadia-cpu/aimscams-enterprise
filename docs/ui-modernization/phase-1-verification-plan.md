# AIMSCAMS UI Modernization — Implementation and Execution Plan

## Objective

Synchronize every AIMSCAMS page, module, dialog, wizard, report, dashboard, and
state with the approved Applications reference standard, using shared
components and visible in-app browser evidence. The source repository is the
durable project memory; chat history is not an acceptance record.

## Execution principles

1. Work phase-by-phase; later phases never bypass failed earlier gates.
2. Implement shared tokens and components before page-specific migration.
3. Every task records scope, plan, goal, acceptance criteria, evidence, status,
   achievements, blockers, and next action.
4. Open and interact with every route in the visible in-app browser before it
   can pass.
5. No evidence means `UNVERIFIED`, never `PASS`.
6. Any `ISSUE` or `BLOCKED` route prevents phase completion.
7. Run typecheck, build, automated QA, accessibility, security, and visual
   review where applicable.
8. Systemwide completion is absolute: every registered page, exact route,
   nested route, module, dialog, wizard, report, dashboard view, state,
   interaction, and required responsive viewport must have current evidence.
   Partial or representative verification can never be called complete.

## Current handoff

- Source workspace: `C:\Users\atili\aimscams-enterprise`
- App: `http://localhost:5173`
- Phase 0 UI standard: **reopened for systemwide verification**.
- Phase 1 shell CSS: implemented.
- `npm run typecheck`: reported passing at handoff.
- Vite: expected on port 5173.
- OpenCode service: managed port changed to `49888`.
- Verification owner: Codex, using the visible in-app browser.
- Status: **reset to Phase 0 — systemwide verification required**. Do not mark
  any phase complete until the complete system inventory has current evidence
  for every page, route, nested route, module, dialog, wizard, report,
  dashboard view, state, interaction, and required viewport.

## Agent workflow

1. Master orchestrator defines the task and route slice.
2. Frontend developer implements shared or page-specific changes.
3. Backend/security reviewer checks permissions, validation, API/data, and
   failure paths.
4. QA automation runs route and interaction tests.
5. Accessibility specialist checks semantics, keyboard, focus, contrast, and
   motion.
6. Performance/data/release specialist checks rendering, reports, loading,
   exports, and production readiness.
7. UI audit verifier opens the exact route visibly and records evidence.
8. Master orchestrator accepts or rejects the handoff.

No helper may approve its own work.

## Phase execution order

### Foundation

- Phase 0: approve the UI standard and tokens.
- Phase 1: synchronize shell and navigation.
- Phase 2: synchronize loading, empty, error, and permission states.
- Phase 3: synchronize controls and filter toolbars.
- Phase 4: synchronize tables and pagination.
- Phase 5: create the shared dialog shell.
- Phase 6: create the shared wizard shell.
- Phase 7: standardize wizard validation and navigation rules.

### Module migration

- Phase 8: Client and Group workflows.
- Phase 9: Accounts workflows.
- Phase 10: Transactions workflows.
- Phase 11: Accounting workflows.
- Phase 12: Reports and dashboards.
- Phase 13: Requests, Messages, and Campaigns.
- Phase 14: Import and Business Account.
- Phase 15: Settings.

### Final gate

- Phase 16: full route-by-route system verification.

## Per-phase execution loop

1. Inventory affected routes, components, dialogs, and states.
2. Identify legacy implementations and shared replacements.
3. Implement shared primitives first.
4. Migrate affected routes module-by-module.
5. Run typecheck and build.
6. Run automated QA and inspect console/runtime errors.
7. Run accessibility, security, and data/performance review.
8. Open every affected route in the visible in-app browser.
9. Exercise required interactions, including invalid paths.
10. Record `PASS`, `ISSUE`, `BLOCKED`, or `UNVERIFIED`.
11. Fix all issues and repeat verification.
12. Advance only when the phase gate is fully green.

## Verification rules

1. Use the visible in-app browser for current visual evidence. Do not delegate
   the review to OpenCode or another agent.
2. Verify each route in the route checklist and record the observed URL,
   viewport, result, and evidence path or screenshot reference.
3. Check the shell on desktop and responsive widths, including sidebar collapse
   and expansion behavior.
4. Check Mafanikio branding, blue logo, sidebar background, active states,
   navigation icons, hover/focus transitions, borders, shadows, and parent /
   nested navigation consistency.
5. Treat a route as verified only when it is visibly loaded and the expected
   shell and page content are present. A URL change, source inspection, or
   automated test alone is insufficient for visual acceptance.
6. Record failures and blockers instead of silently skipping them. If browser
   control is unavailable, report that fact and leave Phase 1 incomplete.
7. Maintain a route-and-surface inventory covering the whole system, not only
   the current phase's representative routes. Each item must be opened and
   interacted with visibly by Codex, with URL, viewport, timestamp, result,
   and evidence recorded.
8. If any inventory item is missing evidence or has `UNVERIFIED`, `ISSUE`, or
   `BLOCKED` status, the phase remains open and the system must not be called
   done, complete, verified, or passed.
9. Agents cannot approve their own implementation. Their reports are
   implementation or review inputs only; Codex performs visible acceptance and
   the orchestrator records the gate decision.

## Phase gate

Phase 1 may be marked complete only when:

- every top-level and nested route in the checklist has current evidence;
- desktop and responsive sidebar behavior have been observed;
- no unresolved shell styling or navigation blocker remains;
- `npm run typecheck` and the applicable automated checks are recorded;
- the evidence log identifies the browser, viewport, timestamp, and result; and
- any exceptions are explicitly approved and documented.

## Completion condition

The project is complete only when every registered route, nested route, dialog,
wizard, report, dashboard view, and state is `PASS` with current visible
in-app-browser evidence and cross-role agreement.

## Evidence record

Append verification entries to `phase-1-route-checklist.md` or link a dated
evidence report in this directory. Keep screenshots and other large artifacts
under the repository's existing evidence directories; do not rely on a local
browser cache or chat attachment as the only record.
