# Final pending classification — 2026-11-28

This matrix classifies the final A–H package, the System Owner’s later directive,
the independent QA addendum, and every governed blocker or open question that
remains unresolved. It preserves **FAIL for final acceptance** and production
**NO-GO**. Owner decisions, external evidence, human review and authorization
are not treated as implementation, test evidence, business acceptance or
production readiness.

## Vocabulary

The owner-requested labels are work categories, not governed outcome statuses.

- **Category** uses the owner-directed labels: `RESOLVED WITH EVIDENCE`,
  `IMPLEMENTED AND TESTED`, `TECHNICALLY VERIFIED`, `OWNER DECISION REQUIRED`,
  `EXTERNAL EVIDENCE REQUIRED`, `HUMAN REVIEW REQUIRED`, `NOT TESTED` and
  `BLOCKED`.
- **Evidence class** uses `.opencode/reference/concepts.md`: `VERIFIED`,
  `INFERRED`, `ASSUMED` or `UNKNOWN`.
- **Outcome** uses the governed acceptance vocabulary: `PASS`, `FAIL`,
  `BLOCKED`, `NOT RUN` or `UNKNOWN`. The strings `FAIL for final acceptance`
  and `NO-GO` are dispositions recorded in the acceptance register, not new
  outcome values.

A row may be `VERIFIED` as evidence of local work and still have an `UNKNOWN`
or `BLOCKED` outcome for business or production acceptance. Outcome cells use
only the exact values above. Qualifiers such as `local`, `source`, `capture`,
`recorded` and `live` remain in the evidence, question or reason columns; they
are not outcome values. Category cells use one owner-directed label only; where
two concerns apply, the secondary concern is stated in the reason column.

## Classification matrix

| Item | Category | Evidence class | Outcome | Evidence | Question or evidence needed | Owner | Why it remains open |
|---|---|---|---|---|---|---|---|
| Final acceptance disposition | RESOLVED WITH EVIDENCE | VERIFIED | FAIL | `SYSTEM_OWNER_ACCEPTANCE_DIRECTIVE.md`; `FINAL_A_TO_H_COMPLETION_PACKAGE_2026-11-28.md` | None | System Owner | Recorded as `FAIL for final acceptance`; no new disposition was granted. |
| Production disposition | RESOLVED WITH EVIDENCE | VERIFIED | FAIL | `ACCEPTANCE_REGISTER.md`, final determination and 2026-11-28 addendum | None | System Owner | Recorded as `NO-GO`; no production authorization or evidence was supplied. |
| A-02 transaction lifecycle | IMPLEMENTED AND TESTED | VERIFIED | PASS | `TRANSACTION_IMPORT_VERIFICATION_2026-11-27.md`; `POSTGRESQL_RUNTIME_EVIDENCE_2026-11-28.md`; backend and Playwright logs | None for local implementation | Orchestrator | Business acceptance still waits on policy and Finance evidence. |
| A-06 editable import | IMPLEMENTED AND TESTED | VERIFIED | PASS | `TRANSACTION_IMPORT_VERIFICATION_2026-11-27.md`; import Playwright tests; `FINANCE_CONFIGURATION_AND_IMPORTED_EVIDENCE_2026-11-28.md` | None for local implementation | Orchestrator | Business terms, fee/tax policy and production evidence remain open. |
| Transaction numbering and collision safety | IMPLEMENTED AND TESTED | VERIFIED | PASS | `NUMBERING_AND_COLLISION_EVIDENCE_2026-11-28.md`; `CONCURRENT_NUMBERING_EVIDENCE_2026-11-28.md` | None for the no-duplicate invariant | Orchestrator | Direct duplicate rejection and eight simultaneous allocations are verified; production behavior is separate. |
| Gapless numbering or automatic retry | OWNER DECISION REQUIRED | UNKNOWN | UNKNOWN | `CONCURRENT_NUMBERING_EVIDENCE_2026-11-28.md` | Is gapless numbering or automatic retry after a `23505` collision an acceptance requirement? | System Owner / QA | The current count-based allocator rejects duplicates through the unique index; retry and gaplessness were not implemented or claimed. |
| PostgreSQL `xmin` stale-context rejection | IMPLEMENTED AND TESTED | VERIFIED | PASS | `POSTGRESQL_RUNTIME_EVIDENCE_2026-11-28.md`; transaction harness PASS line | None | Orchestrator | Production concurrency behavior is not evidenced. |
| Import duplicate active ledger code guard | IMPLEMENTED AND TESTED | VERIFIED | PASS | `IMPORT_DUPLICATE_LEDGER_GUARD_2026-11-28.md`; `TransactionImportService.cs`; `TransactionEndpointTests.cs` | None for ambiguity rejection | Orchestrator | The approved identity rule for duplicate code `3401` is absent. |
| Full browser gate after corrections | TECHNICALLY VERIFIED | VERIFIED | PASS | `npm test`; `224 passed (15.1m)`; `FULL_PLAYWRIGHT_EXIT=0`; `C:\Users\atili\AppData\Local\Temp\opencode\playwright-final-rerun-2026-11-28\` | None | Orchestrator | Mock API only; not PostgreSQL-backed or production accounting proof. Intermittent local proxy errors did not fail tests. |
| Non-browser gates | TECHNICALLY VERIFIED | VERIFIED | PASS | `C:\Users\atili\AppData\Local\Temp\opencode\final-gates-2026-11-28-after-copy\`; final duplicate-guard logs | None | Orchestrator | Point-in-time checks only; not deployed posture or complete security proof. |
| UI copy and contrast corrections | IMPLEMENTED AND TESTED | VERIFIED | PASS | `ChartOfAccountsPage.tsx`; `OnlineTransactionsPage.tsx`; `src/ui/ui.css`; focused axe rerun | None for the tested corrections | Orchestrator | Human visual approval remains separate. |
| Visual capture pack | TECHNICALLY VERIFIED | VERIFIED | PASS | `VISUAL_REVIEW_CHECKLIST_2026-11-28.md`; 27 valid PNGs; hash match; no captured console errors | None for technical capture | Orchestrator | Synthetic mock-API screenshots do not prove behavior, accounting, permissions or production configuration. |
| Visual human review | HUMAN REVIEW REQUIRED | UNKNOWN | NOT RUN | `VISUAL_REVIEW_CHECKLIST_2026-11-28.md`; `B-011`, `Q-007` | Who will review all 27 fresh images and the historical pack, on what date, with what findings and decision? | System Owner / named visual reviewer | No reviewer identity, date, findings or decision was supplied; the orchestrator did not pixel-inspect the images. |
| Finance approval existence | RESOLVED WITH EVIDENCE | VERIFIED | PASS | `D-036`; `SYSTEM_OWNER_ACCEPTANCE_DIRECTIVE.md` | None | System Owner | Owner confirmed approval; implementation access and observed consumption are separate. |
| `IMPORTED` technical meaning | RESOLVED WITH EVIDENCE | VERIFIED | PASS | Owner directive; `FINANCE_CONFIGURATION_AND_IMPORTED_EVIDENCE_2026-11-28.md` | None for implementation semantics | System Owner | Recorded as successfully ingested into the import workspace; not approved, posted or journal-posted. |
| `IMPORTED` product-facing terminology | OWNER DECISION REQUIRED | UNKNOWN | UNKNOWN | `FINANCE_CONFIGURATION_AND_IMPORTED_EVIDENCE_2026-11-28.md`; `B-010` | Should the product expose `IMPORTED`, and what status should appear after approval and posting? | System Owner / Product owner | The owner supplied technical semantics but not a product-label decision. |
| Exact A-02/A-04 thresholds, escalation bands and role-to-band mapping | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | `APPROVAL_AUTHORITY_EVIDENCE_2026-11-28.md`; `financial-rules.md`; `Q-009` | Supply the governed matrix: operations, currency, min/max and boundaries, roles, escalation, waived bands, branch scope, effective date and approver | Management / System Owner | The owner explicitly declined invented limits; no authoritative matrix exists. |
| Reversal manager/administrator role mapping | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | `APPROVAL_AUTHORITY_EVIDENCE_2026-11-28.md`; `financial-rules.md` | Which named roles and grants count as manager/administrator for reversal request and approval? | Management / System Owner | Role names are not authority; source defaults must not be copied. |
| Reversal-approval permission contract | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | `TransactionModels.cs`; `RoleManagementPage.tsx`; `backend/Program.cs` | Should reversal approval reuse `transactions.approve`, or should an enforced `transactions.reversal.approve` be added to backend, UI, grants and tests? | Management / System Owner | Frontend catalogue and backend enforcement disagree; no governed decision exists. |
| Fee, tax, calculation sequence and ledger treatment | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | `financial-rules.md`; `A02_A06_RULE_RECONCILIATION_2026-11-27.md` | If not already in the approved Finance records, supply exact rates, order, ledgers and worked examples | Finance / System Owner | Invented financial policy is prohibited; non-zero unapproved fee/tax remains invalid. |
| Duplicate COA code `3401` identity | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | `IMPORT_DUPLICATE_LEDGER_GUARD_2026-11-28.md`; `FINANCE_CONFIGURATION_AND_IMPORTED_EVIDENCE_2026-11-28.md` | Which of the duplicated active ledger codes is authoritative, and how should the duplicate be retired? | Finance / System Owner | The local fail-safe rejects ambiguity; an approved identity decision was not supplied. |
| Financial-year lock/close rules and approved journal dimensions | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | `FINANCE_CONFIGURATION_AND_IMPORTED_EVIDENCE_2026-11-28.md`; `B-009` | Supply approved lock/close rules and the required branch, product, member and other journal dimensions | Finance / System Owner | No governed rules or dimension list exists in the inspected records. |
| Finance-approved COA/tax/inter-branch export and app consumption | EXTERNAL EVIDENCE REQUIRED | UNKNOWN | BLOCKED | `D-036`; `FINANCE_CONFIGURATION_AND_IMPORTED_EVIDENCE_2026-11-28.md` | Supply a redacted approved configuration export plus observed application consumption evidence | Finance / application owner | Approval is recorded, but development access and actual consumption were not evidenced. |
| A-03 production migration provenance, backup, restore, rollback, change window, approver and DBA sign-off | EXTERNAL EVIDENCE REQUIRED | UNKNOWN | BLOCKED | `MIGRATION_RECOVERY_PREPARATION_2026-11-28.md`; `A03_DATABASE_MIGRATION_READINESS.md` | Supply apply history, backup and restore evidence, rollback decision, window, named approver and DBA sign-off | DBA / change manager | The isolated rehearsal is implementation evidence only; no production action was authorized. |
| Bootstrap harness local runtime | BLOCKED | VERIFIED | BLOCKED | `POSTGRESQL_RUNTIME_EVIDENCE_2026-11-28.md`; `interactive_probe.py` | Provide a platform-compatible run or an approved isolated Linux runner | DevOps / CI owner | POSIX-only `pty.fork()` fails on Windows; WSL has no .NET SDK in this environment. |
| CI harness observed run | EXTERNAL EVIDENCE REQUIRED | UNKNOWN | UNKNOWN | `.github/workflows/ci.yml`; final package section D | Supply an observed `workflow_dispatch` run ID, logs and result if CI is relied upon as a gate | CI owner | Configuration and local execution do not prove a run occurred. |
| Production PostgreSQL behavior | EXTERNAL EVIDENCE REQUIRED | UNKNOWN | UNKNOWN | Final package section F; security preparation report | Supply authorized production evidence or a staging-equivalent controlled run | Platform / DBA owner | No production connection or change was authorized. |
| Production CSRF origin/proxy/cookie/TLS behavior | EXTERNAL EVIDENCE REQUIRED | UNKNOWN | BLOCKED | `PRODUCTION_SECURITY_PREPARATION_2026-11-28.md`; `SECURITY_ACCEPTANCE_REPORT.md` | Supply redacted request traces, proxy config, cookie attributes, TLS chain and valid/invalid token behavior through the real edge | Security / Platform owner | Local CSRF tests do not traverse the deployed trust boundary. |
| Secret store, monitoring/alerting and audit immutability | EXTERNAL EVIDENCE REQUIRED | UNKNOWN | BLOCKED | `PRODUCTION_SECURITY_PREPARATION_2026-11-28.md`; `B-017` | Supply secret-provider config, alert rules and sample alert, log retention, database grants, append-only proof, and backup/WORM evidence | Platform / Security / DBA / SRE owners | Startup code and local tests do not prove production controls. |
| Forwarded headers, HSTS and HTTPS redirection | EXTERNAL EVIDENCE REQUIRED | UNKNOWN | BLOCKED | `PRODUCTION_SECURITY_PREPARATION_2026-11-28.md` | Confirm deployment topology and trusted proxy list, then supply deployed config and behavior evidence | Platform / Security owner | These controls are absent from inspected startup; topology is required before implementation. |
| System-wide S/N source continuity | TECHNICALLY VERIFIED | VERIFIED | PASS | `SN_CONTINUITY_EVIDENCE_2026-11-28.md`; registered routes in `src/App.tsx`; shared grid components | None for source-level coverage | Orchestrator | Pixel-level review and live multi-page data continuity remain outside this evidence. |
| Watchers or screenshots as accounting proof | RESOLVED WITH EVIDENCE | VERIFIED | FAIL | `FINAL_A_TO_H_COMPLETION_PACKAGE_2026-11-28.md`; visual checklist limits | None | System Owner | Explicitly rejected as proof of accounting, permissions, production data or production behavior. |
| CSRF JSON-error middleware retained | RESOLVED WITH EVIDENCE | VERIFIED | PASS | `backend/Program.cs`; `CsrfTokenTests.cs`; owner directive | None | System Owner | `.DisableAntiforgery()` was rejected and removed; JSON error contract remains. |
| Maker-checker controls | RESOLVED WITH EVIDENCE | VERIFIED | PASS | `TransactionPostingService.cs`; backend and PostgreSQL harnesses | None for the agreed design | System Owner | Self-approval denial and two-step reversal are enforced; weakening is prohibited. |
| Reversal design | IMPLEMENTED AND TESTED | VERIFIED | PASS | `TRANSACTION_IMPORT_VERIFICATION_2026-11-27.md`; PostgreSQL harness PASS lines | None for the agreed design | System Owner | Requester creates pending `ReversalOfId`; approver differs; effects apply on approval. |
| Independent addendum QA findings | RESOLVED WITH EVIDENCE | VERIFIED | PASS | `FINAL_ADDENDUM_QA_2026-11-28.md`; preserved browser log; final diff inventory; this matrix | None for documented remediation | Orchestrator / QA owner | The findings are retained as evidence. The first follow-up QA found residual vocabulary and count defects; those were corrected before the final recheck recorded in `FINAL_ADDENDUM_QA_2026-11-28.md`. |
| Commit, push, merge, deployment, tag or production change | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Final package section H; no such command in this work | Authorize the exact revision and operation separately, if desired | System Owner | The later owner directive did not grant new history-change or production authorization. |
| A-05 production notifications | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | `B-003`, `D-037`, `Q-002`, `Q-006` | Supply provider, sender ID, SMTP/TLS evidence and explicit activation authorization when approaching live operation | System Owner / Operations | Deliberately deferred by owner; no real notification was sent. |

## Governed blockers

Each blocker is listed separately. Where a blocker overlaps a matrix row above,
the matrix supplies the detailed local evidence and this table preserves the
governed blocker question and owner.

| Blocker | Category | Evidence class | Outcome | Question or evidence needed | Owner | Why it remains open |
|---|---|---|---|---|---|---|
| B-001 report subpage reachability | EXTERNAL EVIDENCE REQUIRED | UNKNOWN | UNKNOWN | Supply current source-route evidence for every report hub and child report, or confirm that the historical route-inventory blocker is closed | Source evidence owner | The historical inventory depended on live Wakandi hub inspection; this work did not mutate or newly inspect live Wakandi. |
| B-002 MSP regulatory taxonomy | EXTERNAL EVIDENCE REQUIRED | UNKNOWN | BLOCKED | Supply the published regulator code list and confirm mandatory MSP returns | Regulatory / Finance owner | Source taxonomy is synthetic and cannot be certified. |
| B-003 notification providers | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Confirm SMS provider, sender ID, SMTP host, credentials and activation authorization | System Owner / Operations | Deferred by `D-037`; no real delivery evidence was created. |
| B-004 dashboard metric definitions | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Supply authoritative definitions for savings, PAR, cash-flow and arrears metrics | System Owner / Finance | Unsupported panels remain explicitly unavailable under `D-029`. |
| B-005 PostgreSQL restart behavior | EXTERNAL EVIDENCE REQUIRED | UNKNOWN | BLOCKED | Supply observed machine-restart and scheduled-task startup evidence | DevOps / DBA | Local harness use does not prove host boot behavior. |
| B-006 live reset and OTP evidence | RESOLVED WITH EVIDENCE | UNKNOWN | BLOCKED | Supply authorized `/start`, `/verify` and `/complete` traces, real delivery, expiry and reuse proof if live evidence is required | System Owner / platform owner | `D-033` accepted the configured OTP approach; live mailbox evidence was not fabricated. |
| B-007 exact A-02 policy details | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Resolve `Q-009` with authoritative threshold, fee, reversal and ledger policy | Management / Finance | Local implementation exists but cannot be business accepted. |
| B-008 production migration controls | EXTERNAL EVIDENCE REQUIRED | UNKNOWN | BLOCKED | Supply production apply/rollback records, backup evidence, change window, named approver and DBA sign-off | DBA / change manager | Isolated rehearsal is not production acceptance. |
| B-009 Finance integration proof | EXTERNAL EVIDENCE REQUIRED | UNKNOWN | BLOCKED | Supply approved COA, financial-year, category, tax and inter-branch configuration plus observed app consumption | Finance / application owner | `D-036` records approval but not integration evidence. |
| B-010 A-06 business terms | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Confirm `IMPORTED` product terminology, approved fee/tax mappings and production controls | Finance / Product / System Owner | Local import pipeline exists; business terms remain open. |
| B-011 human visual review | HUMAN REVIEW REQUIRED | UNKNOWN | NOT RUN | Name reviewer, date, findings and decision for historical and fresh image packs | System Owner / named reviewer | No human or vision-capable review was supplied. |
| B-012 system-wide branch scope | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Approve behavior for resources without `BranchId`, then extend endpoint enforcement system-wide | System Owner / engineering owner | A-02/A-06 paths are covered; other endpoints remain governed open scope. |
| B-013 session lock and step-up | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Approve lock duration, reauthentication trigger and required UI behavior | System Owner / Product | State and UI are not implemented. |
| B-014 loan application approval rules | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Approve exact states, transition guards, requester identity and self-approval rule | System Owner / Credit | No authoritative state machine exists. |
| B-015 charge/product foreign keys | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Decide which product ID a charge must reference and which foreign keys are mandatory | System Owner / engineering owner | Current behavior binds to the first product and permits empty foreign keys. |
| B-016 audit and OTP resend rules | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Approve mandatory audit events and whether OTP resend invalidates prior codes | System Owner / Security | Audit completeness and one-time semantics are incomplete. |
| B-017 production security evidence | EXTERNAL EVIDENCE REQUIRED | UNKNOWN | BLOCKED | Supply production CSRF/proxy/cookie, secret-store, TLS and monitoring evidence | Security / Platform owner | Local tests and source review do not traverse the deployed boundary. |
| B-018 missing source routes and workflows | EXTERNAL EVIDENCE REQUIRED | UNKNOWN | BLOCKED | Supply source evidence and product decisions for the remaining 96 of 127 inventory routes | System Owner / Product | Major workflows remain absent or read-only and are outside this A–H closure. |

## Open governed questions

| Question | Category | Evidence class | Outcome | Question or evidence needed | Owner | Why it remains open |
|---|---|---|---|---|---|---|
| Q-001 | EXTERNAL EVIDENCE REQUIRED | UNKNOWN | BLOCKED | Which MSP returns are mandatory for MFSL, and is the published code list available? | Regulatory owner | Needed for Phase 11 MSP reports. |
| Q-002 | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Which SMS provider and sender ID should production use? | System Owner / Operations | Deferred with A-05. |
| Q-003 | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Are source policy defaults for interest, fees and penalties final for MFSL? | System Owner / Finance | Source defaults must not be adopted by inference. |
| Q-006 | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | What production SMTP host and credentials apply before the applicable live release? | Operations / Security | Deferred by `D-037`. |
| Q-007 | HUMAN REVIEW REQUIRED | UNKNOWN | NOT RUN | Who performs the historical and fresh image visual review? | System Owner | No reviewer was named. |
| Q-008 | EXTERNAL EVIDENCE REQUIRED | UNKNOWN | BLOCKED | Who supplies production migration/backup records and DBA sign-off? | DBA / change manager | No named production evidence package was supplied. |
| Q-009 | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Supply authoritative A-02/A-04 threshold, fee, reversal and ledger policy details | Management / Finance | Central policy gap remains. |
| Q-010 | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Approve the system-wide rule for resources without `BranchId` | System Owner | A-02/A-06 access behavior is resolved; the system-wide rule is not. |
| Q-011 | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Define lock duration, reauthentication trigger and required UI behavior | System Owner / Product | No governed policy exists. |
| Q-012 | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Define exact loan-application states, transition guards and self-approval rule | System Owner / Credit | No governed state machine exists. |
| Q-013 | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Define the required charge product ID and mandatory loan-application foreign keys | System Owner / engineering owner | Data integrity rule is absent. |
| Q-014 | OWNER DECISION REQUIRED | UNKNOWN | BLOCKED | Define mandatory audit events and whether OTP resend invalidates prior codes | System Owner / Security | Audit and one-time-code semantics are incomplete. |
| Q-015 | EXTERNAL EVIDENCE REQUIRED | UNKNOWN | BLOCKED | Who provides production CSRF/proxy/cookie, secret-store and TLS evidence? | Security / Platform owner | No production evidence package was supplied. |

## Closure statement

Every item that can be completed from repository evidence, synthetic local
execution or disciplined documentation is classified with an evidence class, a
governed outcome, a precise unresolved question where applicable, an owner and a
reason. Nothing in this matrix supplies missing business policy, production
evidence, human approval or deployment authorization. The acceptance
dispositions remain **FAIL for final acceptance** and production **NO-GO**.
