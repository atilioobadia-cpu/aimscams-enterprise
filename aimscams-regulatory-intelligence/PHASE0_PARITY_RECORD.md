# Phase 0 per-event parity record (8-element)

**Date:** 2026-12-11
**Status:** Phase 0 evidence ? partially populated. Per-event depth varies.
**Reference:** sync-plan.md "Required parity record for each feature" (8 elements)

## Element definitions

1. **Pinned Fineract source/API and behavior** ? upstream reference command, entity, state transition, formula or posting event.
2. **AIMSCAMS endpoint/service/entity/migration/UI** ? local implementation path.
3. **Approved institution or product rule** ? owner/Finance decision or saved product term that governs behavior.
4. **Amount units, dates, rounding and allocation order** ? money in minor units, value date, rounding rule, component order.
5. **Journal debit/credit components and existing ledger selection** ? GL posting contract and COA ledger codes.
6. **Authorization, idempotency, concurrency, rollback and audit behavior** ? access control, duplicate prevention, transaction boundary, audit trail.
7. **Focused automated test and UI/runtime evidence** ? test file and method, or runtime observation.
8. **Remaining gap/status** ? what is missing or unverified.

---

## 1. COA group/ledger setup and fiscal year

1. Fineract: `glaccounts` CRUD; `offices`; accounting periods. Chart of accounts and fiscal periods are prerequisites for all posting.
2. AIMSCAMS: `backend/Accounting/CoaService.cs`, `FinancialYearService.cs`; `CoaGroup`, `CoaLedger`, `FinancialYear`; `/api/accounting/groups`, `/api/accounting/ledgers`, `/api/accounting/financial-years`. UI: `ChartOfAccountsPage.tsx`, `FinancialYear` management.
3. OD-002: preserve existing COA; use approved active ledgers selected at transaction time. No duplicate or synthetic accounts.
4. Amounts in minor units. Fiscal-year dates are explicit (start/end). No rounding (setup only).
5. No journal entry created by setup. Ledgers are selected at transaction time from the existing chart.
6. Permission: `settings.accounting.view` / `settings.accounting.edit`. Audit event on creation. No idempotency key needed (setup is infrequent). Concurrency via EF Core optimistic concurrency on CoaLedger (`Version` / `xmin`).
7. Tests: `AccrualWorkflowTests.Settings_round_trip_validates_against_chart_of_accounts`. Runtime: 39 groups, 94 active ledgers, 2 financial years (1 active/open).
8. Gap: singular/plural group type variation ("Asset" vs "Assets"). Duplicate ledger code 3401. No manual journal creation endpoint. Per-event contract not fully verified.

## 2. General financial transaction (submit/approve/reject/reverse)

1. Fineract: client transaction commands; `journalentries` create/reverse. Maker-checker is core to Fineract's transaction workflow.
2. AIMSCAMS: `TransactionPostingService.cs`, `TransactionModels.cs`; `/api/transactions`, `/{id}/submit`, `/{id}/approve`, `/{id}/reject`, `/{id}/reverse`; `FinancialTransaction`, `JournalEntry`, `JournalLine`, `LedgerBalance`.
3. OD-001 (maker-checker): maker cannot approve own transaction. Approved rules govern transaction types and categories.
4. Amount in minor units. Value date explicit. Idempotency key and request fingerprint persisted. Generic loan/savings commands provide their own supported components.
5. Debit/credit components selected by user from existing COA ledgers. Journal must balance (debit = credit). Enforced in `TransactionPostingService`.
6. Authorization: `transactions.create`, `transactions.approve`, `transactions.reverse`. Maker-checker enforced. Idempotency via unique indexes `(InstitutionId, IdempotencyKey)` and `(InstitutionId, SourceReference)`. Optimistic concurrency via `Version`/`xmin`. Database transaction boundary (all or nothing). Audit event with actor, timestamp, entity, outcome.
7. Tests: `TransactionEndpointTests.Maker_submits_and_checker_posts_a_balanced_journal`, `Maker_cannot_approve_their_own_transaction`, `Duplicate_idempotency_key_and_source_reference_are_rejected`, `Reversal_is_requested_then_approved_by_a_separate_authorized_actor`. All in source; not run in this pass.
8. Gap: generic loan reversal is blocked pending linked servicing behavior. No live postings in DB. Runtime authorization/retry paths unverified.

## 3. Manual general-ledger journal

1. Fineract: `journalentries` create/reverse API. Manual journal entries are a core accounting function.
2. AIMSCAMS: No manual journal creation command found in `backend/Program.cs`. `/api/accounting/journal-lines` is GET-only.
3. N/A ? no approved rule exists because the feature is not implemented.
4. N/A.
5. N/A ? no journal components defined.
6. N/A.
7. No tests identified. No UI entry point found.
8. **Missing from inspected API surface.** Confirm whether this is required for enabled AIMSCAMS workflows during Phase 1. If needed, define input contract, authorization, balancing, fiscal-year and audit requirements before implementation.

## 4. Loan product terms and charges

1. Fineract: `loanproducts` CRUD and template; product selects transaction processing strategy and accounting fields. `LoanRepaymentScheduleTransactionProcessor` (mifos-standard, heavensfamily, creocore).
2. AIMSCAMS: `backend/Settings/LoanProduct.cs`, `LoanProductService.cs`; `/api/settings/loan-products`, `/management-fee`; `LoanProductCharge` (child entity).
3. OD-003: saved product terms are authoritative. OD-005: charges are copied from product to loan account at disbursement. Missing values block use (no default).
4. InterestRate (decimal), InterestRatePeriod (Day/Week/Month, Year requires approved day-count convention), InterestRateType (Fixed only), InterestRateCalculationMethod (Reducing Balance Equal Installment only), RepaymentStrategy (Charges, Interest, Principal order), TenureMin/Max, TenureUnit (day/week/month), GracePeriod, RecalculateInterestOnRepayment (bool), RecalculateInterestOnAccrual (bool, unsupported), InterestCompoundingOn (unsupported if set).
5. ManagementFeeLedgerId (Guid? ? income ledger for management fee). Charge ledgers selected at product level.
6. Authorization: `settings.product.view`, `settings.product.create`, `settings.product.edit`, `settings.product.delete`. Concurrency: optimistic concurrency on LoanProduct. Audit: management fee configuration history tracked.
7. Tests: `CatalogAndSavingsEndpointTests.Management_fee_configuration_is_validated_scoped_and_historically_audited`, `LoanProductChargeConcurrencyTests`, `LoanChargeSnapshotTests.Product_charge_changes_do_not_rewrite_existing_loan_terms`.
8. Gap: 5 active products have unset InterestRatePeriod and ManagementFeeLedgerId. Product terms need inventory. Charge accounting end-to-end unverified.

## 5. Loan application, assessment and approval

1. Fineract: `POST loans`, `GET/PUT loans/{id}`, commands `approve`, `reject`, `withdraw`, officer assign/unassign. State transitions: SUBMITTED ? APPROVED ? ACTIVE ? CLOSED.
2. AIMSCAMS: `LoanApplication.cs`, `LoanApplicationService` (implied), `LoanStatusTransitionValidator.cs`; `/api/access/loan-applications`, `/{id}/approve`, `/{id}/reject`, `/{id}/create-loan-account`; `LoanApplication`, `LoanAccount`.
3. OD: Maker-checker for approval. Branch access enforced. Product eligibility from saved product terms.
4. Amount in minor units. Decision date explicit. Approved amount ? requested amount.
5. No journal entry at application stage. Conversion creates loan account (no cash posting).
6. Authorization: `loans.edit` (create), `loans.approve` (approve/reject). Branch-scoped. Duplicate conversion guarded. Audit event on each transition. Idempotency via application status (can't approve twice).
7. Tests: `CatalogAndSavingsEndpointTests.Loan_account_cannot_be_created_without_an_approved_application`. No dedicated client/membership-policy lifecycle test identified.
8. Gap: No genuine members/applications in live DB. UI/API transition path not browser-verified. Self-approval and branch restriction tests need execution.

## 6. Loan account creation and disbursement

1. Fineract: `POST loans?calculateLoanSchedule`; `/loans/{id}?command=disburse`, `undoDisbursal`; multi-tranche details where configured.
2. AIMSCAMS: `LoanAccountService.cs`, `TransactionPostingService.cs`; `LoanAccount`, `LoanDisbursementDetail`, `FinancialTransaction`, `JournalEntry`, `LoanScheduleInstallment`; `/api/access/loan-accounts/{id}/disbursements`, `/api/transactions`.
3. OD-008: interest includes disbursement date and repayment date; principal reduction begins next date. OD-005: charges copied from product at disbursement.
4. Amount in minor units. Value date explicit. Fee terms from saved product. Schedule generated after posting.
5. Debit Loan Receivable (1201-1205), Credit Cash/Bank (1002-1005), Credit Management Fee Income (4101 if charged at disbursement). Journal must balance per tranche. Schedule regenerated.
6. Authorization: `loans.edit` (disburse), separate checker for approval. Maker-checker. Atomic transaction (all or nothing). Idempotency via source reference. Audit event with actor, timestamp, entity, outcome.
7. Tests: `LoanDisbursementEndpointTests` (authentication/scope assertions), `LoanScheduleCalculatorTests.Build_schedule_uses_the_saved_tenure_unit`, `Four_week_monthly_rate_schedule_matches_the_approved_synthetic_example`.
8. Gap: Single tranche tested; multi-tranche schedule regeneration needs review. No real account/journal in live DB. API source provenance only scoped to 3 compared files.

## 7. Schedule and interest calculation

1. Fineract: Loan schedule generator; interest recalculation/COB processor. `LoanInterestRecalculationDetails` entity; recalculation on prepayment with `interestRecalculatedOn` date.
2. AIMSCAMS: `LoanScheduleCalculator.cs` (`BuildSchedule`, `AllocateRepayment`, `ValidateTerms`, `NormalizeRatePeriod`, `ParseRepaymentStrategy`); `LoanInterestRecalculationService.cs`; `LoanScheduleInstallment` entity; migration `20261201134536_AddLoanScheduleAndTransactionLinkage`.
3. OD-008: disbursement/repayment date accrual, principal reduction next day, monthly aggregate rounded once half away from zero. OD-003: saved product terms authoritative. Cadence and rate per saved product. Four-week weekly loan is test scenario only.
4. Amount in minor units. Daily rate = InterestRate / (period days). Monthly aggregate: sum exact daily interest, round once to nearest minor unit, midpoint ties away from zero. Cadences: day, week, month. Tenure: 1-520 periods.
5. No journal entry at schedule generation. Interest accrual posts: Debit Interest Receivable (1505), Credit Interest Income (4001-4005). Recalculation reverses: Debit Interest Income, Credit Interest Receivable.
6. Authorization: schedule generation is part of disbursement flow (maker-checker). Concurrency: optimistic concurrency on LoanAccount (`Version`/`xmin`). Rollback: database transaction.
7. Tests: `LoanScheduleCalculatorTests.Build_schedule_uses_the_saved_tenure_unit`, `Four_week_monthly_rate_schedule_matches_the_approved_synthetic_example`, `LoanScheduleCalculatorTests` (multiple). Not run in this pass.
8. Gap: `LoanInterestRecalculationService` uses simplistic formula and default midpoint rounding (not half-away-from-zero). Does not implement same schedule semantics. High-risk defect path. Rate period and cadence must be reconciled to saved terms.

## 8. Repayment allocation and posting

1. Fineract: `LoanRepaymentScheduleTransactionProcessor` (mifos-standard, heavensfamily, creocore); repayment transaction and journal entry. Supports processing latest transaction and replaying complete schedule when backdated.
2. AIMSCAMS: `LoanScheduleCalculator.AllocateRepayment`, `TransactionPostingService.ApplyLoanPostingAsync`; `/api/transactions/loan-repayment-quote`, `/api/transactions` submit/approve/reject/reverse; `FinancialTransaction`, `JournalEntry`, `JournalLine`.
3. OD-003/005: saved product strategy (Charges, Interest, Principal). OD-008: repayment date included in accrual. Excess amounts rejected (no overpayment without explicit flow).
4. Amount in minor units. Value date explicit. Allocation only to installments due by value date. Components: principal, interest, charges, penalties. Suspended interest tracked.
5. Debit Cash/Bank (1002-1005), Credit Loan Receivable (1201-1205) principal, Credit Interest Income (4001-4005) interest, Credit Fee Income (4101-4104) charges, Credit Penalty Income (4104) penalties. Overpayment ? Credit Suspense. Journal must balance.
6. Authorization: `transactions.create`, `transactions.approve`, `transactions.reverse`. Maker-checker. Idempotency via unique indexes. Generic loan reversal blocked pending linked workflow. Optimistic concurrency. Audit event. All-or-nothing transaction.
7. Tests: `TransactionEndpointTests.Maker_submits_and_checker_posts_a_balanced_journal`, `Maker_cannot_approve_their_own_transaction`, `Duplicate_idempotency_key_and_source_reference_are_rejected`, `Reversal_is_requested_then_approved_by_a_separate_authorized_actor`. Synthetic fixture used.
8. Gap: Charges, penalties, excess, early settlement and generic reversal restricted. No live transactions. Suspended interest restoration on reversal recently implemented (migration applied). New tests: 355/355 passed.

## 9. Charges and penalties

1. Fineract: Loan charge lifecycle (ASSESSED ? PAID/WAIVED/REVERSED); penalty accrual; charge-payment allocation; duplicate prevention.
2. AIMSCAMS: `LoanAccountCharge` entity, `TransactionPostingService`, `PenaltyAccrualService`, loan charge model/endpoints; `/api/settings/loan-charges` (implied).
3. OD: Saved product charge terms. Assessment date explicit. No inferred fees.
4. Amount in minor units. Assessment date explicit. Charge due dates by payment mode.
5. Charge payment: Debit Cash, Credit Charge Receivable (or Fee Income if assessed). Waiver: Debit Charge Income, Credit Charge Receivable. Reversal: reverse original posting. All must balance.
6. Authorization: `transactions.create` / `transactions.approve`. Duplicate prevention: check existing charges before assessment. Audit event.
7. Tests: `LoanChargeSnapshotTests.Product_charge_changes_do_not_rewrite_existing_loan_terms`, `LoanProductChargeConcurrencyTests`. No comprehensive charge/guarantor/collateral browser flow identified.
8. Gap: End-to-end schedule, due/paid state and journal parity need proof. Penalty posting settings unverified.

## 10. Arrears and default

1. Fineract: DPD from unpaid schedules, grace/business-date policy, delinquency state, collection transitions. `LoanDelinquencyService` derives DPD.
2. AIMSCAMS: `LoanDelinquencyService.cs`, `ArrearsClassificationService.cs`; arrears/classification endpoints; `LoanAccount.OverdueDays`.
3. OD: Saved grace period, holiday exclusion, default thresholds. Mainland GN 675 classification separate from operational DPD.
4. Days past due calculated from unpaid schedule installments. Grace period days added. Holiday exclusion optional. Fees/penalties excluded from arrears sum (current behavior).
5. No journal entry at arrears classification (classification only). Provision posting separate.
6. Authorization: classification is system-driven (scheduler) or authorized manual. Audit event.
7. Tests: `LoanDelinquencyServiceTests.Aging_buckets_use_non_overlapping_operational_boundaries`. Not run in this pass.
8. Gap: Date boundaries, holidays, partial payments, fees/penalties, current status and saved thresholds unverified against approved examples. Runtime job unverified.

## 11. Regulatory classification (GN 675)

1. Fineract: Configurable operational loan classifications. (AIMSCAMS-specific; not Fineract parity.)
2. AIMSCAMS: `LoanRegulatoryClassificationService.cs`; `/api/settings/loan-regulatory-classification` (implied). Mainland GN 675 tier boundaries.
3. OD: Mainland Tanzania GN 675 regulatory classification. Distinct from generic Fineract operational delinquency states.
4. Classification based on DPD thresholds per GN 675. Tier 3 boundaries.
5. No journal entry at classification (classification only). Provision posting separate.
6. Authorization: classification is system-driven or authorized manual. Audit event.
7. Tests: `LoanRegulatoryClassificationServiceTests.Classification_uses_GN675_Tier3_boundaries`.
8. Gap: Approved rule evidence and persisted configuration into classification, non-accrual and report results. Keep Fineract state mapping separate.

## 12. Provisions, non-accrual, write-off and recovery

1. Fineract: Provision and write-off lifecycle, accounting, recovery and reversal/audit controls. `LoanProvisioningRule` entity.
2. AIMSCAMS: `LoanProvisioningRuleService.cs`, `ArrearsClassificationService.cs`, provisioning/accrual endpoints, `LoanRecoveryNotice`; `TransactionPostingService` (WRITE_OFF, RECOVERY operations).
3. OD: Approved regulatory rate plus saved measurement basis and as-of date. Existing institution rule/configuration governs. No new accounting defaults.
4. Amount in minor units. As-of date explicit. Provision target vs existing provision delta only. Recovery amount capped at written-off principal minus amounts already recovered. 14-day notice period for recovery.
5. Write-off: Debit Loan Loss Provision (5003), Credit Loan Receivable (1201-1205) principal, Credit Interest Receivable (1505). Recovery: Debit Cash (1002-1005), Credit Recovery Income (TBD), reduce provision. Both must balance.
6. Authorization: maker-checker where required. Notices required. Audit event. Recovery limits enforced.
7. Tests: `LoanProvisioningRuleServiceTests.Provision_rounding_is_minor_unit_away_from_zero_and_basis_must_be_explicitly_supported`. No dedicated recovery-notice-to-journal end-to-end test identified.
8. Gap: Measure basis, actual mappings and posting outcomes not confirmed from runtime. Automated accrual scheduling, restructuring, interest recovery and non-loan reconciliation identified as technical work.

## 13. Restructuring, rescheduling and schedule history

1. Fineract: Reschedule loans, preview, approve/reject; schedule/transaction reprocessing behavior. `LoanScheduleRevision` entity.
2. AIMSCAMS: `RestructuringService.cs`, `LoanScheduleRevision.cs`, schedule revision endpoint; `/api/loans/restructuring*`.
3. OD: Approved amendment and effective date. Saved terms at each version. Preserve original schedule and transaction chronology.
4. Amount in minor units. Effective date explicit. Prior schedule copied to revision before regeneration.
5. On restructuring: reverse original schedule accruals, post revised schedule accruals. Net effect must reconcile. Journal entries for any fee/interest adjustment.
6. Authorization: approval required. Audit event. Replay transactions without duplicate/orphaned journals.
7. Tests: `NewServiceTests.RestructuringService_creates_application`, `prevents_self_approval` (documented in historical test inventory, not re-run).
8. Gap: Recalculation, approvals, reprocessing and history preservation need proof. End-to-end reprocessing and history acceptance remain.

## 14. Standing instructions and batch operations

1. Fineract: Auto-create at disbursement; execution engine (scheduled job); auto-deductions.
2. AIMSCAMS: `StandingInstruction.cs`, `StandingInstructionExecutionService.cs`, `StandingInstructionSchedulerHostedService`; CRUD endpoints; scheduler disabled by default.
3. OD: Standing-instruction execution is fail-closed until real repayment posting/journaling exists. No auto-created standing instruction with empty source account. Disbursement blocked when `CreateStandingInstructionAtDisbursement` is true.
4. Amount, frequency, source account not yet approved. Idempotency key prevents duplicates.
5. Auto-deduction posts a repayment transaction (same as manual repayment: principal/interest/charges allocation + journal). Idempotency key prevents duplicate.
6. Authorization: CRUD requires `loans.edit`. Execution requires scheduler authorization. Audit event.
7. Tests: `StandingInstructionSafetyTests` (new, fail-closed verification). No execution tests (execution is blocked by design).
8. Gap: Repayment linkage, scheduler configuration, idempotency and actual execution not signed off. Source account, amount, frequency and idempotency key scheme not approved.

## 15. Imports, teller, cash/bank and inter-branch

1. Fineract: Teller/cash management, accounting rules and journal entries; office-scoped financial operations. Import/export APIs.
2. AIMSCAMS: `TransactionImportService.cs`, `BankReconciliationService.cs`, `TaxRateService.cs`, `BranchConsolidationService.cs`, `AccountingSettingsService.cs`; `/api/transactions/import`, `/api/accounting/bank-reconciliation/*`, `/api/accounting/branch-consolidation`.
3. OD: Imported statement dates and amounts explicit. Configured tax and inter-branch ledgers. Source row and branch explicit. No synthetic data.
4. Amount in minor units. Value date from import. Tax rate from configured TaxRate entity.
5. Import: duplicate/import idempotency. Bank reconciliation: authorized matching/unmatching/exceptions. Inter-branch: balanced branch journals. Cash/bank reconciliation with audit.
6. Authorization: `imports.view`, `imports.create`, `imports.execute`, `transactions.create`, `transactions.approve`. Audit event.
7. Tests: `TrackAReconciliationTests.BankReconciliation_ManualMatchAndUnmatch`, `BranchConsolidation_FilterByBranch`, `TransactionEndpointTests.Import_preview_executes_valid_rows_and_reports_invalid_rows`.
8. Gap: Runtime settings and tax/inter-branch mappings absent in live DB. Each event requires Phase 1/8 verification.

## 16. Reporting, dashboard and reconciliation

1. Fineract: `journalentries` filters, `runreports`, loan/savings portfolio and transaction endpoints.
2. AIMSCAMS: `backend/Reporting/*` (DashboardMembers, DashboardReports, TrialBalanceService, LoanLossRatioCalculator); `/api/dashboard/reports`, accounting reconciliation, trial balance and reporting routes.
3. OD: Same posted-event set, value dates, branch and as-of date as underlying ledgers/subledgers. Discrepancies shown, not hidden.
4. Amount in minor units. As-of date explicit. Branch/product filters.
5. Report totals reconcile to journals and balances. Filters and zero-data behavior tested.
6. Authorization: `reports.view`. Audit: report generation logged.
7. Tests: `DashboardReportsTests.Funds_in_vs_out_uses_posted_cash_journal_lines_and_nets_posted_reversals`, `Loan_par_and_transaction_charts_use_schedules_and_posted_loan_events`, `Loan_loss_ratio_table_uses_posted_events_and_checks_complete_history`. Not executed in this pass.
8. Gap: Some dashboard measures remain unavailable/approximate. No live postings for reconciliation. Zero-data behavior unverified.

---

## Owner assignment

| Domain | Owner | Next slice |
|---|---|---|
| Institution, branches, staff, access | AIMSCAMS engineering | Phase 1: COA/journal contract inventory (read-only) |
| Accounting settings and COA | AIMSCAMS engineering | Phase 1: ledger-to-event mapping verification |
| Members, groups, policies, KYC | AIMSCAMS engineering | Phase 4: lifecycle and eligibility verification |
| Savings and shares | AIMSCAMS engineering | Phase 8: product/account inventory and reconciliation |
| Loan product and credit policy | AIMSCAMS engineering | Phase 2: product term inventory and validation |
| Loan application, assessment, approval | AIMSCAMS engineering | Phase 4: transition and authorization tests |
| Loan account and disbursement | AIMSCAMS engineering | Phase 5: atomic posting verification |
| Schedule and interest calculation | AIMSCAMS engineering | Phase 3: schedule-aware recalculation |
| Repayment allocation and posting | AIMSCAMS engineering | Phase 6: allocation vector verification |
| Charges and penalties | AIMSCAMS engineering | Phase 6: charge lifecycle and journal parity |
| Arrears and default | AIMSCAMS engineering | Phase 7: boundary and threshold verification |
| Regulatory classification (GN 675) | AIMSCAMS engineering | Phase 7: rule evidence and classification tracing |
| Provisions, non-accrual, write-off, recovery | AIMSCAMS engineering | Phase 7: provision and recovery posting tests |
| Restructuring, rescheduling, schedule history | AIMSCAMS engineering | Phase 6: reprocessing and history preservation |
| Standing instructions and batch operations | AIMSCAMS engineering | Phase 8: execution and idempotency verification |
| Imports, teller, cash/bank, inter-branch | AIMSCAMS engineering | Phase 8: event-to-ledger tracing |
| Reporting, dashboard, reconciliation | AIMSCAMS engineering | Phase 9: report-to-journal reconciliation |
| Documents, audit, security | AIMSCAMS engineering | All gates: unauthorized/cross-branch denial |
| UI workflow reference | AIMSCAMS engineering | Phase 10: page-by-page parity pass |

Institution owner supplies existing approved configuration and evidence through recorded decisions. No approvals are reopened.


## Current review disposition (2026-12-12)

The 16 event descriptions and eight evidence headings below are retained as detailed source notes, not runtime sign-off. Use [PHASE0_FINALIZATION_2026-12-12.md](PHASE0_FINALIZATION_2026-12-12.md) for the reconciled evidence classes, current verification boundary, role ownership, and remaining Phase 0 gates. Historical test names are not evidence that the tests were run in this closeout.
