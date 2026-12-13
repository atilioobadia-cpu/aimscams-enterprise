# Phase 5 verification: Disbursement and charges (2026-12-13)

**Status:** Code verified ? single disbursement fully implemented and tested; multiple tranches and other charges blocked pending approved posting mappings
**Database:** aimscams_enterprise_dev on PostgreSQL 55441

## Components verified

### 1. Single disbursement posting
- **Status:** Implemented and tested
- **Behavior:** Posts balanced journal (Debit Principal, Credit Cash, Credit ManagementFee); updates loan status to ACTIVE; creates schedule rows; records audit event
- **Maker-checker:** Submit -> Approve -> Post with maker != checker enforcement
- **Atomicity:** Transaction boundary ensures no partial commit on failure (verified by 30+ tests)
- **Tests:** TransactionEndpointTests (synthetic weekly loan end-to-end, disbursement with management fee, invalid charge/fee/ledger rejection)

### 2. Management fee (optional)
- **Status:** Implemented and tested
- **Behavior:** Null rate + null ledger = no fee charged (was previously blocking disbursement)
- **Ledger selection:** Management fee posted to income ledger saved on loan account
- **Tests:** Management_fee_configuration_is_validated_scoped_and_historically_audited

### 3. Other product charges
- **Status:** Blocked (fail-closed)
- **Behavior:** Explicitly rejected: "This product has additional configured charges that need approved posting mappings before loan transactions can proceed."
- **Reason:** No approved posting mappings for non-management-fee charges
- **Requirement:** Owner-approved ledger mappings needed before implementation

### 4. Multiple tranches
- **Status:** Blocked (fail-closed)
- **Behavior:** Explicitly rejected: "An additional tranche requires an approved schedule revision before posting."
- **Reason:** Schedule revision mechanism exists (CreateScheduleRevisionAsync snapshots schedule) but does not regenerate schedule for additional principal
- **Requirement:** Approved schedule revision rules needed before implementation

### 5. Value date handling
- **Status:** Implemented
- **Behavior:** Disbursement value date parsed and validated; schedule due dates computed from value date
- **Tests:** Synthetic weekly loan end-to-end (value date 2026-12-01)

### 6. Rollback/failure injection
- **Status:** Implemented and tested
- **Behavior:** Atomic transaction ? on approval failure, no journal entries, no ledger balances, no schedule rows, no principal update, transaction remains PendingApproval
- **Tests:** TransactionEndpointTests verifies no journal/lines/balances/schedule on invalid charge, inactive ledger, changed fee, stale application, invalid schedule, changed principal

### 7. Schedule creation/regeneration
- **Status:** Implemented (single disbursement)
- **Behavior:** Schedule rows created on disbursement approval; 4 installments for 4-week weekly loan
- **Tests:** Assert.Equal(4, await db.LoanScheduleInstallments.CountAsync(...))

## Phase 5 verification status

| Requirement | Status |
|---|---|
| Single disbursement posting | Verified (TransactionEndpointTests) |
| Balanced journal | Verified (debit = credit) |
| Disbursement subledger update | Verified (DisbursedPrincipalMinorUnits) |
| Loan balance update | Verified (Balance = principal) |
| Schedule creation | Verified (4 installments) |
| Status transition | Verified (NEW -> ACTIVE) |
| Audit event | Verified (loan-transaction-approved) |
| Maker-checker | Verified (submit -> approve -> post) |
| Management fee (optional) | Verified (null-safe, optional) |
| Other charges | Blocked (no approved posting mappings) |
| Multiple tranches | Blocked (no approved schedule revision rules) |
| Rollback on failure | Verified (no partial commit) |
| Failure injection | Verified (invalid charge, inactive ledger, changed fee, stale app, invalid schedule, changed principal) |
| Concurrency | Not tested (optimistic concurrency maps xmin but no concurrent approval test) |

## Remaining gaps

1. Other product charges posting ? requires owner-approved ledger mappings
2. Multiple tranche support ? requires approved schedule revision rules
3. Concurrency testing ? no concurrent approval/rejection test
4. Frontend disbursement UI ? tranche list exists (Pending metadata only); needs actual disbursement posting
