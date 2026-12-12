# Phase 0 inspection and closeout — 2026-12-12

**Purpose:** Superseding inspection note for `PHASE0_CLOSURE_EVIDENCE.md`, `PHASE0_PARITY_RECORD.md`, and the Phase 0 checklist in `11_FINERACT_PARITY_MATRIX.md`. This records what the repository and current read-only checks support. It does not assert institutional approval or runtime behavior beyond the evidence below.

## Checkout and verification boundary

- Tracked checkout: `C:\Users\atili\aimscams-enterprise`.
- Branch: `codex/aimscams-ui-redesign`; HEAD: `3158087` (`fix: COA contract integration + management fee null handling (Phase 1)`, 2026-12-12 07:19 +03:00).
- Git worktree was clean at inspection. No code, database, or service state was changed.
- A fresh Windows-side connection check on 2026-12-12 could not connect to `127.0.0.1:5042` (API) or `127.0.0.1:5174` (Vite). Current backend health and database identity/configuration are therefore **unknown** from this inspection. A direct read-only health check through `wsl.exe -d Ubuntu-24.04` was blocked by Windows with `Wsl/E_ACCESSDENIED` before the Linux command ran.
- An already-open authenticated browser tab rendered `/accounting/chart-of-accounts`. Its accessibility tree showed the 01-Jan-2026 to 31-Dec-2026 period, the top-level COA groups, and expanded existing Assets groups. Because fresh HTTP checks could not connect, this is a UI-page observation from the open tab; it does not prove that the API or database was reachable at inspection time, nor does it verify balances or posting behavior.
- The 2026-12-11 runtime snapshot in the older closure/matrix documents conflicts internally: one passage says zero branches/settings and unset rate periods, while later passages say those values were configured. Those old counts and product values are historical claims and are **not accepted as a current verified baseline** until rechecked against the intended WSL runtime.

## Approved decisions and interpretation

Existing institutional approvals remain approved and are not requested again. `owner-decisions.md` records Mainland Tanzania as the design jurisdiction, preserves the existing COA, and makes persisted product terms authoritative. Missing runtime evidence is a technical verification gap, not an approval gap. No account, product value, or business record was created for this closeout.

The repayment wording in `owner-decisions.md` needs one consistent reading: OD-005 and the persisted product's supported strategy govern. The later Fineract-derived priority is comparative reference behavior only; it must not override a saved product strategy or become a hard-coded AIMSCAMS default. Unsupported components remain fail-closed. See the clarification appended to `owner-decisions.md`.

## Per-event evidence register

“Static” means source/document references were inspected or already recorded; it does not mean tests ran or runtime behavior passed. The event-level record contains 16 domains. None can receive a runtime-verified or sign-off status in this pass because the API/DB were unavailable and no tests or financial postings were run.

| # | Event/domain | Current evidence class | Accountable role recorded for implementation | What still prevents sign-off |
|---:|---|---|---|---|
| 1 | COA groups/ledgers and financial year | Static source + open-tab UI observation | AIMSCAMS engineering; Finance for ledger treatment | Fresh database identity/counts, ledger identities, fiscal-year persistence and authorization not verified |
| 2 | Submit/approve/reject/reverse transaction | Static source/test inventory | AIMSCAMS engineering; Finance for event treatment | Tests not run; no real posted/reversed transaction; runtime balance/rollback not verified |
| 3 | Manual GL journal | Static route inventory indicates missing create command/UI | AIMSCAMS engineering; Finance for journal contract | Confirm enabled requirement, then implement/verify or explicitly mark not applicable |
| 4 | Loan product terms and charges | Static source + saved-term requirements | AIMSCAMS engineering; Lending/Finance for product configuration | Current persisted terms and charge mappings unavailable; tests/runtime not verified |
| 5 | Loan application/assessment/approval | Static source/test inventory | AIMSCAMS engineering; Lending for assessment workflow | No current application records or authenticated workflow verification; tests not run |
| 6 | Loan account creation/disbursement | Static source/test inventory | AIMSCAMS engineering; Finance for posting treatment | Atomic account/journal/schedule effects not runtime verified; no live transaction evidence |
| 7 | Schedule and interest calculation | Static source/test inventory; OD-008 dates/rounding recorded | AIMSCAMS engineering; Lending/Finance for persisted terms | No current product-term read or calculation/UI runtime verification; tests not run |
| 8 | Repayment allocation/posting | Static source/test inventory; OD-005 strategy governs | AIMSCAMS engineering; Finance for ledger treatment | Strategy parsing and balanced posting not exercised against live persisted schedule/journal |
| 9 | Charges and penalties | Static source/test inventory | AIMSCAMS engineering; Lending/Finance for configured charges | Lifecycle-to-schedule-to-journal path and current mappings not verified |
| 10 | Arrears/default | Static source/test inventory | AIMSCAMS engineering; Lending for servicing rules | DPD/holiday/partial-payment behavior and current persisted thresholds not verified |
| 11 | GN 675 classification | Static source/test inventory; Mainland design decision recorded | AIMSCAMS engineering; institution compliance role for evidence | Current configuration and classification/report outputs not verified against live records |
| 12 | Provision/non-accrual/write-off/recovery | Static source/test inventory; owner approval recorded | AIMSCAMS engineering; Finance for existing ledger treatment | Current mapping and end-to-end journal outcomes unavailable; recovery-notice-to-journal proof absent |
| 13 | Restructure/reschedule/history | Static source/test inventory | AIMSCAMS engineering; Lending/Finance for amendments | Reprocessing, approval, chronology and GL effects not runtime verified |
| 14 | Standing instructions/batch operations | Static fail-closed design/test inventory | AIMSCAMS engineering; Lending for operating configuration | Scheduler and real repayment linkage intentionally not verified/exercised |
| 15 | Import/teller/bank/inter-branch | Static source/test inventory | AIMSCAMS engineering; Finance for mappings | Current tax/inter-branch configuration and actual reconciliation outcomes unavailable |
| 16 | Reports/dashboard/reconciliation | Static source/test inventory | AIMSCAMS engineering; Finance for reconciliation acceptance | No current posted history; report-to-journal/subledger reconciliation and zero-data behavior not runtime verified |

The accountable entries above are **role-level assignments**, not named individuals. No verified person names or explicit individual acceptance records were found in the inspected Phase 0 evidence. Individual owners must not be invented. Technical acceptance proofs are stated per event above; row-specific proof links should be added when the later implementation/test evidence is produced.

## Closeout decision

- **Documentation inspection:** completed for the current Phase 0 closure, 16-event parity record, parity matrix, and owner decisions.
- **Documentation baseline:** finalized by this inspection register; supersedes conflicting 2026-12-11 runtime claims until a fresh runtime capture replaces them.
- **Overall Phase 0:** **NOT SIGNED OFF**. This is not because approvals are pending. It remains open because current API/database evidence is unavailable, tests/postings were not run, and individual named owners are not present in the evidence.
- **Next technical action:** restore access to the already intended WSL services, then perform read-only runtime identity/configuration inspection and authenticated workflows; run focused tests in an isolated build output. No synthetic setup, business data, migration, posting, restart, or credential change was performed or is authorized by this documentation closeout.

## Source documents

- `PHASE0_CLOSURE_EVIDENCE.md` — prior runtime snapshots; contains contradictory historical claims and is superseded for current status by this file.
- `PHASE0_PARITY_RECORD.md` — 16 event descriptions and eight evidence elements per event; retain its detailed source notes, using this register for current status/owner/evidence boundaries.
- `11_FINERACT_PARITY_MATRIX.md` — pinned upstream comparison and workflow inventory; historical runtime section is not current.
- `owner-decisions.md` — direct owner decisions and approval clarification.
