# Blockers and decisions

## Blockers

| Id | Class | Description | Impact | Workaround / next step | Status |
|---|---|---|---|---|---|
| B-001 | A - external | Live Wakandi report subpages are not reachable from the sidebar directly; each hub must be opened to discover its report list. | Report inventory stays `unverified` until each hub is inspected. | Inspect hubs in Phase 11 order and record each report route in the tracker. | Open |
| B-002 | A - external | MSP regulatory taxonomy in source is synthetic; the published regulator code list is not available. | MSP returns cannot be certified. | Implement structure from source, mark output as requiring regulator confirmation. | Open |
| B-003 | A - external | No production SMS provider, sender ID, SMTP host confirmation or SMTP credentials were supplied. The committed SMTP host conflicts with this unresolved blocker. | Real email/SMS delivery cannot be verified, and production configuration is not accepted. | Keep sending behind configuration; obtain owner confirmation and a safe delivery test. | A-05 open |
| B-004 | D - dependency | Dashboard loan, savings and PAR metrics need loans, savings and transactions implemented first. | Dashboard stays partial. | Implement the dependency phases first; keep metrics labelled unavailable. | Open |
| B-005 | C - technical | PostgreSQL scheduled task boot behaviour is unverified. | Database may not start after a machine restart. | Verify logon trigger and document manual start. | Open |
| B-006 | A - external | Live reset UI and mailbox evidence were observed, but no live `/start`, `/verify` or `/complete` network capture, real delivery, expiry/reuse proof or owner decision on the email-OTP mapping was obtained. | A-01 cannot be accepted against live Wakandi or production. | Capture authorised live endpoint evidence and approve the flow mapping. | A-01 open |
| B-007 | A - external | No Enterprise API posts or approves transactions or writes ledger entries; no source posting endpoint, entity, service, idempotency boundary or approved financial rules were found. | A-02 cannot be implemented or accepted without invented rules. | Obtain source business-rule evidence and finance/owner approval. | A-02 open |
| B-008 | A - external | Isolated zero-state migration, backup and restore rehearsal passed, but production migration provenance and DBA sign-off are unavailable. | A-03 cannot be marked production verified. | Obtain production apply/rollback records and DBA sign-off. | A-03 open |
| B-009 | A - external | No authoritative live COA export, financial-year rules, category hierarchy, tax/inter-branch mappings or finance sign-off was supplied. Page structure was verified only. | A-04 cannot be certified. | Obtain authoritative exports and written finance sign-off. | A-04 open |
| B-010 | A - external | `transactionImport` previously showed a local data-source label and create label while create controls were suppressed. The source label is now read-only and the create label removed, but the owner has not decided whether import should ever be editable. | A-06 is honestly read-only; intended product behavior is unconfirmed. | Obtain owner disposition; no import pipeline was invented. | A-06 open |
| B-011 | C - capability | The analyzing model and its subagent cannot perceive PNG image content. | Captured screenshots cannot honestly be marked visually reviewed or accepted. | Obtain human or vision-capable review of all captured images. | Final acceptance open |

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
| D-011 | The seven original commits remain untouched; tested acceptance fixes are added as new logical commits rather than amends or rewrites. | The user required preservation of the seven commits and no history rewrite. | 2026-11-18 |
| D-012 | No PostgreSQL schema, data, role or configuration was changed during the final audit. | The isolated database and its data had to remain untouched. | 2026-11-18 |
| D-013 | Screenshots are recorded as captured and technically checked, not visually reviewed. | Neither the main model nor the subagent can perceive image input; claiming otherwise would be false. | 2026-11-18 |
| D-014 | Final push recommendation is NO-GO until A-01 through A-06 are closed. | External evidence, owner approval and a source-code decision remain outstanding. | 2026-11-18 |
| D-015 | Replace the sidebar footer words with the existing MFSL logo and commit the change separately. | The user requested the replacement, the seven-commit boundary stayed intact, and the change passed the full frontend gate and browser checks before its separate commit. | 2026-11-18 |
| D-016 | Render `transactionImport` as a synthetic read-only workspace and remove the create label. | No source import endpoint or pipeline exists; implying an editable import would be false. Owner disposition remains open. | 2026-11-18 |
| D-017 | Use source-aligned grid headers and `TSh minor units` amount labels for accounting and transaction workspaces. | Page structure came from live Wakandi; integer minor units must remain explicit. | 2026-11-18 |
| D-018 | Treat the isolated migration/backup/restore rehearsal as implementation evidence only, not production acceptance. | A passing local rehearsal does not establish production provenance or DBA approval. | 2026-11-18 |
| D-019 | Use one shared three-dot `RowActionsMenu` for all multi-action data rows and expose page sizes `10, 20, 50, 100, 500` with default 10. | The user requested one interaction pattern across the system and explicit pagination choices; shared controls make keyboard behavior and regression coverage consistent. | 2026-11-18 |
| D-020 | Enforce ASP.NET Core antiforgery tokens on unsafe cookie-authenticated `/api` requests and keep anonymous reset/login endpoints outside the middleware. | Cookie SameSite is defense in depth, not a complete CSRF control; anonymous flows must remain available while authenticated state-changing requests are protected. | 2026-11-18 |
| D-021 | Add secret-pattern and NuGet advisory checks to CI while recording that they are point-in-time gates. | The earlier gates covered npm advisories only; the added checks strengthen coverage without claiming a complete supply-chain audit. | 2026-11-18 |

## Open questions for the owner

| Id | Question | Needed for |
|---|---|---|
| Q-001 | Which MSP returns are mandatory for MFSL, and is the published code list available? | Phase 11 MSP reports |
| Q-002 | Which SMS provider and sender ID should production use? | Phase 8 |
| Q-003 | Are source policy defaults (interest, fees, penalties) final for MFSL? | Phase 1 and 4 |
| Q-004 | Should the Enterprise system reuse the live Wakandi chart of accounts or a new one? | Phase 6 |
| Q-005 | Should transaction import ever become local-editable, or remain explicitly synthetic-read-only? | A-06 owner disposition |
| Q-006 | Is `server169.web-hosting.com` the approved production SMTP host, given that B-003 says the host was not supplied? | A-05 production email |
| Q-007 | Who will perform the human visual review of all captured PNGs? | Final acceptance |
| Q-008 | Who will supply production migration/backup records and DBA sign-off? | A-03 closure |
| Q-009 | Who will approve transaction posting, maker-checker, reversal, posting mappings and ledger policy? | A-02/A-04 closure |
