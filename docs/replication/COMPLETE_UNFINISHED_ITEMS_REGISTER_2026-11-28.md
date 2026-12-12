# Complete unfinished-items register — 2026-11-28

Draft register of every unfinished, open, blocked, unverified, deferred,
not-run or owner-decision-dependent item surfaced by the governed Enterprise
evidence and the read-only source-governance corpus. This is a consolidation,
not a new acceptance decision. It preserves **FAIL for final acceptance** and
production **NO-GO**.

## Scope and method

- Enterprise evidence is read from `C:\Users\atili\aimscams-enterprise`.
- Source evidence is read only from `C:\Users\atili\aimscams-source`. No source
  file was changed and no live Wakandi action was performed for this register.
- Work categories such as `OWNER DECISION REQUIRED` are labels only. Evidence
  class uses `VERIFIED`, `INFERRED`, `ASSUMED` or `UNKNOWN` from
  `.opencode/reference/concepts.md`. Outcome uses only `PASS`, `FAIL`,
  `BLOCKED`, `NOT RUN` or `UNKNOWN`.
- Source-native statuses such as `PARTIALLY VERIFIED`, `CONFLICTING`,
  `NOT TESTED`, `DEFERRED`, `WITHHELD`, `OPEN`, `RESOLVED`, `Accepted` and
  `Current` are quoted exactly. Where a governed evidence class is needed,
  `VERIFIED` maps to `VERIFIED`, `PARTIALLY VERIFIED` maps to `INFERRED`, and
  `CONFLICTING`, `UNKNOWN`, `NOT TESTED`, `DEFERRED`, `WITHHELD`, `OPEN` and
  `PENDING` map to `UNKNOWN`. This mapping is a register convention, not a
  source decision.
- Derived register IDs marked `(derived)` are traceability labels assigned for
  this register because the source file did not itself provide a stable ID.
  They are not presented as canonical source IDs. Two prior-pass ID ranges,
  `DOC-IDX-01..14` and `BP-01..23`, could not be matched to a prior register in
  either workspace. Concrete source lines were therefore mapped ordinally and
  extended where additional concrete lines exist.
- Large repeated groups with no canonical IDs are recorded by exact count and
  cited line range. Where the source itself enumerates paths or IDs, they are
  enumerated below.
- Independent verification corrected one extraction citation: the seven
  `D-023` capability statements are in `docs/10-technology-stack.md:269-275`,
  not `docs/09-system-blueprint.md`. The source decision file is
  `C:\Users\atili\aimscams-source\DECISIONS.md`, not `docs/DECISIONS.md`.

## A. Final dispositions and final pending classification

Source: `FINAL_PENDING_CLASSIFICATION_2026-11-28.md:34-73`.

| ID | Item | Category | Evidence class | Outcome | Dependency / evidence needed | Owner |
|---|---|---|---|---|---|---|
| FA-01 | Final acceptance disposition | RESOLVED WITH EVIDENCE | VERIFIED | FAIL | No new disposition was granted; `FAIL for final acceptance` remains recorded. | System Owner |
| PROD-01 | Production disposition | RESOLVED WITH EVIDENCE | VERIFIED | FAIL | No production authorization or evidence was supplied; production `NO-GO` remains recorded. | System Owner |
| FP-01 | A-02 transaction lifecycle | IMPLEMENTED AND TESTED | VERIFIED | PASS | Local implementation only; business acceptance waits on policy and Finance evidence. | Orchestrator |
| FP-02 | A-06 editable import | IMPLEMENTED AND TESTED | VERIFIED | PASS | Local implementation only; business terms, fee/tax policy and production evidence remain open. | Orchestrator |
| FP-03 | Transaction numbering and collision safety | IMPLEMENTED AND TESTED | VERIFIED | PASS | No-duplicate invariant verified locally; production behavior is separate. | Orchestrator |
| FP-04 | Gapless numbering or automatic retry | OWNER DECISION REQUIRED | UNKNOWN | UNKNOWN | Decide whether gapless numbering or automatic retry after `23505` is an acceptance requirement. | System Owner / QA |
| FP-05 | PostgreSQL `xmin` stale-context rejection | IMPLEMENTED AND TESTED | VERIFIED | PASS | Production concurrency behavior is not evidenced. | Orchestrator |
| FP-06 | Import duplicate active ledger code guard | IMPLEMENTED AND TESTED | VERIFIED | PASS | Approved identity rule for duplicate code `3401` is absent. | Orchestrator |
| FP-07 | Full browser gate after corrections | TECHNICALLY VERIFIED | VERIFIED | PASS | Mock API only; preserved rerun `224 passed (15.1m)`, `FULL_PLAYWRIGHT_EXIT=0`. Not PostgreSQL-backed or production proof. | Orchestrator |
| FP-08 | Non-browser gates | TECHNICALLY VERIFIED | VERIFIED | PASS | Point-in-time local checks only; not deployed posture or complete security proof. | Orchestrator |
| FP-09 | UI copy and contrast corrections | IMPLEMENTED AND TESTED | VERIFIED | PASS | Human visual approval remains separate. | Orchestrator |
| FP-10 | Visual capture pack | TECHNICALLY VERIFIED | VERIFIED | PASS | 27 valid PNGs, hash match, no captured console errors; synthetic mock-API evidence only. | Orchestrator |
| FP-11 | Visual human review | HUMAN REVIEW REQUIRED | UNKNOWN | NOT RUN | Name reviewer, date, findings and decision for the 27 fresh images and historical pack. | System Owner / named reviewer |
| FP-12 | Finance approval existence | RESOLVED WITH EVIDENCE | VERIFIED | PASS | Owner confirmed approval; implementation access and observed consumption remain separate. | System Owner |
| FP-13 | `IMPORTED` technical meaning | RESOLVED WITH EVIDENCE | VERIFIED | PASS | Verified as successfully ingested into the import workspace; not approved, posted or journal-posted. | System Owner |
| FP-14 | `IMPORTED` product-facing terminology | OWNER DECISION REQUIRED | UNKNOWN | UNKNOWN | Decide product label and status shown after approval and posting. | System Owner / Product owner |
| FP-15 | Exact A-02/A-04 thresholds, escalation bands and role-to-band mapping | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Supply operations, currency, min/max, boundaries, roles, escalation, waived bands, branch scope, effective date and approver. | Management / System Owner |
| FP-16 | Reversal manager/administrator role mapping | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Name the roles and grants that count as manager/administrator for reversal request and approval. | Management / System Owner |
| FP-17 | Reversal-approval permission contract | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Decide reuse of `transactions.approve` or add enforced `transactions.reversal.approve` to backend, UI, grants and tests. | Management / System Owner |
| FP-18 | Fee, tax, calculation sequence and ledger treatment | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Supply exact rates, order, ledgers and worked examples from approved Finance records. | Finance / System Owner |
| FP-19 | Duplicate COA code `3401` identity | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Decide which active code is authoritative and how the duplicate is retired. | Finance / System Owner |
| FP-20 | Financial-year lock/close rules and approved journal dimensions | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Supply approved lock/close rules and branch, product, member and other journal dimensions. | Finance / System Owner |
| FP-21 | Finance-approved COA/tax/inter-branch export and app consumption | EXTERNAL EVIDENCE REQUIRED | UNKNOWN | BLOCKED | Supply redacted approved configuration export plus observed application consumption evidence. | Finance / application owner |
| FP-22 | A-03 production migration provenance, backup, restore, rollback, change window, approver and DBA sign-off | EXTERNAL EVIDENCE REQUIRED | UNKNOWN | BLOCKED | Supply apply history, backup/restore evidence, rollback decision, window, named approver and DBA sign-off. | DBA / change manager |
| FP-23 | Bootstrap harness local runtime | BLOCKED | VERIFIED | BLOCKED | Provide a platform-compatible run or approved isolated Linux runner; POSIX-only `pty.fork()` fails on Windows and WSL has no .NET SDK. | DevOps / CI owner |
| FP-24 | CI harness observed run | EXTERNAL EVIDENCE REQUIRED | UNKNOWN | UNKNOWN | Supply an observed `workflow_dispatch` run ID, logs and result if CI is relied on as a gate. | CI owner |
| FP-25 | Production PostgreSQL behavior | EXTERNAL EVIDENCE REQUIRED | UNKNOWN | UNKNOWN | Supply authorized production evidence or staging-equivalent controlled run. | Platform / DBA owner |
| FP-26 | Production CSRF origin/proxy/cookie/TLS behavior | EXTERNAL EVIDENCE REQUIRED | UNKNOWN | BLOCKED | Supply redacted traces, proxy config, cookie attributes, TLS chain and valid/invalid token behavior through the real edge. | Security / Platform owner |
| FP-27 | Secret store, monitoring/alerting and audit immutability | EXTERNAL EVIDENCE REQUIRED | UNKNOWN | BLOCKED | Supply secret-provider config, alert rules/sample alert, retention, grants, append-only proof and backup/WORM evidence. | Platform / Security / DBA / SRE |
| FP-28 | Forwarded headers, HSTS and HTTPS redirection | EXTERNAL EVIDENCE REQUIRED | UNKNOWN | BLOCKED | Confirm deployment topology and trusted proxy list, then supply deployed config and behavior evidence. | Platform / Security owner |
| FP-29 | System-wide S/N source continuity | TECHNICALLY VERIFIED | VERIFIED | PASS | Source-level coverage only; pixel-level and live multi-page data continuity remain outside evidence. | Orchestrator |
| FP-30 | Watchers or screenshots as accounting proof | RESOLVED WITH EVIDENCE | VERIFIED | FAIL | Explicitly rejected as proof of accounting, permissions, accounting correctness, production data or production behavior. | System Owner |
| FP-31 | CSRF JSON-error middleware retained | RESOLVED WITH EVIDENCE | VERIFIED | PASS | `.DisableAntiforgery()` was rejected and removed; JSON error contract remains. | System Owner |
| FP-32 | Maker-checker controls | RESOLVED WITH EVIDENCE | VERIFIED | PASS | Self-approval denial and two-step reversal enforced; weakening prohibited. | System Owner |
| FP-33 | Reversal design | IMPLEMENTED AND TESTED | VERIFIED | PASS | Requester creates pending `ReversalOfId`; approver differs from requester and original maker; effects apply on approval. | System Owner |
| FP-34 | Independent addendum QA findings | RESOLVED WITH EVIDENCE | VERIFIED | PASS | Findings retained; residual defects corrected before final recheck. | Orchestrator / QA owner |
| FP-35 | Commit, push, merge, deployment, tag or production change | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Authorize the exact revision and operation separately, if desired. | System Owner |
| FP-36 | A-05 production notifications | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Supply provider, sender ID, SMTP/TLS evidence and explicit activation authorization. | System Owner / Operations |

## B. Governed blockers and open questions

Sources: `FINAL_PENDING_CLASSIFICATION_2026-11-28.md:83-118` and
`BLOCKERS_AND_DECISIONS.md:7-24,154-168`.

| ID | Item | Category | Evidence class | Outcome | Question or evidence needed | Owner |
|---|---|---|---|---|---|---|
| B-001 | Report subpage reachability | EXTERNAL EVIDENCE REQUIRED | UNKNOWN | UNKNOWN | Supply current source-route evidence for each report hub and child report, or confirm the historical blocker is closed. | Source evidence owner |
| B-002 | MSP regulatory taxonomy | EXTERNAL EVIDENCE REQUIRED | UNKNOWN | BLOCKED | Supply published regulator code list and confirm mandatory MSP returns. | Regulatory / Finance owner |
| B-003 | Notification providers | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Confirm SMS provider, sender ID, SMTP host, credentials and activation authorization. | System Owner / Operations |
| B-004 | Dashboard metric definitions | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Supply authoritative savings, PAR, cash-flow and arrears metric definitions. | System Owner / Finance |
| B-005 | PostgreSQL restart behavior | EXTERNAL EVIDENCE REQUIRED | UNKNOWN | BLOCKED | Supply observed machine-restart and scheduled-task startup evidence. | DevOps / DBA |
| B-006 | Live reset and OTP evidence | RESOLVED WITH EVIDENCE | UNKNOWN | BLOCKED | Supply authorized `/start`, `/verify` and `/complete` traces, real delivery, expiry and reuse proof if live evidence is required. | System Owner / platform owner |
| B-007 | Exact A-02 policy details | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Resolve `Q-009` with authoritative threshold, fee, reversal and ledger policy. | Management / Finance |
| B-008 | Production migration controls | EXTERNAL EVIDENCE REQUIRED | UNKNOWN | BLOCKED | Supply production apply/rollback records, backup evidence, change window, named approver and DBA sign-off. | DBA / change manager |
| B-009 | Finance integration proof | EXTERNAL EVIDENCE REQUIRED | UNKNOWN | BLOCKED | Supply approved COA, financial-year, category, tax and inter-branch configuration plus observed app consumption. | Finance / application owner |
| B-010 | A-06 business terms | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Confirm `IMPORTED` product terminology, approved fee/tax mappings and production controls. | Finance / Product / System Owner |
| B-011 | Human visual review | HUMAN REVIEW REQUIRED | UNKNOWN | NOT RUN | Name reviewer, date, findings and decision for historical and fresh image packs. | System Owner / named reviewer |
| B-012 | System-wide branch scope | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Approve behavior for resources without `BranchId`, then extend endpoint enforcement system-wide. | System Owner / engineering owner |
| B-013 | Session lock and step-up | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Approve lock duration, reauthentication trigger and required UI behavior. | System Owner / Product |
| B-014 | Loan application approval rules | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Approve exact states, transition guards, requester identity and self-approval rule. | System Owner / Credit |
| B-015 | Charge/product foreign keys | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Decide which product ID a charge must reference and which foreign keys are mandatory. | System Owner / engineering owner |
| B-016 | Audit and OTP resend rules | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Approve mandatory audit events and whether OTP resend invalidates prior codes. | System Owner / Security |
| B-017 | Production security evidence | EXTERNAL EVIDENCE REQUIRED | UNKNOWN | BLOCKED | Supply production CSRF/proxy/cookie, secret-store, TLS and monitoring evidence. | Security / Platform owner |
| B-018 | Missing source routes and workflows | EXTERNAL EVIDENCE REQUIRED | UNKNOWN | BLOCKED | Supply source evidence and product decisions for the remaining 96 of 127 inventory routes. | System Owner / Product |
| Q-001 | Mandatory MSP returns | EXTERNAL EVIDENCE REQUIRED | UNKNOWN | BLOCKED | Which MSP returns are mandatory for MFSL and is the published code list available? | Regulatory owner |
| Q-002 | SMS provider and sender ID | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Which SMS provider and sender ID should production use? | System Owner / Operations |
| Q-003 | Source policy defaults | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Are source defaults for interest, fees and penalties final for MFSL? | System Owner / Finance |
| Q-006 | Production SMTP | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | What production SMTP host and credentials apply before the applicable live release? | Operations / Security |
| Q-007 | Visual reviewer | HUMAN REVIEW REQUIRED | UNKNOWN | NOT RUN | Who performs the historical and fresh image visual review? | System Owner |
| Q-008 | Migration evidence owner | EXTERNAL EVIDENCE REQUIRED | UNKNOWN | BLOCKED | Who supplies production migration/backup records and DBA sign-off? | DBA / change manager |
| Q-009 | A-02/A-04 policy details | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Supply authoritative threshold, fee, reversal and ledger policy details. | Management / Finance |
| Q-010 | Branchless resource rule | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Approve the system-wide rule for resources without `BranchId`. | System Owner |
| Q-011 | Lock and reauthentication policy | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Define lock duration, reauthentication trigger and required UI behavior. | System Owner / Product |
| Q-012 | Loan application state machine | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Define exact states, transition guards and self-approval rule. | System Owner / Credit |
| Q-013 | Charge and loan foreign keys | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Define required charge product ID and mandatory loan-application foreign keys. | System Owner / engineering owner |
| Q-014 | Audit events and OTP resend | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Define mandatory audit events and whether OTP resend invalidates prior codes. | System Owner / Security |
| Q-015 | Production security evidence owner | EXTERNAL EVIDENCE REQUIRED | UNKNOWN | BLOCKED | Who provides production CSRF/proxy/cookie, secret-store and TLS evidence? | Security / Platform owner |

Q-004 and Q-005 are answered by `D-036` and `D-038`; they are not listed as
open items here. `D-016` is narrowly superseded by `D-038` for the controlled
push of `ca44344034335da2b0aca7aa2eddf2033884fe79`.

## C. Source governance open questions OQ-001 to OQ-091

Source: `C:\Users\atili\aimscams-source\docs\cams-intelligence\00-governance\open-questions.md`.
Exact source status is preserved. Generic source owners are preserved; they are
not rewritten as AIMSCams Enterprise owners.

| ID | Open question | Source status | Regulated dependency / evidence needed | Source |
|---|---|---|---|---|
| OQ-001 | Which OpenCode binary is active: `v2.0.27` or `v2.3.2`? | `CONFLICTING` | Resolve active binary version from baseline evidence `EV-SI-002`. | `open-questions.md:7` |
| OQ-002 | Where is the earlier validation report and raw evidence? | `UNKNOWN` | Locate or record the missing report and evidence. | `open-questions.md:8` |
| OQ-003 | Is a live authorized Wakandi browser target available for REA, Chrome DevTools or Playwright? | `PARTIALLY VERIFIED` | Durable authorized session and tool retest; current access is not guaranteed. | `open-questions.md:9` |
| OQ-004 | Is `app.wakandi.com` an earlier, staging or unrelated host? | `CONFLICTING` | Resolve canonical host conflict `MK-12`. | `open-questions.md:10` |
| OQ-005 | Which institution types and licence categories are in scope per requirement? | Open | Legal/compliance applicability matrix. | `open-questions.md:11` |
| OQ-006 | What are authoritative FIU and TRA source URLs and current requirements? | Open | Authoritative sources and current requirements. | `open-questions.md:12` |
| OQ-007 | What is the authoritative text and commencement date of the 2026 electronic-money amendment? | Open | Direct instrument text and date, not parent Act URL. | `open-questions.md:13` |
| OQ-008 | Do observed financial posting rules pass professional accounting review? | Open | CPA or accountant review of assumptions. | `open-questions.md:14` |
| OQ-009 | Are inherited MK priorities ratified? | Open | Owner ratification of working priorities. | `open-questions.md:15` |
| OQ-010 | Who owns review and update of the documentation repository? | Open | Named owner and review cadence. | `open-questions.md:16` |
| OQ-011 | Are the Enterprise owner gates closed? | Open | Enterprise owner evidence; keep separate from original evidence. | `open-questions.md:17` |
| OQ-012 | Why does `AGENTS.md` reference absent `docs/README.md`? | `PARTIALLY VERIFIED` | Reconcile repository read order and missing file. | `open-questions.md:18` |
| OQ-013 | How do 172 `page.tsx` files map to 147 asserted pages? | `PARTIALLY VERIFIED` | Owner ratification of counting rule; residual conflict preserved. | `open-questions.md:19` |
| OQ-014 | Is CR-11 P1 alerting or P2 copy-channel gap for release gating? | `CONFLICTING` | Decide release-gating classification. | `open-questions.md:20` |
| OQ-015 | Is the third clients action `Client Activation Link` or `Client Invitation Link`? | `CONFLICTING` | Resolve both labels and determine whether they denote one workflow. | `open-questions.md:21` |
| OQ-016 | What are labels and destinations of four branch/workspace menu buttons and three non-logout account-menu items? | `UNKNOWN` | Activate or otherwise observe controls safely and capture accessible names. | `open-questions.md:22` |
| OQ-017 | What explains the Dashboard Overview composition conflict? | `CONFLICTING` | Resolve visible-measure baseline against fresh Overview window. | `open-questions.md:23` |
| OQ-018 | What are exact age and product filter option labels and filter effects? | `UNKNOWN` | Option domains and apply/clear effects. | `open-questions.md:24` |
| OQ-019 | Are language dropdown trigger, sidebar collapse, chat widget and Date filter dual controls stable or composite? | `UNKNOWN` | Activate, persist and retest state changes. | `open-questions.md:25` |
| OQ-020 | What are chart types, series, axes, calculations and financial definitions for Dashboard visuals? | `UNKNOWN` | Values, formulas, denominators and periods. | `open-questions.md:26` |
| OQ-021 | Do Dashboard filter selections persist or trigger server-side requery, and what does Escape do? | `UNKNOWN` | Select values, apply and cancel under authorization. | `open-questions.md:27` |
| OQ-022 | What are complete Type and Status value domains on clients register? | `PARTIALLY VERIFIED` | Complete domains and encoded-value meanings. | `open-questions.md:28` |
| OQ-023 | What fields, controls and required markers are present in client creation steps? | `VERIFIED` for observed structure; final commit `UNKNOWN` | Authorized final create and persistence evidence. | `open-questions.md:29` |
| OQ-024 | What are URL format, expiry, recipient model and authorization rules for the client invitation link? | `UNKNOWN` | Inspect link metadata and recipient policy without reading captured value. | `open-questions.md:30` |
| OQ-025 | What are rules, actors and confirmations for client `Activate`, `Approve KYC`, `Reinvite` and `Exit`? | `UNKNOWN` | Authorized workflow and permission evidence. | `open-questions.md:31` |
| OQ-026 | Which clients-register action label is canonical and why do translation keys persist? | `CONFLICTING` | Resolve label and locale hydration trigger. | `open-questions.md:32` |
| OQ-027 | What is the meaning and content of client detail summary labels and columns, including `LabelEmail:`? | `UNKNOWN` | Domain mapping or defect confirmation. | `open-questions.md:33` |
| OQ-028 | What caused `Failed to load form schema` when `Add share` was opened? | `UNKNOWN` | Diagnose cause and scope; no fields were available. | `open-questions.md:34` |
| OQ-029 | Why does status selection show encoded `1` while rows show `Active`, and what do encoded values mean? | `CONFLICTING` / `UNKNOWN` | Label/code mapping from authoritative source. | `open-questions.md:35` |
| OQ-030 | Why does mobile money operator show `AIRTEL MONEY` in DOM but accessible name `Select option`? | `CONFLICTING` | Resolve accessible-name mismatch. | `open-questions.md:36` |
| OQ-031 | Why did entered values not reappear on reopening edit sections or creation steps? | `UNKNOWN` | Determine draft/autosave state and re-render cause. | `open-questions.md:37` |
| OQ-032 | What is the complete loan product option domain and meaning of displayed constraints? | `UNKNOWN` full domain; `VERIFIED` observed options | Authoritative product list and constraint definitions. | `open-questions.md:38` |
| OQ-033 | What fields does `Add Filters` expose, which Status operators exist, and what are two unlabelled toolbar buttons? | `PARTIALLY VERIFIED` | Complete filter contract and button semantics. | `open-questions.md:39` |
| OQ-034 | What is data scope, branching and authorization of loan application Client/Member lookup? | `UNKNOWN` | Authoritative scope and branch-isolation evidence. | `open-questions.md:40` |
| OQ-035 | What are complete domains for economic sector, Insider Relationship, Destination Type, documents, next-of-kin Gender and Relationship? | `PARTIALLY VERIFIED` subsets | Full option domains and dependencies. | `open-questions.md:41` |
| OQ-036 | Does a final review or submit control appear after document upload, and what is its behavior? | `UNKNOWN` | Authorized upload and final control evidence. | `open-questions.md:42` |
| OQ-037 | What are rules, actors and permissions for four application detail stepper stages and `Assigned To`? | `UNKNOWN` | Stage semantics and approval routing. | `open-questions.md:43` |
| OQ-038 | What options does detail `Assigned To` expose and what would reassignment change? | `UNKNOWN` | Option domain and routing effect. | `open-questions.md:44` |
| OQ-039 | What do documents, guarantors and collaterals `Edit` buttons do? | `UNKNOWN` | Authorized activation and observed effect. | `open-questions.md:45` |
| OQ-040 | What does stage 3 `Credit report` do, and could it initiate an external inquiry? | `UNKNOWN` | Safe controlled evidence before activation. | `open-questions.md:46` |
| OQ-041 | Which component produced `404`/`403` and accessibility console issues, and do they affect the application? | `UNKNOWN` | Source attribution and runtime impact. | `open-questions.md:47` |
| OQ-042 | Is application `$notin` status filter canonical and how are `New`/`Closed` defined? | `UNKNOWN` | Canonical status definitions. | `open-questions.md:48` |
| OQ-043 | What are approved definitions for loans `Balance`, `Overdue Days`, `Provisioning Status`, `Arrear Balance` and balance-summary categories? | `UNKNOWN` | Formulas and policy. | `open-questions.md:49` |
| OQ-044 | What are authority, maker-checker, audit and effects of loans `Write Off`, `Interest Waive Off`, `Close loan`, `Delinquent` and `Reset`? | `UNKNOWN` | Authorized workflow and audit evidence. | `open-questions.md:50` |
| OQ-045 | What happens in later steps of loans online repayment, including provider selection and posting? | `UNKNOWN` | Authorized controlled workflow evidence. | `open-questions.md:51` |
| OQ-046 | What are calculation rules for `Loan Top-Up` and `Reschedule Loan`? | `UNKNOWN` | Capitalization, carry-forward and schedule preservation policy. | `open-questions.md:52` |
| OQ-047 | Do loans guarantor `Delete` and charge/document row actions mutate records, and under which permissions? | `UNKNOWN` | Authorized action and permission evidence. | `open-questions.md:53` |
| OQ-048 | What is scope and origin of `Loan Statistics` counters that displayed zero for an active loan? | `UNKNOWN` | Counter definitions and source. | `open-questions.md:54` |
| OQ-049 | What is meaning, source and versioning effect of `Product Policy Version`? | `UNKNOWN` | Policy source and effect. | `open-questions.md:55` |
| OQ-050 | What are contents and side effects of loans `Pdf`, `Excel`, `Csv` and header `Download` exports? | `UNKNOWN` | Authorized export inspection. | `open-questions.md:56` |
| OQ-051 | What is Savings list search scope, branching, authorization and row-population rule? | `UNKNOWN` | Server request and authoritative scope. | `open-questions.md:57` |
| OQ-052 | What is complete Savings filter and `NewSaving` product domain and meaning of `DOWN PAYMENT`? | `PARTIALLY VERIFIED` / `UNKNOWN` | Full product domain and semantics. | `open-questions.md:58` |
| OQ-053 | What are complete Status filter values, encoded values, operators and effects for Savings? | `UNKNOWN` | Option domain and apply/clear effects. | `open-questions.md:59` |
| OQ-054 | What do Savings `Add Filters` and two unlabelled toolbar buttons do? | `VERIFIED` presence/timeout; `UNKNOWN` behavior | Fields, purposes, outcomes and failure cause. | `open-questions.md:60` |
| OQ-055 | What validation, member dependency, account-number generation, permissions and posting outcome apply to `NewSaving`? | `UNKNOWN` | Authorized save and posting evidence. | `open-questions.md:61` |
| OQ-056 | What triggers Savings console warnings/errors, especially null `memberId` TypeError? | `VERIFIED` messages; `UNKNOWN` cause/impact | Component ownership, triggers and runtime impact. | `open-questions.md:62` |
| OQ-057 | What do Teller status word, branch status and balance label mean? | `UNKNOWN` | Definitions and value origins. | `open-questions.md:63` |
| OQ-058 | What are default date scope and `startDate`/`endDate` semantics for Teller History? | `UNKNOWN` | Date semantics and search scope. | `open-questions.md:64` |
| OQ-059 | Can `Viewing Teller` change, what is in unlabelled History menu, and what would `Download` produce? | `VERIFIED` presence/disabled state; `UNKNOWN` behavior | Authorized activation and export evidence. | `open-questions.md:65` |
| OQ-060 | What is Teller Requests lifecycle, who may act, and what do unlabelled control and empty state imply? | `UNKNOWN` | Lifecycle, authority and audit design. | `open-questions.md:66` |
| OQ-061 | What are complete Teller category/type domains, later wizard steps, validation and posting outcomes? | `VERIFIED` observed categories/types; `UNKNOWN` later flow | Authorized complete workflow evidence. | `open-questions.md:67` |
| OQ-062 | What triggers Teller console errors, warnings and accessibility issues? | `VERIFIED` messages; `UNKNOWN` cause/impact | Source attribution and impact. | `open-questions.md:68` |
| OQ-063 | What is search scope and behavior on online transactions, and its effect on results/requests/exports? | `UNKNOWN` | Authorized search submission and scope. | `open-questions.md:69` |
| OQ-064 | What are complete payment status/date filter domains, operators and effects? | `PARTIALLY VERIFIED` / `UNKNOWN` | Option domains, picker behavior and query scope. | `open-questions.md:70` |
| OQ-065 | What is meaning and persistence of online URL/query parameters and browser-state changes? | `PARTIALLY VERIFIED` / `UNKNOWN` | Persistence, scope and server effect. | `open-questions.md:71` |
| OQ-066 | What are semantics, dependencies, domains, validation and progression for initiate online transaction steps 2 and 3? | `PARTIALLY VERIFIED` / `UNKNOWN` | Authorized complete flow evidence. | `open-questions.md:72` |
| OQ-067 | What provider/date/statement domains and reconciliation effects apply online? | `PARTIALLY VERIFIED` / `UNKNOWN` | Domains, submission behavior and outcomes. | `open-questions.md:73` |
| OQ-068 | What is source, scope and impact of online/reconciliation console, accessibility and auth signals? | `VERIFIED` messages; `UNKNOWN` source/scope | Attribution and impact. | `open-questions.md:74` |
| OQ-069 | What is search scope and behavior on all transactions? | `UNKNOWN` | Authorized search submission and scope. | `open-questions.md:75` |
| OQ-070 | What are complete date/status filter domains, operators and effects for all transactions? | `PARTIALLY VERIFIED` / `UNKNOWN` | Option domains, picker behavior and query scope. | `open-questions.md:76` |
| OQ-071 | What is meaning and persistence of all-transactions URL/query and browser-state changes? | `PARTIALLY VERIFIED` / `UNKNOWN` | Persistence, scope and server effect. | `open-questions.md:77` |
| OQ-072 | What are semantics, confirmations, posting outcomes and audit effects of `Resubmit`? | `UNKNOWN` | Authorized controlled posting evidence. | `open-questions.md:78` |
| OQ-073 | What are semantics, dependencies, field list and persistence of `Add Filters` and save-filter controls? | `UNKNOWN` | Filter contract and persistence. | `open-questions.md:79` |
| OQ-074 | What is source, scope and impact of all-transactions console and accessibility signals? | `VERIFIED` messages; `UNKNOWN` source/scope | Attribution and impact. | `open-questions.md:80` |
| OQ-075 | What are complete category/type domains, later steps, validation and posting outcomes for teller transactions? | `VERIFIED` observed domains; `UNKNOWN` later flow | Controlled test environment; `AUTH-075` deferred. | `open-questions.md:81` |
| OQ-076 | What is History search scope, matching rules and real-data behavior? | `PARTIALLY VERIFIED` | Additional authorized tests beyond read-only `AUTH-076`. | `open-questions.md:82` |
| OQ-077 | What are complete History/Requests column domains, toggle effects and persistence? | `PARTIALLY VERIFIED` | Preference test; `AUTH-077` showed no persistence after reload. | `open-questions.md:83` |
| OQ-078 | What are semantics, confirmations, posting outcomes and audit effects of unlabelled menu and `Download`? | `UNKNOWN` | `AUTH-078` deferred; controlled export evidence required. | `open-questions.md:84` |
| OQ-079 | What are semantics, actors and permissions behind Requests columns and row actions? | `UNKNOWN` | `AUTH-079` deferred; controlled lifecycle and role evidence required. | `open-questions.md:85` |
| OQ-080 | What is source, scope and impact of teller console/accessibility/runtime signals? | `VERIFIED` signals; `UNKNOWN` cause/impact | Browser and source investigation; `AUTH-080` read-only evidence recorded. | `open-questions.md:86` |
| OQ-081 | What are settled contents, fields, rules and actions of `Auto Debit Rules` for EMERGENCY LOAN and other products? | `PARTIALLY VERIFIED`; `UNKNOWN`/`NOT TESTED` | Settled UI content after loading state. | `open-questions.md:87` |
| OQ-082 | What are complete View/Edit structures for other credit products and the full `Add New` wizard? | `NOT TESTED` | All tabs/sections, row actions and wizard final step, no save. | `open-questions.md:88` |
| OQ-083 | What are Membership Policy, Holidays and remaining `WKD-UI-0034` gaps? | `NOT TESTED` | Read-only captures and reconciliation for these surfaces. | `open-questions.md:89` |
| OQ-084 | What is complete New User wizard, filters, rows-per-page options and list actions? | `PARTIALLY VERIFIED`; `UNKNOWN`/`NOT TESTED` | Stable final traversal, options, validations and list behavior. | `open-questions.md:90` |
| OQ-085 | What remains unresolved for Settings > Roles after capture reconciliation? | `VERIFIED` sample; `PARTIALLY VERIFIED`; `UNKNOWN`/`NOT TESTED` | Teller capture gap, unobserved behavior, semantics, enforcement and persistence. | `open-questions.md:91` |
| OQ-086 | What is complete Settings > Services structure, providers, controls, statuses, actions and behavior? | `UNKNOWN`/`NOT TESTED` | More than heading-only capture. | `open-questions.md:93` |
| OQ-087 | What are complete Accounting Reports 01-15 filter domains, apply/clear/export, calculations, drill-down, permissions and state behaviors? | `UNKNOWN`/`NOT TESTED`; `VERIFIED` structure | Behavior, calculation, export and permission evidence. | `open-questions.md:94` |
| OQ-088 | What are safe read-only behaviors of `Reconcile Statement` and `Reconciliation Settings`, and are they state-changing? | `NOT TESTED` | Authorized activation or equivalent controlled evidence. | `open-questions.md:95` |
| OQ-089 | What are complete behaviors, calculations, exports, pagination and permissions for 26 Loan Reports? | `UNKNOWN`/`NOT TESTED`; `VERIFIED` structure | Full report-behavior evidence. | `open-questions.md:97` |
| OQ-090 | What are complete behaviors, calculations, exports, pagination and permissions for Savings, Transactions, Client and Statement Reports? | `UNKNOWN`/`NOT TESTED`; `VERIFIED` structure | Full report-behavior evidence. | `open-questions.md:99` |
| OQ-091 | What are complete behaviors, calculations, exports, pagination and permissions for 17 MSP Reports? | `UNKNOWN`/`NOT TESTED`; `VERIFIED` structure | Full report-behavior evidence. | `open-questions.md:101` |

## D. Source deferred work DW-001 to DW-011

Source: `C:\Users\atili\aimscams-source\docs\cams-intelligence\00-governance\deferred-work-baseline.md`.

| ID | Deferred item | Source status | Evidence/closure needed | Source |
|---|---|---|---|---|
| DW-001 | Settings > Policies: Membership Policy tab | `PARTIALLY VERIFIED` | Field labels, required markers and Individual/Group variants are in `POLICY_REFERENCE_FIELD_CONTRACTS_2026-12-12.md`; conditional subfields, complete option domains, live lookup behavior, and operational validation remain. | `deferred-work-baseline.md:13-24` |
| DW-002 | Settings > Policies: Holidays tab | `NOT TESTED` | Citably observed capture of fields, controls, calendars and option domains; governed doc and independent reviews. | `deferred-work-baseline.md:26-37` |
| DW-003 | Other loan products' View/Edit surfaces | `NOT TESTED` | Captures of all tabs/sections/Loan Stages for ASSET FINANCING, STAFF LOAN, BUSINESS LOAN and HOUSING LOAN View and Edit. | `deferred-work-baseline.md:39-50` |
| DW-004 | Add New Credit Product Policy wizard | `PARTIALLY VERIFIED` | Detailed Edit wizard inventory is in `POLICY_REFERENCE_FIELD_CONTRACTS_2026-12-12.md`; capture the dedicated Add New flow, conditional fields, all stage-tab bodies, lookup domains, and final-step behavior without saving. | `deferred-work-baseline.md:52-63` |
| DW-005 | Settings > Products remaining gaps (`WKD-UI-0034`) | `PARTIALLY VERIFIED` | Row actions, pagination, search, validation/save outcomes and combobox option domains. | `deferred-work-baseline.md:65-76` |
| DW-006 | Report hubs: Loan, Savings, Transactions, Client, MSP, Statement | `NOT TESTED` | Read-only captures for each hub and governed docs with IDs and reviews. | `deferred-work-baseline.md:78-89` |
| DW-007 | `AUTH-075`, `AUTH-078`, `AUTH-079` deferred authorizations | `DEFERRED` | Owner decision, then authorized controlled evidence for each control. | `deferred-work-baseline.md:91-102` |
| DW-008 | Track C withheld | `WITHHELD` | Define Track C scope and obtain authorization. | `deferred-work-baseline.md:104-115` |
| DW-009 | Temp capture retention/deletion | `PENDING OWNER DECISION` | Owner decision and documented secure handling or authorized deletion with evidence-reference updates. | `deferred-work-baseline.md:117-128` |
| DW-010 | EV-SI closures for propagated checkpoints | `PENDING` | Independent PASS reviews, EV-SI closure IDs and evidence-register entries. | `deferred-work-baseline.md:130-141` |
| DW-011 | Exhaustive numeric over-redaction review (F-006) | `PARTIALLY COMPLETE` | Side-by-side comparison of all 15 report docs against temp snapshots; independent confirmation. | `deferred-work-baseline.md:143-154` |

DW-012 is `COMPLETE` at `deferred-work-baseline.md:156-167` and is excluded
from the unfinished register.

## E. Enterprise structural and implementation gaps

| ID | Gap | Evidence | State / outcome | Dependency |
|---|---|---|---|---|
| EG-01 | 96 of 127 source inventory routes have no registered Enterprise route or test. | `MASTER_PROGRESS.md:133-138`; `BLOCKERS_AND_DECISIONS.md:24` | BLOCKED | Source evidence and product decisions; phased implementation. |
| EG-02 | 96 registered routes are `interactive`, not acceptance-gated `ready`; 19 are `ready`. | `src/routing/routes.ts:6-10,27-250` | UNKNOWN for final acceptance | Acceptance evidence per route. Paths are listed in section E.1. |
| EG-03 | Dashboard remains partial; 25 panels explicitly unavailable. | `BLOCKERS_AND_DECISIONS.md:10`; `INDEPENDENT_AUDIT_AND_GO_NO_GO_REPORT.md:415` | BLOCKED | Authoritative definitions and data for savings, PAR, cash flow and arrears. |
| EG-04 | Historical 106-image pack has 0 visually reviewed images. | `VISUAL_ACCEPTANCE_REGISTER.md:25-39` | NOT RUN | Named human/vision-capable reviewer, findings and decision. |
| EG-05 | Fresh 27-image pack is technically captured but not visually approved. | `VISUAL_REVIEW_PACK_2026-11-28.md:139-152`; `FINAL_PENDING_CLASSIFICATION_2026-11-28.md:47` | NOT RUN | Human review; not proof of backend, permissions, accounting or production. |
| EG-06 | Bootstrap harness is blocked locally; CI and production PostgreSQL runtime are unknown. | `MASTER_PROGRESS.md:46-51,127-132` | BLOCKED / UNKNOWN | Platform-compatible runner or approved isolated Linux runner; observed CI run if relied on. |
| EG-07 | Coverage thresholds, performance budgets, production monitoring and architecture enforcement are not configured. | `CONSTRAINTS.md:52-58` | UNKNOWN | Measured behavior and approved requirements before thresholds are claimed. |
| EG-08 | Branch-scope enforcement was not system-wide at audit baseline; A-02/A-06 are covered, other endpoints remain open. | `BLOCKERS_AND_DECISIONS.md:18`; `MASTER_PROGRESS.md:161-162` | BLOCKED | Owner rule for resources without `BranchId`, then endpoint enforcement and tests. |
| EG-09 | Session lock and step-up reauthentication remain unreachable/unimplemented. | `BLOCKERS_AND_DECISIONS.md:19` | BLOCKED | Owner policy then state machine and UI. |
| EG-10 | Loan application approval lacks whitelist, requester identity, self-approval guard and audit event. | `BLOCKERS_AND_DECISIONS.md:20` | BLOCKED | Governed state machine then implementation and tests. |
| EG-11 | Charges bind to first product and loan application create can persist empty foreign keys. | `BLOCKERS_AND_DECISIONS.md:21` | BLOCKED | Request fields, server validation and data-integrity decision. |
| EG-12 | Password reset and other mutation paths have incomplete audit events; OTP resend leaves earlier codes valid. | `BLOCKERS_AND_DECISIONS.md:22` | BLOCKED | Audit and resend policy, then implementation and tests. |
| EG-13 | Production CSRF, secret store, TLS and monitoring evidence absent. | `FINAL_PENDING_CLASSIFICATION_2026-11-28.md:63-65`; `BLOCKERS_AND_DECISIONS.md:23` | BLOCKED | Deployed evidence package and independent review. |
| EG-14 | A-05 notification activation deliberately deferred. | `BLOCKERS_AND_DECISIONS.md:9,147`; `FINAL_PENDING_CLASSIFICATION_2026-11-28.md:73` | BLOCKED | Provider, sender ID, SMTP/TLS and explicit activation authorization. |
| EG-15 | No commit, push, merge, tag, deployment or production change is authorized by the current package. | `FINAL_A_TO_H_COMPLETION_PACKAGE_2026-11-28.md:191,210,229-230` | BLOCKED | Separate owner authorization for exact revision and operation. |

### E.1 Registered `interactive` routes not yet acceptance-gated

Source: `src/routing/routes.ts:35-250`. Route status `interactive` means
reachable and usable with clearly labelled unavailable data, but not passed
through the acceptance gate (`src/routing/routes.ts:6-10`).

`/transaction/teller-transaction`, `/transaction/online-transaction`, `/transaction/all-transaction`, `/accounting/chart-of-accounts`, `/accounting/entries`, `/accounting/ledger-entries`, `/accounting/assets`, `/accounting/fixed-asset`, `/accounting/reports`, `/requests`, `/messages`, `/campaigns`, `/active-campaigns`, `/reports/loan`, `/reports/saving`, `/reports/transaction`, `/reports/client`, `/reports/msp`, `/reports/statement`, `/import/member`, `/import/account`, `/import/transaction`, `/core/wba/business-account`, `/settings/products/loan/new`, `/settings/products/loan/:id/edit`, `/settings/products/savings/new`, `/settings/products/savings/:id/edit`, `/accounting/reports/TrialBalanceReport`, `/accounting/reports/ComprehensiveTrialBalance`, `/accounting/reports/IncomeStatement`, `/accounting/reports/LedgerStatement`, `/accounting/reports/FinancialPosition`, `/accounting/reports/MonthlyTrialBalance`, `/accounting/reports/NotesOfAccount`, `/accounting/reports/CashFlowStatement`, `/accounting/reports/Assets`, `/accounting/reports/CashBook`, `/accounting/reports/JournalBook`, `/accounting/reports/OwnersEquity`, `/accounting/reports/GeneralLedgerBook`, `/accounting/reports/Reconciliation`, `/accounting/reports/CorporateTaxStatement`, and the 54 report child routes at `src/routing/routes.ts:197-250` covering Loan, Savings, Transaction, Client, Statement and MSP reports.

### E.2 Ninety-six source-inventory routes without an Enterprise route or test

Source: `docs/replication/PAGE_BY_PAGE_TRACKER.md:158-290`. These are the 90
`unverified` rows plus 6 `unverified hub` rows. The tracker does not state that
this enumerated set is the same set as the four files that report the
`96 of 127` figure, but the counts coincide.

```text
158 /accounting                          unverified hub
159 /accounting-assets                   unverified
160 /accounting-chart-of-accounts        unverified
161 /accounting-entries                  unverified
162 /accounting-fixed-asset              unverified
163 /accounting-ledger-entries           unverified
164 /accounting-reports                  unverified
165 /accounting-reports-Assets           unverified
166 /accounting-reports-CashBook         unverified
167 /accounting-reports-CashFlowStatement unverified
168 /accounting-reports-ComprehensiveTrialBalance unverified
169 /accounting-reports-CorporateTaxStatement unverified
170 /accounting-reports-FinancialPositionReport unverified
171 /accounting-reports-GeneralLedgerBook unverified
172 /accounting-reports-IncomeStatementReport unverified
173 /accounting-reports-JournalBook       unverified
174 /accounting-reports-LedgerStatementReport unverified
175 /accounting-reports-MonthlyTrialBalance unverified
176 /accounting-reports-notes-of-account  unverified
177 /accounting-reports-OwnersEquity      unverified
178 /accounting-reports-reconcile-statement unverified
179 /accounting-reports-reconcile-statement-settings unverified
180 /accounting-reports-Reconciliation    unverified
181 /accounting-reports-TrialBalanceReport unverified
182 /account-loan                        unverified
183 /account-loan-application            unverified
184 /account-loan-application-create      unverified
185 /account-loan-application-details    unverified
186 /account-loan-application-edit       unverified
187 /account-loan-details                unverified
188 /accounts                            unverified hub
189 /account-saving                      unverified
190 /active-campaigns                    unverified
191 /business-account                    unverified
192 /campaigns                           unverified
193 /clients                             (tracker row in progress, not counted)
194 /dashboard                           (tracker row in progress, not counted)
195 /import                              unverified hub
196 /import-account                      unverified
197 /import-account-new                  unverified
198 /import-member                       unverified
199 /import-member-new                   unverified
200 /import-transaction                  unverified
201 /import-transaction-new              unverified
202 /messages                            unverified
203 /messages-message-logs               unverified
204 /messages-recharge-credits           unverified
205 /messages-segment-list               unverified
206 /messages-segment-list-create        unverified
207 /messages-send-message               unverified
208 /messages-template-list              unverified
209 /messages-users-list                 unverified
210 /reports                             unverified hub
211 /reports-client                      unverified
212 /reports-client-ClientListReport     unverified
213 /reports-client-MemberVerificationReport unverified
214 /reports-loan                        unverified
215 /reports-loan-AccruedInstallmentsReport unverified
216 /reports-loan-AccruedInterestReport  unverified
217 /reports-loan-ActiveLoanReport       unverified
218 /reports-loan-AllLoanReport          unverified
219 /reports-loan-DeferredInterestReport unverified
220 /reports-loan-ExpectedLoanRepaymentsReport unverified
221 /reports-loan-ExpectedPaymentByDateReport unverified
222 /reports-loan-ExpectedRepaymentReport unverified
223 /reports-loan-FeeStatusReport        unverified
224 /reports-loan-GuarantorsReport       unverified
225 /reports-loan-IssuedLoansAndArrearsReport unverified
226 /reports-loan-LoanAgingReport        unverified
227 /reports-loan-LoanArrearsReport      unverified
228 /reports-loan-LoanDisbursementReport unverified
229 /reports-loan-LoanInsuranceReport    unverified
230 /reports-loan-LoanOfficerIncomeReport unverified
231 /reports-loan-LoanOutstandingReport  unverified
232 /reports-loan-LoanRepaymentReport    unverified
233 /reports-loan-LoanRepaymentScheduleReport unverified
234 /reports-loan-PaidOffLoansReport     unverified
235 /reports-loan-PendingLoanApplications unverified
236 /reports-loan-PortfolioRiskReport    unverified
237 /reports-loan-RiskClassificationOfAssets unverified
238 /reports-loan-SummarizedPortfolioAtRiskReport unverified
239 /reports-loan-TransactionReport      unverified
240 /reports-loan-WrittenOffLoanReport   unverified
241 /reports-msp                         unverified
242 /reports-msp-MSP01Report             unverified
243 /reports-msp-MSP02Report             unverified
244 /reports-msp-MSP03MFIReport          unverified
245 /reports-msp-MSP03Type1Report        unverified
246 /reports-msp-MSP03Type2Report        unverified
247 /reports-msp-MSP04MFIReport          unverified
248 /reports-msp-MSP04Report             unverified
249 /reports-msp-MSP05MFIReport          unverified
250 /reports-msp-MSP05Report             unverified
251 /reports-msp-MSP06Report             unverified
252 /reports-msp-MSP07Report             unverified
253 /reports-msp-MSP08Report             unverified
254 /reports-msp-MSP09MFIReport          unverified
255 /reports-msp-MSP09Report             unverified
256 /reports-msp-MSP10MFIReport          unverified
257 /reports-msp-MSP10Report             unverified
258 /reports-msp-MSP11Report             unverified
259 /reports-saving                      unverified
260 /reports-saving-SavingBeyondPolicyLimitsReport unverified
261 /reports-saving-SavingReport         unverified
262 /reports-saving-SavingSnapshotReport unverified
263 /reports-statement                   unverified
264 /reports-statement-AccountStatementReport unverified
265 /reports-statement-MemberStatementReport unverified
266 /reports-transaction                 unverified
267 /reports-transaction-DailyTransactionReport unverified
268 /reports-transaction-ExpenseReport   unverified
269 /reports-transaction-FeesIncomeReport unverified
270 /reports-transaction-ReversedTransactionReport unverified
271 /requests                            unverified
272 /settings                            unverified hub
273 /settings-account                    (tracker row PASS, not counted)
274 /settings-accounting-settings        (tracker row PASS, not counted)
275 /settings-administrator              (tracker row PASS, not counted)
276 /settings-administrator-add          unverified
277 /settings-auto-debit                 unverified
278 /settings-branch                     (tracker row PASS, not counted)
279 /settings-policies                   unverified
280 /settings-products                   (tracker row PASS, owner accepted, not counted)
281 /settings-role                       unverified
282 /settings-service-provider           unverified
283 /system-logs                         unverified
284 /transaction-all-transaction         unverified
285 /transaction-online-payment-reconciliation unverified
286 /transaction-online-transaction      unverified
287 /transactions                        unverified hub
288 /transaction-teller-transaction      unverified
289 /transaction-teller-transaction-history unverified
290 /transaction-teller-transaction-request unverified
```

## F. Dependency classes used in this register

- `LOCAL` — can be closed from repository evidence, synthetic local execution
  or disciplined documentation.
- `OWNER` — requires a named business, product, finance, security or system-owner
  decision.
- `EXTERNAL` — requires source, CI, production, regulator, platform or evidence
  package not available in this repository.
- `HUMAN` — requires a named reviewer and recorded findings.
- `PRODUCTION` — requires explicitly authorized production access, change or
  evidence. No production action is authorized here.
- `BLOCKED` — a technical, authorization or environment condition prevents the
  work from proceeding in this environment.

## G. Duplicate and overlap map

| Duplicate / overlap | Treatment |
|---|---|
| `OQ-015` and `OQ-026` | Both preserve the `Client Activation Link` / `Client Invitation Link` conflict. `OQ-026` adds translation-key persistence. Listed separately; resolve together. |
| `OQ-082`, `DW-003`, `DW-004`, `DOC-IDX-11` | Other credit-product View/Edit and Add New wizard coverage. Listed under source question, deferred work and index rows. |
| `OQ-083`, `DW-001`, `DW-002`, `DW-005`, `DOC-IDX-12`, `DOC-IDX-13`, `DOC-IDX-14`, `DOC-IDX-15` | Membership Policy, Holidays and Settings > Products gaps. Listed under all applicable groups. |
| `OQ-087`, `DW-011`, `DOC-IDX-14` | Accounting Reports 01-15 behavior versus over-redaction review. Listed under both source question and deferred work. |
| `B-007`, `Q-009`, `FP-15`, `FP-18`, `AR-02`, `AAE-01..11`, `RR-05`, `RR-06` | Threshold, fee, reversal and ledger policy gap. Detailed Enterprise decision list plus governed blocker/question and rule/authority rows. |
| `B-010`, `Q-003`, `FP-14`, `FP-21`, `FC-03`, `RR-19` | `IMPORTED` terminology, source defaults and Finance integration proof. Not silently merged. |
| `EG-01`, `B-018`, `IGA-01`, `RM-03`, `PBT-01`, section `E.2` | The 96 of 127 route/workflow gap. One governed blocker plus several structural evidence rows. |
| `EG-04`, `EG-05`, `B-011`, `FP-11`, `Q-007`, `VA-01..05`, `VR-01..02`, `RR-23` | Historical and fresh visual review. One decision must cover both packs. |
| `DEC-O-002`, `BP-07`, `OQ-043`, `FP-18` | Provision rate grids and approved provisioning policy. Source decision, blueprint gap and Enterprise finance decision are separate. |
| `DEC-O-004`, `DEC-O-005`, `BP-05`, `BP-06`, `OQ-091` | Missing complaint and counterparty registers. Not silently merged. |
| `DEC-O-013`, `TECH-OQ`, `O-013` | Installation-location decision. The source technology `O-013` is distinct from `OQ-013` in section C. |
| `UI-06` and `UI-14` | Same undefined `--body` cascade defect recorded in a token note and a component state note. |
| `D-023` capability rows `BP-17..23` | Accepted in source documentation, listed only for traceability and not counted as open decisions. |

## H. Required decision owners

| Owner class | Items |
|---|---|
| System Owner / Management | `FP-04`, `FP-14` to `FP-20`, `FP-35`, `FP-36`, `B-003` to `B-004`, `B-007`, `B-010` to `B-016`, `Q-002` to `Q-003`, `Q-006` to `Q-014`, `BP-12` to `BP-16`, `DEC-O-013`, `TECH-OQ`. |
| Finance | `FP-15`, `FP-18` to `FP-21`, `B-002`, `B-004`, `B-007`, `B-009`, `B-010`, `Q-001`, `Q-003`, `Q-009`, `DEC-O-001`, `DEC-O-002`, `BP-07`, `BP-11`. |
| DBA / Platform / Security / CI | `FP-22` to `FP-28`, `B-005`, `B-008`, `B-017`, `Q-008`, `Q-015`, `EG-06`, `EG-07`, `EG-13`, `PSP-01..04`, `MRP-01..04`, `SA-01..04`. |
| Product / engineering | `FP-14`, `FP-17`, `B-012` to `B-015`, `Q-010` to `Q-013`, `EG-01`, `EG-08` to `EG-11`, `TECH-02`, `TECH-03`, `TECH-05`, `TECH-08` to `TECH-11`. |
| Human reviewer | `FP-11`, `B-011`, `Q-007`, `EG-04`, `EG-05`, `VA-01..05`, `VR-01..02`, `UI-01`, `UI-03`, `UI-04`, `UI-07`. |
| Source evidence / mission owner | `OQ-001` to `OQ-091`, `DW-001` to `DW-011`, `DOC-IDX-01..20`, `DEC-O-001..013`, `BP-01..23`, `TECH-01..11`, `TECH-OQ`, `UI-01..27`. |

## I. Derived source decision, technology, index, blueprint and UI items

These IDs are derived traceability labels. Source-native status is preserved.
`CLOSED IN SOURCE` rows are not open work; they are included to prevent a
resolved source item from being silently re-opened.

### I.1 Source decision records `DEC-O-001..013` (derived)

Source: `C:\Users\atili\aimscams-source\DECISIONS.md`.

| ID | Item | Source:line | Source status | Evidence class | Outcome | Closure needed |
|---|---|---|---|---|---|---|
| DEC-O-001 | O-001 accounting policy: repayment entry direction | `DECISIONS.md:628-631` | `OPEN · blocks the posting rule table` | INFERRED | BLOCKED | Written posting policy for all 14 templates, signed by tenant accountant. Superseded by `D-017` in same file; do not re-open without owner direction. |
| DEC-O-002 | O-002 statutory provision rate grids | `DECISIONS.md:641-644` | `OPEN · blocks MSP03 and provisioning` | UNKNOWN | BLOCKED | Current statutory SACCOS/MFI grids, not sample-derived. |
| DEC-O-003 | O-003 regulator submission channel | `DECISIONS.md:647-650` | `OPEN · blocks the returns lifecycle UI`; `Assumed:` portal upload | ASSUMED | BLOCKED | Confirm whether any regulator offers an API. |
| DEC-O-004 | O-004 MSP10 complaint report data source | `DECISIONS.md:653-656` | `OPEN` | UNKNOWN | BLOCKED | Manual return decision or approved complaint register specification. |
| DEC-O-005 | O-005 MSP11 counterparty register | `DECISIONS.md:659-662` | `OPEN` | UNKNOWN | BLOCKED | Specify/approve counterparty register. |
| DEC-O-006 | O-006 Campaigns and Services scope | `DECISIONS.md:664-667` | `OPEN` | UNKNOWN | BLOCKED | Scope both; source `D-015` rules them out of MVP and `D-027` supersedes navigation. |
| DEC-O-007 | O-007 council type on branches | `DECISIONS.md:670-673` | `OPEN` | UNKNOWN | BLOCKED | Add `council_type` field and confirm MSP07/MSP10 use. |
| DEC-O-008 | O-008 legacy-data import format | `DECISIONS.md:676-679` | `OPEN · low priority` | UNKNOWN | BLOCKED | Revisit when a tenant supplies a legacy export format. |
| DEC-O-009 | O-009 Keycloak or application authentication | `DECISIONS.md:684-685` | `RESOLVED by D-024` | VERIFIED | PASS | Closed in source; no further decision needed. |
| DEC-O-010 | O-010 branding fidelity during development | `DECISIONS.md:695-696` | `RESOLVED by D-024` | VERIFIED | PASS | Closed in source. |
| DEC-O-011 | O-011 sidebar information architecture | `DECISIONS.md:705-706` | `RESOLVED by D-024` | VERIFIED | PASS | Closed in source. |
| DEC-O-012 | O-012 Angular application retirement | `DECISIONS.md:715-716` | `RESOLVED by D-024` | VERIFIED | PASS | Closed in source; delete after parity. |
| DEC-O-013 | O-013 installation location | `DECISIONS.md:726-727` | `OPEN · default set by D-024` | UNKNOWN | BLOCKED | Contract confirmation or per-institution hosting ruling. |

### I.2 Technology recommendations and open question `TECH-01..11`, `TECH-OQ` (derived)

Source: `C:\Users\atili\aimscams-source\docs\10-technology-stack.md:8,425-483`.
The source states that an `R-` row is a recommendation, not a decision, until
moved into `DECISIONS.md`.

| ID | Item | Source:line | Source status | Evidence class | Outcome | Closure needed |
|---|---|---|---|---|---|---|
| TECH-01 | R-1 outbox with BullMQ transport only | `10-technology-stack.md:425` | Recommendation; `(D-022)` | VERIFIED | PASS | Already moved to `D-022`. |
| TECH-02 | R-2 per-institution deployment as productised operation | `10-technology-stack.md:428` | Recommendation | UNKNOWN | BLOCKED | Image set, Compose/Helm template, migration runner, schema-version health endpoint and restore drill. |
| TECH-03 | R-3 do not let Next.js become a second backend | `10-technology-stack.md:433` | Recommendation | UNKNOWN | BLOCKED | Enforce read-only server components; NestJS-only writes. |
| TECH-04 | R-4 money stays integer minor units at rest | `10-technology-stack.md:436` | Recommendation; `(D-021)` | VERIFIED | PASS | Already moved to `D-021`. |
| TECH-05 | R-5 reporting is raw SQL, not Prisma | `10-technology-stack.md:440` | Recommendation | UNKNOWN | BLOCKED | Views/materialised views and report-definition registry; reserve Prisma for transactional access. |
| TECH-06 | R-6 application auth over Keycloak unless SSO required | `10-technology-stack.md:444` | Recommendation; `Decide as O-009` | VERIFIED | PASS | Resolved by `O-009`/`D-024`. |
| TECH-07 | R-7 statutory returns and cash control on roadmap now | `10-technology-stack.md:449` | Recommendation; `(D-023)` | VERIFIED | PASS | Already moved to `D-023`, before pilot. |
| TECH-08 | R-8 keep RLS as defence in depth | `10-technology-stack.md:453` | Recommendation | UNKNOWN | BLOCKED | Keep columns/policies against branch-scoping bugs. |
| TECH-09 | R-9 version the API from day one | `10-technology-stack.md:457` | Recommendation | UNKNOWN | BLOCKED | Expand-migrate-contract; never break a published field. |
| TECH-10 | R-10 defer second institution-type module set | `10-technology-stack.md:460` | Recommendation | UNKNOWN | BLOCKED | Build MFI or SACCO completely first. |
| TECH-11 | R-11 treat shadcn as source, not theme | `10-technology-stack.md:464` | Recommendation | UNKNOWN | BLOCKED | Restyle against UI tokens; check registry before forking; override chart wrapper. |
| TECH-OQ | Section 13 open questions O-009 to O-013 | `10-technology-stack.md:477-483` | Four `Resolved:`; O-013 `Open:` | UNKNOWN | BLOCKED | Only O-013 remains open: contract confirmation / hosting ruling. |

### I.3 Documentation index QA/review pending `DOC-IDX-01..20` (derived)

Source: `C:\Users\atili\aimscams-source\docs\cams-intelligence\DOCUMENTATION-INDEX.md`.
Every row below carries source status `Current`; the pending item is recorded in
the purpose cell. The extraction found 20 such rows, not 14.

| ID | Pending item | Source:line | Evidence class | Outcome | Closure needed |
|---|---|---|---|---|---|
| DOC-IDX-01 | Entries re-review/closure; no `EV-SI-039` | `:73` | UNKNOWN | NOT RUN | Independent re-review and closure ID. |
| DOC-IDX-02 | Ledger entries re-review/closure; no `EV-SI` ID | `:75` | UNKNOWN | NOT RUN | Independent re-review and closure ID. |
| DOC-IDX-03 | Asset Types independent QA pending | `:76` | UNKNOWN | NOT RUN | QA verdict and closure ID. |
| DOC-IDX-04 | Fixed Asset independent QA pending | `:77` | UNKNOWN | NOT RUN | QA verdict and closure ID. |
| DOC-IDX-05 | Requests independent QA pending | `:79` | UNKNOWN | NOT RUN | QA verdict and closure ID. |
| DOC-IDX-06 | Messages independent QA pending | `:80` | UNKNOWN | NOT RUN | QA verdict and closure ID. |
| DOC-IDX-07 | Business Account independent QA pending | `:82` | UNKNOWN | NOT RUN | QA verdict and closure ID. |
| DOC-IDX-08 | Campaigns independent QA pending | `:91` | UNKNOWN | NOT RUN | QA verdict and closure ID. |
| DOC-IDX-09 | Import/Member independent QA pending | `:101` | UNKNOWN | NOT RUN | QA verdict and closure ID. |
| DOC-IDX-10 | Import/Account independent QA pending | `:102` | UNKNOWN | NOT RUN | QA verdict and closure ID. |
| DOC-IDX-11 | Import/Transaction independent QA pending | `:103` | UNKNOWN | NOT RUN | QA verdict and closure ID. |
| DOC-IDX-12 | Settings/General independent QA pending | `:107` | UNKNOWN | NOT RUN | QA verdict and closure ID. |
| DOC-IDX-13 | Settings/Accounting independent QA pending | `:108` | UNKNOWN | NOT RUN | QA verdict and closure ID. |
| DOC-IDX-14 | Settings/Branches independent QA pending | `:109` | UNKNOWN | NOT RUN | QA verdict and closure ID. |
| DOC-IDX-15 | Settings/Products independent QA pending; `WKD-UI-0034` gaps remain | `:110` | UNKNOWN | NOT RUN | QA verdict, closure ID and gap reconciliation. |
| DOC-IDX-16 | Settings/Policies independent QA pending; Membership/Holidays/other products/Add New wizard incomplete | `:111` | UNKNOWN | NOT RUN | QA verdict, closure ID and gap reconciliation. |
| DOC-IDX-17 | Settings/Auto Debit independent QA pending; Add Filters not completed | `:112` | UNKNOWN | NOT RUN | QA verdict, closure ID and interaction evidence. |
| DOC-IDX-18 | Settings/Users independent QA pending; final wizard step not stable | `:113` | UNKNOWN | NOT RUN | QA verdict, closure ID and final-step evidence. |
| DOC-IDX-19 | Settings/Roles independent QA pending; Teller capture gap | `:114` | UNKNOWN | NOT RUN | QA verdict, closure ID and missing capture. |
| DOC-IDX-20 | Settings/Services independent QA pending; heading-only capture | `:115` | UNKNOWN | NOT RUN | QA verdict, closure ID and substantive capture. |

The index also contains 16 pending empty module folders at `:84-101` and 8
pending numbered sections. They are structural placeholders, not line-level
unfinished work items; they remain visible as `EXTERNAL EVIDENCE REQUIRED` in
the source index but are not assigned derived IDs here.

### I.4 Blueprint gaps, questions and D-023 capability rows `BP-01..23` (derived)

Sources: `C:\Users\atili\aimscams-source\docs\09-system-blueprint.md:2037-2055`
and `C:\Users\atili\aimscams-source\docs\10-technology-stack.md:262-275`.

| ID | Item | Source:line | Source status | Evidence class | Outcome | Closure needed |
|---|---|---|---|---|---|---|
| BP-01 | Dashboard not captured | `09-system-blueprint.md:2037` | Gap | UNKNOWN | BLOCKED | Confirm KPI definitions with owner. |
| BP-02 | Campaigns in navigation, no screens | `:2038` | Gap; scope `UNKNOWN` | UNKNOWN | BLOCKED | Scope decision. |
| BP-03 | Services settings screen captured but empty | `:2039` | Gap; `Assume` provider registry | ASSUMED | BLOCKED | Confirm required providers. |
| BP-04 | Member verification report: 3 screenshots produced no OCR text | `:2040` | Reconstructed from KYC tab | INFERRED | BLOCKED | Source column evidence. |
| BP-05 | MSP10 complaint return has no data source | `:2041` | Gap | UNKNOWN | BLOCKED | Complaint register specification. |
| BP-06 | MSP11 counterparty register not visible | `:2042` | Gap | UNKNOWN | BLOCKED | Counterparty entity specification. |
| BP-07 | Provision rate grids differ by institution type | `:2043` | Gap | UNKNOWN | BLOCKED | Current statutory grids. |
| BP-08 | Loan detail Charges tab weakly captured | `:2044` | Gap | INFERRED | BLOCKED | Confirm column set. |
| BP-09 | Teller client types: 11 claimed, 10 evidenced | `:2045` | Gap | INFERRED | BLOCKED | Confirm whether an eleventh type exists. |
| BP-10 | Regulator submission channel assumed export plus portal | `:2046` | `Assumed` | ASSUMED | BLOCKED | Confirm TCDC/BoT API availability. |
| BP-11 | Accounting direction: repayment debits income account | `:2047` | Gap | INFERRED | BLOCKED | Written posting policy. |
| BP-12 | Build both regulator dialects or one first? | `:2051` | Open question | UNKNOWN | BLOCKED | Owner decision. |
| BP-13 | Business account/billing wallet in scope? | `:2052` | Open question | UNKNOWN | BLOCKED | Owner decision. |
| BP-14 | Member self-service channel or back office only? | `:2053` | Open question | UNKNOWN | BLOCKED | Owner decision. |
| BP-15 | System Logs internal only or tenant export? | `:2054` | Open question | UNKNOWN | BLOCKED | Owner decision. |
| BP-16 | Which of 17 roles exist in first tenant? | `:2055` | Open question | UNKNOWN | BLOCKED | Owner decision. |
| BP-17 | Statutory returns MSP01-MSP11, TCDC and BoT dialects | `10-technology-stack.md:269` | `Recorded as D-023` | VERIFIED | PASS | Closed in source; traceability only. |
| BP-18 | Teller and vault cash control | `10-technology-stack.md:270` | `Recorded as D-023` | VERIFIED | PASS | Closed in source; traceability only. |
| BP-19 | Guarantor fund reservations, exactly-once release | `10-technology-stack.md:271` | `Recorded as D-023` | VERIFIED | PASS | Closed in source; traceability only. |
| BP-20 | Product policy versioning stamped on each loan | `10-technology-stack.md:272` | `Recorded as D-023` | VERIFIED | PASS | Closed in source; traceability only. |
| BP-21 | Unposted-transactions queue with `Resubmit` | `10-technology-stack.md:273` | `Recorded as D-023` | VERIFIED | PASS | Closed in source; traceability only. |
| BP-22 | Maker-checker approvals with segregation of duties | `10-technology-stack.md:274` | `Recorded as D-023` | VERIFIED | PASS | Closed in source; traceability only. |
| BP-23 | Tamper-evident audit trail | `10-technology-stack.md:275` | `Recorded as D-023` | VERIFIED | PASS | Closed in source; traceability only. |

Only `BP-01..16` are open. `BP-17..23` are accepted capability statements and
are not counted as open decisions.

### I.5 UI contract verification items `UI-01..27` (derived)

Source: `C:\Users\atili\aimscams-source\UI_CONTRACT.md`. The file's own status
is `repository-evidence draft`; browser computed-style verification is still
required before calling it final.

| ID | Item | Source:line | Evidence class | Outcome | Closure needed |
|---|---|---|---|---|---|
| UI-01 | Browser computed-style verification required | `:3` | UNKNOWN | NOT RUN | Browser evidence. |
| UI-02 | Documented scale conflicts with current CSS; preserve v1.2.0 until measured | `:13` | UNKNOWN | NOT RUN | Rendered measurements with route, viewport, zoom and DPR. |
| UI-03 | `--alert-danger-bg` dark contrast requires visual review | `:34` | UNKNOWN | NOT RUN | Dark-theme contrast review. |
| UI-04 | Focus ring contrast and exact rendered ring need browser review | `:46` | UNKNOWN | NOT RUN | Browser review. |
| UI-05 | Success colour not a semantic variable | `:47` | UNKNOWN | BLOCKED | Semantic inventory, then derive/name token. |
| UI-06 | Form controls use undefined `--body` at `globals.css:424` | `:49` | VERIFIED | BLOCKED | Verify cascade, then normalize to `--text-body`. |
| UI-07 | Contrast checked for every foreground/background pair in both themes | `:51` | UNKNOWN | NOT RUN | Full contrast matrix. |
| UI-08 | Verify actual Roboto font is loaded | `:65` | UNKNOWN | NOT RUN | Runtime font verification. |
| UI-09 | COA/table border overrides pending measurement | `:78` | UNKNOWN | NOT RUN | Rendered measurement. |
| UI-10 | No named global elevation scale; inventory shadows | `:79` | UNKNOWN | BLOCKED | Shadow inventory. |
| UI-11 | Overlay duration needs caller/component inventory | `:80` | UNKNOWN | BLOCKED | Caller/component inventory. |
| UI-12 | Touch target compliance at mobile sizes | `:95` | UNKNOWN | NOT RUN | Mobile check and exception record. |
| UI-13 | Button loading state to audit per caller | `:101` | UNKNOWN | NOT RUN | Per-caller loading-state audit. |
| UI-14 | Input `--body` bug and label/help/error association | `:102` | VERIFIED | BLOCKED | Cascade verification and fix. |
| UI-15 | Inspect select/dropdown search variants at runtime | `:104` | UNKNOWN | NOT RUN | Runtime inspection. |
| UI-16 | Table empty/loading/error patterns vary by page | `:106` | UNKNOWN | NOT RUN | Per-page verification. |
| UI-17 | Table numeric alignment and pagination need migration | `:106` | INFERRED | BLOCKED | Migration work. |
| UI-18 | Modal/dialog focus trap/restoration and custom Modal source evidence | `:108` | UNKNOWN | NOT RUN | Verification and source evidence. |
| UI-19 | Consolidate modal implementations only after consumer mapping | `:108` | INFERRED | BLOCKED | Consumer mapping. |
| UI-20 | Tabs keyboard and focus behavior to verify | `:109` | UNKNOWN | NOT RUN | Keyboard/focus verification. |
| UI-21 | Badge/toast/tooltip dismissal, announcements and focus/hover access | `:110` | UNKNOWN | NOT RUN | Verification. |
| UI-22 | Pagination/search/filter full keyboard/error/disabled states need adoption review | `:111` | UNKNOWN | NOT RUN | Adoption review. |
| UI-23 | Page header/empty state loading/error distinction varies by page | `:112` | UNKNOWN | NOT RUN | Per-page alignment. |
| UI-24 | Reconcile 800px shell breakpoint with 900/1050px rules at four widths | `:117` | UNKNOWN | NOT RUN | Four-width rendering and reconciliation. |
| UI-25 | Scrollbar discoverability per container | `:119` | UNKNOWN | NOT RUN | Per-container audit. |
| UI-26 | Mobile target size should be at least 44px; current 24/28/33px need review | `:120` | UNKNOWN | NOT RUN | Mobile-size review; no automatic enlargement. |
| UI-27 | Do not declare completion without browser DOM/computed style/screenshot evidence | `:128` | VERIFIED | BLOCKED | Final verification package before completion claim. |

## J. Enterprise line-level unfinished items extracted from authoritative records

This section preserves line-level items from the 16 Enterprise records that are
not fully represented by the canonical blocker/question matrix in section B.
Status strings are quoted from the source where relevant.

### J.1 Acceptance register A-01 to A-06 and addenda

Source: `docs/replication/ACCEPTANCE_REGISTER.md`.

| ID | Item | Source:line | Source status | Outcome | Dependency |
|---|---|---|---|---|---|
| AR-01 | A-01 password reset | `:57-73` | `Unverified`; `live delivery not claimed`; `production still unverified` | UNKNOWN | Live `/start`, `/verify`, `/complete` evidence and production config. |
| AR-02 | A-02 transaction lifecycle | `:77-117` | `Implemented and locally tested; not business or production accepted`; `local bootstrap BLOCKED, and CI/production runtime UNKNOWN` | BLOCKED | `Q-009`, A-04 finance mapping, A-03 production controls. |
| AR-03 | A-03 migration and recovery | `:121-141` | `production acceptance remains open`; 27-migration baseline | BLOCKED | Production provenance, backup, restore, rollback and DBA sign-off. |
| AR-04 | A-04 finance configuration | `:145-163` | `implementation must use the approved configuration and be tested against it`; `presentation only` | BLOCKED | Approved COA, tax, year and inter-branch configuration plus consumption proof. |
| AR-05 | A-05 notifications | `:167-187` | `production delivery and SMS are not activated` | BLOCKED | Provider, sender ID, SMTP/TLS and activation authorization. |
| AR-06 | A-06 import | `:191-232` | `not business or production accepted`; `local bootstrap BLOCKED, and CI/production runtime UNKNOWN` | BLOCKED | Business terminology, approved mappings and production controls. |
| AR-07 | System-wide additions | `:236-260` | `not production accepted`; production CSRF proof and human visual review required | BLOCKED | `FINAL_PENDING_CLASSIFICATION_2026-11-28.md` evidence package. |
| AR-08 | Final determination | `:264-289` | `NO-GO for production acceptance`; all production gates `FAIL/BLOCKED/NOT RUN/UNKNOWN` | FAIL | Named independent reviews and owner decisions. |
| AR-09 | Classification addendum | `:291-310` | Outstanding policy, platform, DBA, CI, human review and authorization remain open | BLOCKED | 32-migration current state; numbering rerun evidence does not close policy. |
| AR-10 | Final remediation addendum | `:312-349` | Intermittent `ECONNREFUSED 127.0.0.1:5042` did not fail tests; gapless/retry `not implemented or claimed`; pixel review `NOT RUN` | UNKNOWN | QA recheck `PASS` at `:344-346`; final disposition unchanged at `:348-349`. |

### J.2 Implementation gap analysis

Source: `docs/replication/IMPLEMENTATION_GAP_ANALYSIS.md`.

| ID | Group | Source:line | Count | Outcome | Dependencies |
|---|---|---|---|---|---|
| IGA-01 | Status vocabulary and `96 of 127` route gap | `:7,11-20` | 96 routes | BLOCKED | Source evidence and phased implementation. |
| IGA-02 | Session lock, SPA manual path switch for 2 routes, route guard, permission-aware nav | `:28-31` | 4 rows | BLOCKED | Live idle evidence, router work and grant-driven nav. |
| IGA-03 | Dashboard metrics and unsupported panels | `:38-48` | 11 rows | BLOCKED | Owner confirmation, arrears classification, human visual review and sign-off. |
| IGA-04 | Clients list, search/filters/sorting/paging, add/edit/detail, groups, activation link, KYC documents | `:54-61` | 8 rows | BLOCKED | Implementation and source evidence. |
| IGA-05 | Settings: branches, organisation, accounting, users, roles, services, products, policies, holidays, auto-debit | `:67-77` | 11 rows | BLOCKED | Implementation and admin UI. |
| IGA-06 | Savings account list, open account, detail/status, interest and limits | `:83-86` | 4 rows | BLOCKED | Port savings rules. |
| IGA-07 | Loan application list, wizard, documents, approval, loan list/detail, schedule, disbursement/repayment, sectors | `:92-100` | 8 rows | BLOCKED | State machine, schedule engine and regulator confirmation. |
| IGA-08 | Teller entry, till sessions, history, requests, all transactions, online/reconciliation, reversal | `:105-111` | 7 rows | BLOCKED | Source inspection and implementation. |
| IGA-09 | Chart of accounts, entries, ledger, reports hub and 17 reports | `:117-121` | 5 rows | BLOCKED | Double entry and Phase 6 reports. |
| IGA-10 | Request inbox, messages, segments, campaigns, imports | `:127-131` | 5 rows | BLOCKED | Provider inspection and implementation. |
| IGA-11 | Report hubs, 24 loan pages, 15 MSP pages, 17 accounting reports, 2 statements | `:137-141` | 5 rows | BLOCKED | Verify each live report; confirm regulator taxonomy. |
| IGA-12 | Business account and system logs | `:147-148` | 2 rows | BLOCKED | Inspect and implement. |

### J.3 Replication matrix

Source: `docs/replication/REPLICATION_MATRIX.md`.

| ID | Item | Source:line | Outcome | Dependency |
|---|---|---|---|---|
| RM-01 | 35 routes still `planned`; `planned` means implementation has not passed acceptance gate | `:5-6,11-23,31-65` | BLOCKED | Acceptance evidence per route. |
| RM-02 | `dashboard.members.view` and reserved `reports.view` must be checked against seeded grants | `:71-73,125-130` | UNKNOWN | Grant verification; `reports.view` reserved until each hub is inspected. |
| RM-03 | Tracker covers only 34 routes; report rows stay planned; MSP taxonomy unavailable; business account and reserved permissions unverified | `:132-144` | BLOCKED | Tracker rows, report source inspection, regulator list and grant seeding. |

### J.4 Page-by-page tracker

Source: `docs/replication/PAGE_BY_PAGE_TRACKER.md`.

| ID | Item | Source:line | Observed count | Outcome |
|---|---|---|---|---|
| PBT-01 | 133 phase rows with acceptance `NOT_STARTED` 127, `IN_PROGRESS` 2, `PASS` 3, `PASS (owner accepted 2026-11-25)` 1 | `:158-290` | 133 rows | BLOCKED |
| PBT-02 | Source inspected `No` 127 / `Yes` 6; gap analysis `Pending` 127, `Done` 4, `Partial` 2 | `:158-290` | 133 rows | BLOCKED |
| PBT-03 | Live route `unverified` 90 plus `unverified hub` 6 | `:158-290` | 96 rows | BLOCKED |
| PBT-04 | Six hub rows | `:158,188,195,210,272,287` | 6 | BLOCKED |
| PBT-05 | Mixed rows where acceptance passed but other checks are `NOT_STARTED` or partial | `:193-194,273,274,278,280` | 5 rows | UNKNOWN |
| PBT-06 | 23 top-level routes reachable with labelled synthetic data, not accepted | `:40-54` | 23 | UNKNOWN |
| PBT-07 | 41 routes / 82 route screenshots plus 1 dialog; 31 routes with mobile table actions outside initial viewport | `:56-78` | 41 / 82 / 31 | NOT RUN for visual review |
| PBT-08 | 116/116 frontend and 114/114 backend checks are interaction/DOM checks, not visual review or workflow approval | `:91-120` | 116 / 114 | UNKNOWN |
| PBT-09 | Dashboard: 8 metrics, 5 charts, 25 unsupported panels with reasons; definitions and review open | `:134-152` | 25 | BLOCKED |

### J.5 Visual acceptance and fresh review pack

Sources: `docs/replication/VISUAL_ACCEPTANCE_REGISTER.md` and
`docs/replication/VISUAL_REVIEW_PACK_2026-11-28.md`.

| ID | Item | Source:line | Outcome | Dependency |
|---|---|---|---|---|
| VA-01 | 106 captured images; 0 visually inspected; 0 accepted as visually matching reference | `VISUAL_ACCEPTANCE_REGISTER.md:25-39` | NOT RUN | Named human/vision-capable reviewer and decision. |
| VA-02 | Inventory: 83 historical + 15 acceptance (5 successful, 10 failed/timeout) + 2 footer + 6 row actions/pagination | `VISUAL_ACCEPTANCE_REGISTER.md:25-39` | NOT RUN | Review or replacement of failed captures. |
| VA-03 | 82 route results; 31 routes horizontally scrollable, not clipped; not visual judgments | `VISUAL_ACCEPTANCE_REGISTER.md:46-64` | UNKNOWN | Visual review. |
| VA-04 | Failed captures are not acceptance evidence; all-transactions has no new successful capture | `VISUAL_ACCEPTANCE_REGISTER.md:71-82` | BLOCKED | New capture if required. |
| VA-05 | No correction was made from visual inspection; reference image was not opened; `visual_review_performed=False` | `VISUAL_ACCEPTANCE_REGISTER.md:84-101` | NOT RUN | Human review before any visual claim. |
| VR-01 | Fresh pack: 27 captures, 0 failed, 0 console errors, capture exit 0; 16 desktop + 11 mobile | `VISUAL_REVIEW_PACK_2026-11-28.md:25-79,89-118` | PASS for capture only | Not acceptance. |
| VR-02 | Pack does not prove backend persistence, PostgreSQL behavior, permissions, journal correctness, production configuration or business acceptance; reviewer identity/date/findings `UNKNOWN` | `VISUAL_REVIEW_PACK_2026-11-28.md:139-152` | NOT RUN | Human review and independent scope decision. |

### J.6 Security acceptance report

Source: `docs/replication/SECURITY_ACCEPTANCE_REPORT.md`.

| ID | Group | Source:line | Outcome | Dependency |
|---|---|---|---|---|
| SA-01 | Passing local tests are not production security approval; production origin/proxy/cookie/TLS, audit immutability, secret store and monitoring unresolved | `:6-24,126-133` | BLOCKED | Production evidence package. |
| SA-02 | 18 live/production-result cells unverified, including live reset, delivery, role design, branch topology, API authorization trace, CSRF, throttling, secret store, TLS, audit coverage, dependency monitoring | `:48-65` | UNKNOWN | Live authorized evidence. |
| SA-03 | Configuration evidence not production evidence; SMS deliberately fake; accessibility tests not visual review | `:69-80` | UNKNOWN | Production config and human visual review. |
| SA-04 | P0 branch-scope enforcement open system-wide; session lock/reauth endpoints return 400 and overlay unmounted; OTP resend remains anonymous and does not invalidate earlier codes | `:93-103` | BLOCKED | Owner rule, implementation and tests. |

### J.7 Production security preparation

Source: `docs/replication/PRODUCTION_SECURITY_PREPARATION_2026-11-28.md`.

| ID | Finding | Source:line | Evidence class | Outcome | Needed |
|---|---|---|---|---|---|
| PSP-01 | Deployed production config, proxy/TLS terminator, secret store, monitoring platform, DB grants/triggers and CI logs absent | `:15-21` | VERIFIED absence; production UNKNOWN | BLOCKED | Production evidence. |
| PSP-02 | Claim table: local PASS/code PASS; forwarded headers, HSTS, HTTPS redirection, DataProtection, audit immutability, secret store, TLS/StartTLS and monitoring `NOT VERIFIED` | `:27-36` | UNKNOWN | BLOCKED | Deployed configuration and behavior evidence. |
| PSP-03 | Twelve safe-next-check rows are not present or only partially present | `:42-53` | UNKNOWN | BLOCKED | Proxy tests, config inspection, alert evidence. |
| PSP-04 | Seven production-evidence rows with named Security, Platform/DevOps, QA, SRE/Operations and DBA/Platform owners | `:59-65,69` | UNKNOWN | BLOCKED | Evidence packages and independent review. |

### J.8 Migration and recovery preparation

Source: `docs/replication/MIGRATION_RECOVERY_PREPARATION_2026-11-28.md`.

| ID | Item | Source:line | Outcome | Dependency |
|---|---|---|---|---|
| MRP-01 | Document does not authorize production migration, backup, restore or deployment; A-03 remains `EXTERNAL EVIDENCE REQUIRED` | `:3-17` | BLOCKED | Explicit owner authorization and evidence. |
| MRP-02 | `MIGRATION_COUNT=32`; 27 migrations/40 tables are stale baseline figures; first `20261114131310_InitialStaffIdentity`, last `20261127064957_AddTransactionProcessing` | `:29-41` | VERIFIED local | Production provenance still absent. |
| MRP-03 | Local restore rehearsal `COMPARE_EXIT=0` is not a production backup restore; provenance gaps for untracked and existing migrations | `:43-79` | PASS local / UNKNOWN production | DBA-signed apply record, backup and history. |
| MRP-04 | Bootstrap blocked locally; CI runtime `UNKNOWN`; required DBA, platform, change-manager and CI-owner evidence rows remain open | `:81-116` | BLOCKED | Platform-compatible runner and observed CI run. |

### J.9 Master progress, final acceptance and independent audit

Sources: `MASTER_PROGRESS.md`, `FINAL_ACCEPTANCE_REPORT.md` and
`INDEPENDENT_AUDIT_AND_GO_NO_GO_REPORT.md`.

| ID | Item | Source:line | Outcome | Dependency |
|---|---|---|---|---|
| MP-01 | Thirteen open next items including policy, migration, security, visual review, human review and authorization | `MASTER_PROGRESS.md:140-172` | BLOCKED | Owner decisions and external evidence. |
| MP-02 | Bootstrap blocked locally and CI/production runtime `UNKNOWN`; do not deploy | `MASTER_PROGRESS.md:46-51,127-132,183` | BLOCKED | Runner and observed CI run. |
| FAR-01 | Thirteen outstanding risks all `Open`: A-01 live evidence, A-02 rules, A-03 DBA sign-off, A-04 COA/sign-off, A-05 SMTP/SMS, A-06 mappings/terminology, human visual review, production CSRF, OTP bypass, audit coverage, secret store/TLS, continuous NuGet monitoring, push authorization | `FINAL_ACCEPTANCE_REPORT.md:249-261` | BLOCKED | Close each risk with named evidence. |
| FAR-02 | 106 images: 0 inspected, 0 accepted; fresh 27-image pack has no human approval | `FINAL_ACCEPTANCE_REPORT.md:185-221` | NOT RUN | Human review. |
| IAG-01 | Seven open backend design defects: branch scope, session lock/reauth, loan approval, charge binding, reset audit, OTP resend, empty foreign keys | `INDEPENDENT_AUDIT_AND_GO_NO_GO_REPORT.md:170-184` | BLOCKED | Owner rules, implementation and tests. |
| IAG-02 | Six security NO-GO reasons; full CSRF matrix not executed against production configuration | `INDEPENDENT_AUDIT_AND_GO_NO_GO_REPORT.md:236-247` | BLOCKED | Production edge evidence. |
| IAG-03 | Bootstrap runtime `Not run locally; Linux pty unavailable`; remote CI gate only; branch protection separate owner task | `INDEPENDENT_AUDIT_AND_GO_NO_GO_REPORT.md:298-312` | BLOCKED | Linux runner and owner branch-protection decision. |
| IAG-04 | Twelve exact management actions; until all twelve close, decision remains `NO-GO` | `INDEPENDENT_AUDIT_AND_GO_NO_GO_REPORT.md:381-418` | BLOCKED | Owner action closure. |
| IAG-05 | Non-blocking maintainability items: 15+ repeated fetch/abort/error components, `ProductsPage.tsx` `any`, dead/unwired modules, one-off scripts, near-twin reports, stale ESLint directive | `INDEPENDENT_AUDIT_AND_GO_NO_GO_REPORT.md:90-115` | UNKNOWN | Scheduled remediation; not acceptance blockers. |

### J.10 A-02/A-06 rule reconciliation

Source: `docs/replication/A02_A06_RULE_RECONCILIATION_2026-11-27.md:42-64`.
Every row ends in unresolved policy, source, production, CI or human-review
uncertainty; the file's determination remains `FAIL for final acceptance` and
production `NO-GO` at `:66-89`.

| ID | Rule row | Source:line |
|---|---|---|
| RR-01 | A-02 operational requirement | `:42` |
| RR-02 | Explicit ledger selection and balanced posting | `:43` |
| RR-03 | Submit/approve/reject conflict | `:44` |
| RR-04 | Maker-checker and no self-approval | `:45` |
| RR-05 | Amount thresholds | `:46` |
| RR-06 | Fees and charges | `:47` |
| RR-07 | Reversal request | `:48` |
| RR-08 | Reversal approval and effects | `:49` |
| RR-09 | Status/history/audit | `:50` |
| RR-10 | Idempotency | `:51` |
| RR-11 | Concurrency tokens | `:52` |
| RR-12 | Reconciliation | `:53` |
| RR-13 | Branch scope and action permission | `:54` |
| RR-14 | A-06 operational requirement | `:55` |
| RR-15 | Import template and correction | `:56` |
| RR-16 | Import validation and duplicates | `:57` |
| RR-17 | Import execution path | `:58` |
| RR-18 | Import row status `IMPORTED` | `:59` |
| RR-19 | Finance-approved configuration integration | `:60` |
| RR-20 | PostgreSQL transaction harness | `:61` |
| RR-21 | Production migration and recovery | `:62` |
| RR-22 | Production CSRF/proxy/cookies/TLS/secrets | `:63` |
| RR-23 | Human visual review | `:64` |

### J.11 Approval authority evidence

Source: `docs/replication/APPROVAL_AUTHORITY_EVIDENCE_2026-11-28.md:24-34,36-82`.

| ID | Item | Source:line | Outcome | Needed |
|---|---|---|---|---|
| AAE-01 | No authoritative numeric threshold matrix exists | `:24,38-52` | UNKNOWN | Owner-approved matrix with operations, currency and boundaries. |
| AAE-02 | No band names, ordering or inclusive/exclusive boundaries | `:25-26` | UNKNOWN | Owner decision. |
| AAE-03 | No manager/administrator role-to-band mapping | `:27` | UNKNOWN | Named roles and grants. |
| AAE-04 | No dedicated reversal-approval permission enforced | `:28` | BLOCKED | Permission contract decision. |
| AAE-05 | Frontend catalogue and backend enforcement disagree | `:29` | BLOCKED | Decide reuse or add `transactions.reversal.approve`. |
| AAE-06 | No threshold was invented | `:30` | VERIFIED | Preserve absence until decision. |
| AAE-07 | Reversal-name inference must not be added | `:31` | VERIFIED | Preserve absence until decision. |
| AAE-08 | Effective date and closed-period/reversal-date treatment unresolved | `:58-71` | UNKNOWN | Owner decision. |
| AAE-09 | Eleven missing-value bullets and eleven required-owner-decision items remain | `:38-52,58-71` | BLOCKED | Governed matrix before any implementation. |
| AAE-10 | Document does not create policy or approve implementation | `:3-6` | VERIFIED | Separate owner approval required. |
| AAE-11 | `Q-009` remains open | `:71` | BLOCKED | Close via governed decision. |

### J.12 Finance configuration and `IMPORTED` evidence

Source: `docs/replication/FINANCE_CONFIGURATION_AND_IMPORTED_EVIDENCE_2026-11-28.md`.

| ID | Item | Source:line | Outcome | Needed |
|---|---|---|---|---|
| FC-01 | Approved live Finance configuration not accessible; no machine-readable export or read-only access | `:25` | BLOCKED | Redacted export or authorized access. |
| FC-02 | Non-zero fee/tax imports rejected; no approved ledger mapping; product selections not persisted | `:26` | BLOCKED | Owner decision plus external evidence. |
| FC-03 | `IMPORTED` technical meaning verified; product label unconfirmed and source copy conflicting | `:27,95-108` | UNKNOWN | Product decision. |
| FC-04 | Duplicate active COA code `3401`; local guard added, approved identity absent | `:28,86` | BLOCKED | Finance identity decision. |
| FC-05 | Inter-branch ledger selection stored, but no branch-pair/counterparty/posting rule | `:29` | BLOCKED | Approved rule. |
| FC-06 | Governed disposition unchanged | `:30` | FAIL | No new approval. |
| FC-07 | Five additional high findings: missing journal dimensions, period-close rules, approved mapping application, CI/production runtime | `:32-76` | BLOCKED | Evidence and decisions. |
| FC-08 | Twelve configuration-evidence rows mostly `Open`; COA groups/ledgers 38/94; cash/bank 4; two financial years; no seeded tax rates | `:78-93` | BLOCKED | Approved values and rules. |
| FC-09 | Ten `IMPORTED` terminology rows across local code, docs, frontend, fixtures, harness and source | `:95-108` | UNKNOWN | One governed product decision. |
| FC-10 | Nine required owner evidence items | `:110-130` | BLOCKED | Finance evidence package. |

### J.13 S/N continuity evidence

Source: `docs/replication/SN_CONTINUITY_EVIDENCE_2026-11-28.md`.

| ID | Item | Source:line | Outcome | Dependency |
|---|---|---|---|---|
| SN-01 | Static source evidence, not pixel inspection or human visual fidelity approval | `:3-23` | UNKNOWN | Human visual review. |
| SN-02 | 28 matrix rows; six rows `PASS for structure; no multi-page data to test`; one documented exception; one not applicable | `:29-60` | PASS for structure only | Live multi-page data evidence. |
| SN-03 | 75 report routes: 69 detail routes render `ReportPage`, six are hubs | `:62-85` | PASS for structure only | Per-report source and visual evidence. |
| SN-04 | Empty-state tables verify leading header/footer structure, not multi-page continuity with live records; pixel review `NOT RUN` | `:62-85` | NOT RUN | Live data and pixel review. |

## K. Dispositions and preservation statement

This register only consolidates unfinished work. It does not approve policy,
supply production evidence, perform human visual review, run an observed CI
gate, mutate Wakandi, deploy, commit, push, merge, change Git history or alter
production data. Final acceptance remains **FAIL for final acceptance** and
production remains **NO-GO**.
