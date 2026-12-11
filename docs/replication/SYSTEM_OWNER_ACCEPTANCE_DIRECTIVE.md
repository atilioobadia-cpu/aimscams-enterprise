# System owner acceptance directive — A-01 through A-06

Date: 2026-11-27  
Authority: System Owner  
Repository: `C:\Users\atili\aimscams-enterprise`  
Commit under consideration: `ca44344034335da2b0aca7aa2eddf2033884fe79` (`ca44344`)

This record captures the System Owner directive for release acceptance gates A-01 through A-06. Owner approval of a requirement or configuration does not by itself mean the implementation exists, has been tested, is accepted, or is production ready.

## Fundamental direction

AIMSCams Enterprise is to become a fully operational Credit Association Management System, not a read-only prototype or demonstration-only application. Core business functionality, transaction processing, approvals, accounting integration, ledger posting, imports, reporting, permissions, business rules, operational validation and continuous improvement are required.

Approved configurations and authoritative project source documents are the source of truth. Missing or contradictory rules must be recorded as explicit open questions, not replaced with invented values.

Demo records are permitted to validate real application logic. Synthetic business configurations, hardcoded balances, fake posting outcomes and simulated workflow results are not acceptable substitutes for approved setup.

## A-01 — Password reset and OTP

Owner decision: **ACCEPTED AS VERIFIED CONFIGURATION.**

The configured OTP mechanism is the intended approved mechanism. Do not redesign it or introduce a different mechanism. Retain expiry, single-use enforcement, verification controls and abuse protection. Do not fabricate mailbox or live delivery evidence.

Business approval of the configuration is recorded. This does not claim live delivery, production configuration or additional browser evidence not actually performed.

## A-02 — Transaction posting, approval and ledger

Owner decision: **MANDATORY CORE FUNCTIONALITY — MUST BE IMPLEMENTED.**

A read-only transaction module is not acceptable. Required operational capabilities include create and validate, submit, approve and reject, maker-checker, thresholds and role authorization, posting, balanced debit and credit journals, ledger and balance updates, fees and charges, reversals and corrections, status and history, idempotency, audit trail and reconciliation.

Use approved business rules and authoritative accounting configurations. Do not create UI-only status changes or invented financial rules. Missing specific rules remain explicit open questions.

Current position: owner requirement approved; implementation remains open and is now a mandatory work item, not a deferred limitation.

## A-03 — Migration and recovery

Owner decision: **ADOPT THE PREVIOUSLY RECOMMENDED CONTROLS.**

Retain requirements for production migration provenance and schema verification, verified backup records, restore rehearsal evidence, documented rollback, approved change window, named operational approver and DBA sign-off.

An isolated development migration rehearsal is not production acceptance. Current position: controls adopted; production migration remains blocked until those controls are satisfied.

## A-04 — Accounting, COA and finance configuration

Owner decision: **APPROVED CONFIGURATION — USE AS AUTHORITATIVE.**

The live COA, tax mappings and inter-branch ledger configurations were already configured and approved by Finance. Use them as authoritative accounting setup for implementation, including posting, journals, balances, loan and savings accounting, fees, tax, branch and inter-branch accounting, general ledger, trial balance and financial statements.

The owner confirmation is recorded as Finance approval. This does not eliminate implementation testing against those configurations. Where the implementation cannot consume an approved mapping, investigate and fix the integration rather than bypassing it.

## A-05 — Notifications

Owner decision: **DEFERRED UNTIL THE SYSTEM IS APPROACHING LIVE OPERATION.**

Production notifications are not currently required and must not block core implementation and testing. Preserve sound notification architecture; keep configuration separate from core transaction functionality; do not send real notifications without authorization and credentials; document remaining SMTP, TLS, SMS provider and delivery-readiness requirements.

Current position: deliberately deferred for the current phase; no fabricated delivery evidence.

## A-06 — Transaction import

Owner decision: **MUST BE EDITABLE AND OPERATIONAL.**

Transaction Import must not remain read-only. Implement upload and format validation, preview, field mapping, data validation, duplicate detection, authorization, execution and persistence, error reporting, audit trail, idempotency, duplicate-posting protection and reconciliation between imported records, transactions and ledger entries.

Imported financial transactions must follow the same approved rules, authorization controls and accounting posting requirements as other transactions. No superficial upload screen is acceptable.

Current position: owner requirement approved; editable operational implementation remains open and is now a mandatory work item, not a deferred limitation.

## Release and Git authorization

The System Owner authorizes controlled publication of commit `ca44344` and the proposed fast-forward of `develop`, subject to the listed checks:

1. Verify exact commit.
2. Inspect complete diff and affected files.
3. Confirm repository identity.
4. Run applicable existing automated tests.
5. Obtain required independent review.
6. Verify no unrelated, unapproved or destructive changes.
7. Confirm fast-forward cannot overwrite or discard other work.
8. Preserve branches, commits, uncommitted work and history.

This authorization is limited to that commit and branch operation. It does not authorize unrelated commits, production deployment, destructive migrations or external system changes.

## Classification summary

| Gate | Owner decision | Implementation state | Accepted outcome |
|---|---|---|---|
| A-01 | Configuration accepted | Previously implemented and synthetically tested | Configuration approved; live delivery not claimed |
| A-02 | Mandatory functionality required | Open — implementation required | Not accepted until implemented and evidenced |
| A-03 | Controls adopted | Controls recorded; production controls open | Not production accepted |
| A-04 | Finance-approved configuration authoritative | Integration testing required | Approval recorded; implementation not yet proven |
| A-05 | Deferred | Email architecture preserved | Deferred by owner, not fabricated |
| A-06 | Mandatory editable import required | Open — implementation required | Not accepted until implemented and evidenced |
