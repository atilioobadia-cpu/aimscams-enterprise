# Phase 1 implementation evidence - 2026-12-12

## Scope

This update records implementation work on the institution and accounting foundation. It does not replace the approved Finance configuration or certify a live posting.

Source checkout: `/mnt/c/Users/atili/aimscams-enterprise`  
Branch: `codex/aimscams-ui-redesign`  
Base revision before this update: `630bbe1`  
Database writes: none  
Schema changes: none

## Implemented

- Inter-branch ledger and cash/bank account updates now require `settings.accounting.edit`; view permission alone is rejected.
- Tax-rate creation now requires `settings.accounting.edit`; view permission alone is rejected.
- The selected inter-branch ledger must be active, institution-owned, and contained in an active COA group belonging to that institution.
- Event validation restricts loan principal and write-off principal components to existing portfolio ledgers 1201-1205. Ledger 1206 (Suspense on Loan) is rejected for principal.
- Disbursement management fee validation requires the existing 4101 management-fee ledger. Other fee ledgers such as 4102 are rejected for that component.
- Existing balanced-journal, active-ledger, account-class, event-component, branch-scope, authorization, idempotency, and maker-checker behavior remains in the posting path.

## Verification

- Red/green regression evidence: view-only tax-rate creation returned 201 before the fix; view-only cash/bank update reached the service before the fix. Both now return 403.
- Focused COA, accounting-settings, and permission tests: 18 passed, 0 failed.
- Full backend suite, serialized with WSL processor count capped at 2 and a 90-second hang timeout: 376 passed, 0 failed, in 6m 9.55s.
- Release API build from the tracked WSL checkout succeeded with 0 errors and 4 warnings (one duplicate using, two nullable dereferences, one unreachable-code warning).
- `git -c core.whitespace=cr-at-eol diff --check` passed.
- API `/health/live`, API `/health/ready`, and Vite on port 5174 all returned HTTP 200; no service was restarted.
- The authenticated UI at `http://127.0.0.1:5174/settings/accounting-settings` showed a blank inter-branch ledger. The Tax rates tab showed no tax rates configured. No values were selected or saved.

## Gate status

Phase 1 source implementation is **verified**, but operational closure is **not complete**. The UI shows no persisted inter-branch ledger and no tax-rate records. The approved rules remain authoritative; the exact approved setting values were not found in the local machine-readable evidence or development configuration. This is a reconciliation gap, not a request to repeat approval.

The posting-options read returns the saved inter-branch ledger ID, but the repository has no inter-branch transfer event path consuming it. The transaction request and journal-line models also lack destination-branch context. Therefore, do not treat the setting alone as a working inter-branch posting workflow.

No ledger or tax configuration was guessed or created, and no financial transaction was posted. The running API still uses the runtime-copy DLL; it was not synced or restarted.

## Remaining Phase 1 evidence

1. Reconcile the institution-approved inter-branch ledger and applicable tax configuration into the intended dev environment from their authoritative source; do not substitute values.
2. Implement the inter-branch transfer contract only after retrieving its approved branch-pair, debit/credit, and reconciliation behavior; current models have no destination-branch dimension.
3. Use the documented source-to-runtime sync/restart process once identified, then verify the corrected permissions and COA contracts against the live API. Current runtime remains unchanged.



## Follow-up implementation and verification - 2026-12-12

The tracked source now also closes two unsafe accounting edges discovered during Phase 1 review:

- Generic transaction creation rejects any non-zero fee or tax until a supported component is supplied and posted to a matching journal line. The previous behavior could persist a fee/tax amount without a corresponding GL component.
- Tax-rate creation requires a name, unique rate code, at least one complete component, a component rate from 0 to 100, unique component codes, and an active institution-owned COA ledger code that resolves uniquely. Creation writes an audit event. The Accounting Settings UI now lets an editor add/remove components and choose an active unique ledger through a searchable selector.
- Test fixtures now provide explicit interest-rate periods and tax components. This preserves fail-closed product validation and tests the supported tax mapping contract.

Verification for this follow-up:

- Exact affected backend regressions: 12 passed, 0 failed (tax service and endpoint, transaction fee/tax rejection, COA/accounting, and loan-product test cases).
- COA contract suite after adding repayment/recovery account-class and direction coverage: 19 passed, 0 failed.
- Frontend TypeScript check from WSL: passed.
- WSL git diff whitespace check: passed.
- Current API /health/live and /health/ready: HTTP 200. Vite 5174: HTTP 200.
- The authenticated browser page redirected to /access and remained on the session-loading screen after refresh; visual inspection of the updated tax-component dialog could not be completed in this session.
- No live tax/inter-branch configuration or financial transaction was written. No service was restarted.

A Release full-suite run before the fixture corrections reported 374 passed and 7 failed of 381. The failures were the now-corrected stale fixtures; all affected cases passed in the focused rerun. A separate long-running Debug test process was present in WSL, so a complete post-correction full-suite result is not claimed here.

### Operational boundary

The read-only development database snapshot still has no persisted inter-branch ledger and no tax-rate/component records. The source records that Finance approvals exist; the specific approved ledger selections are not present in this database snapshot or in the machine-readable evidence inspected. This is a technical retrieval/reconciliation gap, not a request for renewed approval. Do not seed a guessed mapping or create duplicate COA accounts.

The API remains the previously running runtime-copy DLL under /home/atilio/aimscams-enterprise; the tracked source is /mnt/c/Users/atili/aimscams-enterprise. Code-level Phase 1 work is present in the tracked checkout, but live API behavior has not been refreshed against it. The journal-line schema has no destination-branch dimension and the repository has no inter-branch transfer posting path, so that workflow remains unimplemented and should not be represented as verified.

