# Golden test catalogue

Status: research in progress. This file records golden test requirements and current AIMSCams test coverage. It is not a complete test suite. It is not legal or accounting advice.

Last updated: 2026-12-04

## Scope

This file covers:

- Interest calculation tests.
- Repayment schedule tests.
- Repayment allocation tests.
- Fee and penalty tests.
- Arrears and delinquency tests.
- Provisioning tests.
- Reversal and accounting tests.
- Reporting tests.
- Security and access tests.

## Evidence rule used here

- `VERIFIED` means the source text and citation were directly reviewed.
- `PARTIALLY VERIFIED` means an official source exists, but the full instrument or applicability has not yet been reviewed.
- `UNKNOWN` means the current source or rule has not been established.
- `CONFLICTING` means official sources disagree or the effective source cannot be determined.

No test is marked as passed unless it was actually executed. No expected result is presented as correct unless the underlying formula and policy are verified.

## Current AIMSCams test-source inventory (static; not executed)

Read-only filename/search inspection found loan and transaction test source in `backend.tests`, including `LoanDisbursementEndpointTests.cs`, `LoanDisbursementReportTests.cs`, `TransactionEndpointTests.cs`, `LoanChargeSnapshotTests.cs`, `DashboardReportsTests.cs`, and `CatalogAndSavingsEndpointTests.cs`. `TransactionEndpointTests.cs` includes source cases for loan posting, schedule creation, repayment quote and repayment mutation. Browser test source exists under `tests/`, but the full browser journey was not mapped in this pass.

No test was run. There is no claim that the test suite passes or that live UI/API behavior is verified. See [current implementation audit](10_CURRENT_IMPLEMENTATION_AUDIT.md) for the static gap summary.

The following must be established from the test project before implementation:

- Unit tests for schedule calculations.
- Unit tests for repayment allocation.
- Integration tests for transaction posting.
- Integration tests for ledger balances.
- Integration tests for idempotency.
- Integration tests for maker-checker.
- Integration tests for branch scope.
- Integration tests for audit events.
- Browser tests for UI workflows.
- Accessibility tests.

## Golden test requirements

### Interest boundaries

| Test ID | Scenario | Expected verification |
|---|---|---|
| `GT-INT-001` | One-day loan | Verify daily interest calculation and rounding. |
| `GT-INT-002` | One-month loan | Verify monthly interest calculation and rounding. |
| `GT-INT-003` | Twelve-month loan | Verify full-term interest and final installment. |
| `GT-INT-004` | Leap-year loan | Verify day-count convention for February 29. |
| `GT-INT-005` | February month-end | Verify month-end date handling. |
| `GT-INT-006` | Disbursement on month-end | Verify first period calculation. |
| `GT-INT-007` | Disbursement on a weekend | Verify date adjustment and interest period. |
| `GT-INT-008` | Backdated disbursement | Verify interest start date and accrual. |
| `GT-INT-009` | Early settlement | Verify interest waiver and unearned interest. |
| `GT-INT-010` | Partial disbursement | Verify schedule recalculation and interest. |

### Repayment boundaries

| Test ID | Scenario | Expected verification |
|---|---|---|
| `GT-REP-001` | Exact installment payment | Verify allocation and balance. |
| `GT-REP-002` | Underpayment | Verify allocation order and arrears. |
| `GT-REP-003` | Overpayment | Verify excess handling and refund. |
| `GT-REP-004` | Zero payment | Verify rejection and no financial effect. |
| `GT-REP-005` | Payment before due date | Verify advance payment handling. |
| `GT-REP-006` | Payment on due date | Verify normal allocation. |
| `GT-REP-007` | Payment one day late | Verify penalty and arrears. |
| `GT-REP-008` | Payment after several missed installments | Verify allocation across multiple installments. |
| `GT-REP-009` | Multiple repayments on one date | Verify ordering and idempotency. |
| `GT-REP-010` | Duplicate transaction request | Verify idempotency and no duplicate posting. |

### Rounding

| Test ID | Scenario | Expected verification |
|---|---|---|
| `GT-RND-001` | TSh 0.01 equivalent calculations | Verify minor-unit precision. |
| `GT-RND-002` | Half-unit rounding boundaries | Verify midpoint rounding rule. |
| `GT-RND-003` | Repeated fractional interest | Verify accumulation and final adjustment. |
| `GT-RND-004` | Final installment adjustment | Verify remaining principal handling. |
| `GT-RND-005` | Large principal values | Verify overflow and precision. |
| `GT-RND-006` | Very small principal values | Verify minimum payment handling. |

### Delinquency

| Test ID | Scenario | Expected verification |
|---|---|---|
| `GT-DEL-001` | One day before threshold | Verify classification boundary. |
| `GT-DEL-002` | Exactly at threshold | Verify classification boundary. |
| `GT-DEL-003` | One day after threshold | Verify classification boundary. |
| `GT-DEL-004` | Transition to non-accrual | Verify interest suspension and reversal. |
| `GT-DEL-005` | Cure after arrears | Verify restoration to accrual basis. |
| `GT-DEL-006` | Restructuring | Verify restriction and upgrading rule. |
| `GT-DEL-007` | Write-off | Verify off-balance-sheet treatment. |
| `GT-DEL-008` | Recovery after write-off | Verify recovery accounting. |

### Reversals and accounting

| Test ID | Scenario | Expected verification |
|---|---|---|
| `GT-REV-001` | Reverse a posted repayment | Verify ledger reversal and balance. |
| `GT-REV-002` | Reverse a disbursement where permitted | Verify ledger reversal and balance. |
| `GT-REV-003` | Reverse an interest accrual | Verify accrual reversal and income effect. |
| `GT-REV-004` | Reverse a penalty | Verify penalty reversal and income effect. |
| `GT-REV-005` | Reverse a fee | Verify fee reversal and income effect. |
| `GT-REV-006` | Reverse a provision | Verify provision reversal and expense effect. |
| `GT-REV-007` | Duplicate posting | Verify idempotency and no duplicate effect. |
| `GT-REV-008` | Partial failure | Verify no partial financial posting. |
| `GT-REV-009` | Concurrent posting | Verify concurrency control and consistency. |
| `GT-REV-010` | Branch mismatch | Verify branch scope rejection. |
| `GT-REV-011` | Unbalanced journal | Verify rejection and no posting. |

### Reporting

| Test ID | Scenario | Expected verification |
|---|---|---|
| `GT-REP-011` | Report totals versus source transactions | Verify reconciliation. |
| `GT-REP-012` | Cancelled transaction exclusion | Verify report population. |
| `GT-REP-013` | Reversed transaction exclusion | Verify report population. |
| `GT-REP-014` | Unposted transaction exclusion | Verify report population. |
| `GT-REP-015` | Branch-scoped report | Verify access control. |
| `GT-REP-016` | Consolidated report | Verify branch aggregation. |

### Security and access

| Test ID | Scenario | Expected verification |
|---|---|---|
| `GT-SEC-001` | Unauthorized branch access | Verify rejection. |
| `GT-SEC-002` | Maker cannot approve own transaction | Verify rejection. |
| `GT-SEC-003` | Inactive branch transaction | Verify rejection. |
| `GT-SEC-004` | Inactive ledger posting | Verify rejection. |
| `GT-SEC-005` | Unbalanced journal posting | Verify rejection. |
| `GT-SEC-006` | Duplicate idempotency key | Verify rejection or idempotent return. |

## Golden test data

`data/golden-test-data.json` contains one synthetic code-behavior fixture, and `data/golden-test-cases.csv` contains three rows: two unresolved placeholder cases and the synthetic fixture. The synthetic values were independently calculated for arithmetic consistency but were not executed against AIMSCams and do not approve any product or accounting policy. Full institution-approved golden data remains blocked on jurisdiction, product, accounting, and reporting decisions.

Each test case must include:

- Input data.
- Expected result.
- Intermediate calculations.
- Expected schedule.
- Expected loan balance.
- Expected arrears.
- Expected journal entries.
- Expected GL balances.
- Expected audit record.
- Expected report impact.

## Unresolved golden test items

1. No authoritative formula is available for interest calculations.
2. No authoritative rounding rule is available.
3. No authoritative day-count convention is available.
4. No authoritative penalty rule is available.
5. No authoritative arrears and delinquency thresholds are available.
6. No authoritative provisioning percentages are available.
7. No authoritative allocation order is available.
8. No official report templates are fully extracted.
9. Test source files were inspected statically, but coverage was not exhaustively mapped and no tests were run.
10. One synthetic golden fixture was created, but no golden fixture has been executed against AIMSCams or approved as institutional policy.
