# Blockers and decisions

## Blockers

| Id | Class | Description | Impact | Workaround / next step | Status |
|---|---|---|---|---|---|
| B-001 | A - external | Live Wakandi report subpages are not reachable from the sidebar directly; each hub must be opened to discover its report list. | Report inventory stays `unverified` until each hub is inspected. | Inspect hubs in Phase 11 order and record each report route in the tracker. | Open |
| B-002 | A - external | MSP regulatory taxonomy in source is synthetic; the published regulator code list is not available. | MSP returns cannot be certified. | Implement structure from source, mark output as requiring regulator confirmation. | Open |
| B-003 | A - external | Production SMS provider, sender ID and production SMTP host are not supplied. | Message sending cannot be verified against a real provider. | Use the configured development transport; keep provider behind configuration. | Open |
| B-004 | D - dependency | Dashboard loan, savings and PAR metrics need loans, savings and transactions implemented first. | Dashboard stays partial. | Implement the dependency phases first; keep metrics labelled unavailable. | Open |
| B-005 | C - technical | PostgreSQL scheduled task boot behaviour is unverified. | Database may not start after a machine restart. | Verify logon trigger and document manual start. | Open |

## Decisions

| Id | Decision | Reason | Date |
|---|---|---|---|
| D-001 | Live Wakandi routes are canonical in Enterprise (`/account/loan`, `/settings/branch`). | Live behaviour is the primary reference; clone route names are inventory keys only. | 2026-11-17 |
| D-002 | The original AIMSCams repository is read-only reference. | Project constraints forbid changing it. | 2026-11-17 |
| D-003 | Money is stored and transported in integer minor units. | Prevents rounding drift and matches both source systems. | 2026-11-17 |
| D-004 | Permissions are enforced by the API from `RoleAccessGrants`; the UI only hides what the API rejects. | A hidden control is not a security control. | 2026-11-17 |
| D-005 | Financial rules are ported from source logic files with their tests; no rule is invented. | Regulatory and audit correctness. | 2026-11-17 |
| D-006 | No page is marked complete without live inspection evidence and Playwright coverage. | The user's no-skip rule. | 2026-11-17 |
| D-007 | Unimplemented navigation entries stay visible but disabled and are never routed to placeholder pages. | Honest status; no fake screens. | 2026-11-17 |
| D-008 | A small in-repo router (`src/routing/router.tsx`) is used instead of adding `react-router-dom`. | One dependency fewer, and the routing surface needed here is history push/replace plus links. | 2026-11-17 |
| D-009 | A `planned` route answers with a "Page not available" panel, not an empty page or mock data. | A placeholder page would be counted as done work; a clear message is honest. | 2026-11-17 |
| D-010 | Permission filtering hides only `ready` routes. `planned` routes stay visible so the gap to the source system remains visible. | Hiding an unimplemented page would misrepresent progress. | 2026-11-17 |

## Open questions for the owner

| Id | Question | Needed for |
|---|---|---|
| Q-001 | Which MSP returns are mandatory for MFSL, and is the published code list available? | Phase 11 MSP reports |
| Q-002 | Which SMS provider and sender ID should production use? | Phase 8 |
| Q-003 | Are source policy defaults (interest, fees, penalties) final for MFSL? | Phase 1 and 4 |
| Q-004 | Should the Enterprise system reuse the live Wakandi chart of accounts or a new one? | Phase 6 |
