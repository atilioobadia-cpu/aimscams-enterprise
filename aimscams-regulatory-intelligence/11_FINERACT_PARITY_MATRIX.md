# AIMSCAMS ↔ Apache Fineract parity matrix

**Status:** Phase 0 baseline in progress; no phase has been signed off.
**Baseline date:** 2026-12-11
**AIMSCAMS checkout:** `codex/aimscams-ui-redesign`, HEAD `645e38d`
**Upstream backend:** Apache Fineract `1.14.0`, release commit `7923d9e`
**UI reference:** Mifos Web App `1.0.1`, tag `v1.0.0-fineract1.14`

## Authority and scope

This matrix replaces `docs/fineract-vs-aimscams-comparison.md` as the current
parity baseline. That older comparison names the personal fork
`atilioobadia-cpu/mfi` on `develop`, contains historical status claims, and is
not evidence of parity with Apache upstream.

Use [Apache Fineract 1.14.0](https://github.com/apache/fineract/releases/tag/1.14.0)
and its [versioned documentation](https://fineract.apache.org/docs/1.14.0/) for
backend behavior. The Mifos UI is a separate project; the compatible reference
is [Mifos Web App 1.0.1](https://github.com/openMF/web-app/releases/tag/v1.0.0-fineract1.14).
The clones have been removed; this plan uses the pinned upstream sources.

Fineract is configurable. The goal is to match the operational semantics
adopted by AIMSCAMS, not to copy an upstream default as local policy. Current
binding Mainland Tanzania requirements, already-approved owner/Finance decisions
and saved institution/product values remain authoritative in that order of
applicability. Existing approvals are not pending. Preserve the existing COA;
do not create duplicate accounts. Treat inaccessible runtime settings as a
technical evidence gap, not as a request for the same approval again.

## Status meanings

- **Source present:** a source path or model exists; this alone is not verified
  functionality.
- **Partial:** the path exists but has known behavior, workflow, coverage or
  parity gaps.
- **Missing:** no adequate implementation was found in this static pass.
- **Runtime unverified:** source cannot establish the actual migrated database,
  saved configuration, posting result or browser workflow.
- **AIMSCAMS-specific:** a local capability or regulatory rule that should be
  retained, not copied into Fineract.

This is a source-based baseline, not a live database/browser sign-off. No
business data was created or changed during this review. All 21 modified or
untracked paths in the checkout were preserved.

### Runtime verification — 2026-12-11

Read-only checks were run in the running `Ubuntu-24.04` WSL instance at
2026-12-11 14:47 +03:00. The API returned HTTP 200 (`Healthy`) from
`/health/live` and `/health/ready` on port `5042`. Vite returned HTTP 200 on
port `5174`; `/api/auth/me` returned the expected unauthenticated HTTP 401. The
visible browser renders the AIMSCAMS login page. No credentials were entered,
so authenticated pages and workflows remain unverified.

The API process's effective `ConnectionStrings__Enterprise` value was read in
memory without printing credentials. A read-only query through that connection
confirmed `aimscams_enterprise_dev` on PostgreSQL port `55441`. EF history has
66 migrations, with `20261210123850_RestoreLoanServicingSchema` as the latest
applied migration. Read-only aggregate queries were run in the same database.

The database contains 0 branch rows, 2 financial years (1 active and open), 39
COA groups and 94 active ledgers. One of the two financial years is active and
open. The COA group inventory includes 1 `Asset`, 9
`Assets`, 5 `Capital Account`, 10 `Expenses`, 6 `Incomes` and 8 `Liabilities
and Owners Equity` groups; the singular/plural asset type variation needs
review during the COA contract slice. There are 4 cash-bank accounts, but no
accounting settings, organization settings, tax rates or tax components. The
transaction and journal tables are empty, as are clients, loan applications,
loan accounts and membership policies. No real posting or operational workflow
can be verified against this database yet.

Five loan products are active; `InterestRatePeriod` and
`ManagementFeeLedgerId` are unset on all five. The
schedule engine rejects an unset rate period, so these product records cannot
safely drive schedule creation until their actual approved terms and mappings
are established. No branch, product or other business values were seeded or
changed.

The API process runs its Release DLL from `/home/atilio/aimscams-enterprise`,
which has no Git metadata. The tracked checkout is
`/mnt/c/Users/atili/aimscams-enterprise` at HEAD `645e38d`. Read-only byte
comparisons confirmed that `backend/Program.cs`,
`backend/Access/LoanScheduleCalculator.cs`, and
`backend/Transactions/TransactionPostingService.cs` match between those
copies. This is a scoped provenance check, not proof that every API source file
or the running DLL matches the checkout. Vite runs from the tracked checkout
and the browser now renders the login page without the previously observed
import-resolution overlay. Continue all development in the tracked checkout;
do not edit the no-Git `/home` copy.

This current 14:47 snapshot confirms the database remains
configuration/data-incomplete: there are no branches, accounting/organization
settings, tax mappings, clients, policies, applications, loan accounts,
transactions, or journals. All five active loan products still have no explicit
interest-rate period or management-fee ledger. These are observed gaps, not
approval requests, and no synthetic institution or business records were
created. The event-level contract inventory and source map below are static
evidence only. Authenticated UI/API workflows cannot be exercised against
genuine operational records, and the running API provenance check covers only
three source files. All runtime checks were read-only; no startup, credential,
migration, or data operation was attempted.

## Domain and workflow comparison

| Domain / flow | Fineract behavior to compare | AIMSCAMS evidence and current finding | Gate / proof still required | Owner (next slice) |
|---|---|---|---|
| Institution, branches, staff and access | Tenant/office hierarchy, staff roles and permission checks across operations. | Institution and branch scopes, staff/role services and branch grants exist. The live database has 0 branch rows and one active/open financial year. **Source present; runtime configuration incomplete.** | Phase 1: inspect actual institution and role records read-only; establish why the branch table is empty; verify branch-scoped positive and negative API/UI paths after authentic branch configuration is available. | AIMSCAMS engineering |
| Accounting settings and Chart of Accounts | Accounting modes, product/event account mappings, journal entries and period/reporting controls. | COA contains 39 groups and 94 active ledgers; group categories include both `Asset` and `Assets`. Four cash-bank accounts exist. Accounting/organization settings, tax mappings, transactions and journals are empty. Owner decision OD-002 preserves the existing COA and uses approved active ledgers selected at transaction time. **Partial; no runtime posting evidence.** | Phase 1: inventory actual ledgers and approved persisted mappings; resolve the group type variation without adding accounts; trace each event to journal components; prove balanced, authorized, idempotent and auditable posting when authentic operational configuration is present. | AIMSCAMS engineering |
| Members, groups, policies and KYC | Client/group lifecycle, identifiers, documents, enrollment and product association. | Client/group pages and services, membership policies and KYC/document flows exist. **Partial; full field, eligibility and UI/API parity not verified.** | Phase 4 and Phase 10: trace create/edit/status workflows and branch scope; compare adopted forms/fields to the compatible Mifos flow. | AIMSCAMS engineering |
| Savings and share products/accounts | Product configuration, account lifecycle, deposits, withdrawals, transfers, charges, interest and accounting. | Savings/share pages, accounts, transaction posting and savings/share reconciliation services exist. **Partial; automated interest/dormancy and full event-to-ledger reconciliation need proof.** | Phase 8: inventory enabled products and transactions; verify balance, journal, reversals, fees, permissions and reconciliation with existing data/configuration. | AIMSCAMS engineering |
| Loan product and credit policy | Product-level schedule, interest, charge, allocation, accounting and eligibility settings inherited by each loan. | Five active products are persisted, all with a 3.5 rate and `Charges, Interest and Principal` strategy, but rate period and management-fee ledger are unset. Membership policy table is empty. OD-003 makes saved product terms authoritative; the missing values must not be inferred. **Partial; operational terms incomplete.** | Phase 2: retrieve the institution's actual approved rate periods, product accounting mappings and membership/credit policy records; map every saved field to calculation, validation and posting behavior; block unsupported configurations. | AIMSCAMS engineering |
| Loan application, assessment and approval | Application stages, eligibility, documents, guarantors/collateral and guarded approval/rejection. | Application wizard, details, transition validator and account conversion path exist. The live DB contains no clients, applications or loan accounts. **Partial; operational path cannot be exercised with current records.** | Phase 4: after authentic member and policy configuration is present, test all supported transitions, maker/checker separation, branch restrictions, duplicate conversion, audit history and rollback. | AIMSCAMS engineering |
| Loan account and disbursement | Loan account creation, one or more disbursements, fees, dates, schedule creation and accounting. | Linked account creation, single/planned multi-tranche posting and product-charge mapping exist. Each approved tranche is linked to one financial transaction; approval snapshots the prior schedule and adds tranche-specific schedule rows while preserving paid allocations. Live account/journal evidence remains absent. **Source implemented; operational verification pending.** | Phase 5: prove each supported disbursement posts journal, subledger, fees, balance, schedule and status atomically, including failed/retried operations. | AIMSCAMS engineering |
| Schedule and interest calculation | Product-selected methods, periods, dates, calendar conventions, recalculation and schedule persistence. | `LoanScheduleCalculator.BuildSchedule` supports fixed reducing-balance equal installments with day/week/month cadences; unsupported terms are rejected. It follows OD-008: disbursement/repayment date accrual, principal reduction next day, monthly aggregate rounded once half away from zero. `LoanInterestRecalculationService` uses a separate simplistic formula and default midpoint rounding; it does not implement the same schedule semantics. **Partial; high-risk defect path identified.** | Phase 3: reconcile all rate periods and installment cadences to saved terms; implement schedule-aware recalculation/replay; verify approved worked examples, monthly boundaries, residuals and persisted schedule rows. | AIMSCAMS engineering |
| Repayment allocation and posting | Configurable processors, payment component priority, future installments, excess, prepayment and journal accounting | backend/Access/LoanScheduleCalculator.cs, backend/Transactions/TransactionPostingService.cs; repayment quote/submit/approve; overpayment endpoints | Value date and saved product component/advance-payment strategy and adjustment; amounts in minor units; existing COA mappings | Due then eligible future installments are allocated; remaining cash is an overpayment liability. Cash or savings control funding, loan/schedule/journal updates and overpayment record post atomically under maker-checker. Refund uses OVERPAYMENT_REFUND; credit-to-savings stays closed. | Backend Release suite 491/491 passed; live loan and journal evidence remains unavailable. Source implemented; operational verification pending. Phase 6. |
| Charges and penalties | Assessment dates, payment allocation, paid/waived/reversed lifecycle and corresponding accounts. | Product charge income-ledger snapshots and posting paths exist for disbursement and repayment charges. Repayment charges share one ledger because the schedule aggregates charge amounts. Account-level ad hoc charge routes remain separate. **Source implemented for product charges; operational and ad hoc verification pending.** | Phase 6: test each configured charge/penalty mode, assessment date, allocation, waiver, reversal, duplicate prevention and ledger result. | AIMSCAMS engineering |
| Arrears and default | DPD from unpaid schedules, grace/business-date policy, delinquency state and collection transitions. | `LoanDelinquencyService` derives DPD from schedules, grace and optional holiday exclusions; current arrears sum scheduled principal and interest, excluding non-scheduled fees/penalties. **Partial; runtime job and boundary cases unverified.** | Phase 7: verify date boundaries, holidays, partial payments, fees/penalties, current status and saved thresholds against approved examples. | AIMSCAMS engineering |
| Regulatory classification | Configurable operational loan classifications and accounting behavior. | Separate `LoanRegulatoryClassificationService` implements Mainland GN 675 classifications and is not the same as operational DPD. **AIMSCAMS-specific; source present, runtime rules/configuration unverified.** | Phase 7: trace approved rule evidence and persisted configuration into classification, non-accrual and report results; keep Fineract state mapping separate. | AIMSCAMS engineering |
| Provisions, non-accrual, write-off and recovery | Provision and write-off lifecycle, accounting, recovery and reversal/audit controls. | Provision rules, manual provision/release, interest suspense/restore, principal write-off/recovery and notices exist in source. Owner follow-up still identifies automated accrual scheduling, restructuring, interest recovery and non-loan reconciliation dimensions as technical work. **Partial; posting paths and actual approved ledger configuration runtime unverified.** | Phase 7: test calculated target vs existing provision, maker/checker, notices, journal, subledger and recovery limits with actual approved configuration. No new accounting defaults. | AIMSCAMS engineering |
| Restructuring, rescheduling and schedule history | Approved request workflow, revised schedule versions, chronological transaction reprocessing and audit. | Restructuring service and schedule revision records/pages exist. **Partial; recalculation, approvals, reprocessing and history preservation need proof.** | Phase 6: complete reschedule request/approval/rejection; preserve prior schedule; replay transactions; reconcile journal and account state. | AIMSCAMS engineering |
| Standing instructions and batch operations | Configured instruction triggers, execution schedule, debit authorization and linked transaction processing. | Standing instructions store amount/cadence/source savings/consent and period idempotency, and submit a savings-funded repayment through maker-checker. Scheduler execution and failure/retry behavior still need live verification. **Source implemented; operational verification pending.** | Phase 8: prove an instruction uses the same authorized repayment command and balances; verify retries, insufficient funds, cancellation and audit. | AIMSCAMS engineering |
| Imports, teller, cash/bank and inter-branch | Controlled transaction intake, approval, cash/bank settlement, external statement reconciliation and branch accounting. | Import, teller, cash/bank, branch consolidation and bank reconciliation services/pages exist. **Partial; source availability is not proof all event types reconcile.** | Phase 8: trace each enabled event and imported row to posted transaction, ledger, branch and bank/cash reconciliation; prove duplicate/retry behavior. | AIMSCAMS engineering |
| Reporting, dashboard and reconciliation | Loan portfolio, GL/subledger, trial balance, accounting, savings/share, delinquency and audit reports based on posted data. | Trial balance, loan reconciliation, loss ratio and dashboard reporting sources exist. Dashboard code still returns unavailable for savings/share balances, guarantor exposure and churn-by-gender; some report metrics use approximations. **Partial; runtime values/filter parity unverified.** | Phase 9: reconcile report totals to posted transactions and ledger balances; remove required unavailable placeholders; test date/branch/product filters and zero-data behavior. | AIMSCAMS engineering |
| Documents, audit and security | Versioned records and auditable, permission-checked API commands. | Document integrity/viewer, audit events, session security and permission/branch checks exist. **Source present/partial; endpoint-by-endpoint verification remains.** | All gates: verify unauthorized, cross-institution and cross-branch denial; confirm logs exclude secrets; verify audit actor, action and target for mutations. | AIMSCAMS engineering |
| UI workflow reference | Mifos screens and API calls expose supported Fineract operations; the web app is separate from the backend. | AIMSCAMS has its own React UI and branded workflows. It should retain AIMSCAMS presentation while adopting agreed process semantics. **Partial; no full live page-by-page parity pass in this baseline.** | Phase 10: inspect every enabled setup and operational workflow in visible UI and reconcile every action/result with API and persisted balances/journals. | AIMSCAMS engineering |

### Phase 0 event-level financial contract index

This index decomposes the broad domain rows above into the financial commands
that need separate contract and regression coverage. Upstream references are
the pinned Fineract 1.14.0 loan/accounting API and transaction-processor
documentation. The processor contract explicitly supports processing the latest
transaction and replaying the complete schedule when a transaction is
backdated; AIMSCAMS must document a deliberate supported subset rather than
silently claim full processor parity. See the [Fineract 1.14.0 documentation](https://fineract.apache.org/docs/1.14.0/).

| Financial event | Fineract comparison area | AIMSCAMS source / persisted records | Approved inputs and treatment | Controls, posting and downstream result | Baseline / implementation gate |
|---|---|---|---|---|---|
| Create or amend COA group/ledger; open fiscal year | Accounting chart, offices, accounting periods | `backend/Accounting/CoaService.cs`, `FinancialYearService.cs`; `CoaGroup`, `CoaLedger`, `FinancialYear`; `/api/accounting/*` | Existing institution chart is authoritative (OD-002). No fabricated accounts or opening balances. Fiscal-year dates are explicit. | Permission-checked setup; ledger activity and period status constrain later postings. No transaction journal is created by setup itself. | Runtime chart has 39 groups/94 active ledgers; exact ledger-to-event contract and category inconsistency belong to Phase 1. |
| Create, approve, reject and reverse a general financial transaction | Fineract client transaction commands and journal-entry accounting | `backend/Transactions/TransactionPostingService.cs`, `TransactionModels.cs`; `/api/transactions`, `/{id}/submit`, `/{id}/approve`, `/{id}/reject`, `/{id}/reverse`; `FinancialTransaction`, `JournalEntry`, `JournalLine`, `LedgerBalance` | Explicit transaction type, category, amount in minor units, value date, source/reference and selected ledgers; idempotency key/fingerprint are persisted. Product-specific loan/savings commands provide their own supported components. | Maker cannot approve own transaction; approved reversal creates linked inverse accounting entries and audit; optimistic versioning and database transaction boundary protect posting. Reports consume posted entries only. Runtime authorization, retries and reversal paths remain unverified. | Generic command path exists; loan reversals are restricted pending linked servicing behavior. No transactions/journals exist in the observed DB. Phase 1/5/6/8 by event. |
| Post a manual general-ledger journal | Fineract manual journal entry and journal-entry reversal API | `/api/accounting/journal-lines` is read-only in the current route inventory; no manual journal creation command was found in `backend/Program.cs`. | No manual-journal input, date or mapping contract is currently evidenced. Do not emulate one through a generic transaction without an explicit supported event contract. | Expected balancing, fiscal-year authorization, audit, duplicate protection and impact on trial balance must be defined before adding the feature. | **Missing from inspected API surface;** confirm whether this is required for enabled AIMSCAMS workflows during Phase 1. |
| Configure loan product terms and charges | Loan product template, schedule settings, transaction processor selection | Loan product model/service and `/api/settings/loan-products`; `financial-rules.md` OD-003/OD-005 | Each saved product controls rate, rate period, cadence, charges and allocation. Missing values block use. | Product edits must be authorized and validated before application/account creation; downstream schedule, charge and GL behavior must use the saved version. | Five active products have no rate period; product terms and charge accounting must be inventoried in Phase 2. |
| Apply, assess, approve/reject, convert application | Loan lifecycle commands and state transitions | `backend/Access/LoanStatusTransitionValidator.cs`, `LoanAccountService.cs`, loan application endpoints in `backend/Program.cs`; `LoanApplication`, `LoanAccount` | Approved product and member eligibility; requested/approved amount; explicit decision date and actor. | Maker-checker and branch permission; duplicate conversion guarded; approval/account history audited. Conversion alone has no cash journal. | No runtime members/applications; lifecycle and authorization acceptance is Phase 4. |
| Disburse loan | Loan disbursement command and loan accounting | `backend/Transactions/TransactionPostingService.cs`; `LoanAccount`, `LoanDisbursementDetail`, `FinancialTransaction`, `JournalEntry`; `/api/transactions` and loan disbursement endpoint | Approved amount, value date, saved fee terms and selected active COA ledgers; interest follows OD-008. | Different checker; journal debits principal and credits cash/fee components according to validated request; account balance, disbursed amount, schedule and audit commit atomically. | Source path exists; one-tranche and charge limitations remain; no runtime account/journal. Phase 5. |
| Generate schedule and calculate/recalculate interest | Loan schedule generator and interest-recalculation/COB processor | `backend/Access/LoanScheduleCalculator.cs`, `LoanInterestRecalculationService.cs`, `LoanAccountService.cs`; persisted installment rows | Explicit saved rate/type/period and cadence; OD-008 date convention and monthly half-away-from-zero rounding. | Schedule and loan totals must agree; recalculation must replay affected later transactions and preserve audit/history; interest recognition/posting uses approved accounting settings. | Schedule generation exists; recalculation service uses a different simplified formula/rounding path per static audit. High-risk Phase 3 gap. |
| Run/post interest accrual | Loan accrual / close-of-business posting | `backend/Accounting/InterestAccrualAutomation.cs`, `AutomatedInterestAccrualService` and accrual settings/endpoints in `backend/Program.cs` | As-of date, saved product terms, OD-008; only posted accrual events affect accounting. | Must be replay-safe/idempotent, authorized or controlled by scheduler, audited, and journal/subledger-consistent. Debit/credit ledger mapping must come from approved runtime configuration. | Source endpoint/service exists; automated scheduling and actual ledger settings are not verified. Phase 3/1. |
| Quote, post, approve, reject or reverse repayment | Loan transaction processor, repayment transaction and journal entry | `LoanScheduleCalculator.AllocateRepayment`, `TransactionPostingService`; `/api/transactions/loan-repayment-quote` and transaction commands | Value date and saved product strategy (OD-003/005); supported charges/interest/principal components only; money in minor units. | Maker-checker; quote must equal approval allocation; cash debit and component credits; schedule, loan balance, journal and audit update or roll back together. | Principal/interest supported; charges, penalty, excess, early settlement and generic reversal are restricted. No live transactions. Phase 6. |
| Assess/pay/waive/reverse charges and penalties | Loan charge lifecycle, penalty accrual and charge-payment allocation | `TransactionPostingService`, `PenaltyAccrualService`, loan charge model/endpoints | Saved product charge terms, assessment date and selected applicable rule; never infer a fee. | Correct charge state, borrower balance and income/receivable ledger must move atomically; waiver/reversal requires authority and audit. | Source exists, but end-to-end due/paid state and journal parity need proof. Phase 5/6. |
| Resolve overpayment/refund | Loan overpayment and refund transaction | `backend/Transactions/OverpaymentService.cs`; `/api/transactions/overpayments/{id}/resolve` | Exact surplus and approved resolution choice; value date explicit. | Prevent duplicate resolution; keep cash, loan subledger and journal consistent; audit decision. | Workflow source exists; runtime and supported resolution accounting are not verified. Phase 6. |
| Classify arrears/default and regulatory category | Delinquency buckets and loan classification | `LoanDelinquencyService.cs`, `LoanRegulatoryClassificationService.cs`, `ArrearsClassificationService.cs`; arrears/classification endpoints | As-of date; unpaid schedule dues, saved grace/holiday/default terms and applicable Mainland GN 675 evidence. Operational DPD remains distinct from regulatory category. | Classification/report state must be reproducible and audited; classification alone must not invent a journal or alter principal. | Derived paths exist; saved thresholds/configuration and boundary results need runtime proof. Phase 7. |
| Calculate/post/release provision; non-accrual/suspense | Loan loss provisioning, accrual and suspense accounting | `backend/Access/LoanProvisioningRuleService.cs`, `backend/Accounting/ArrearsClassificationService.cs`, provisioning/accrual endpoints and journal posting | Approved regulatory rate plus saved measurement basis and as-of date; existing institution rule/configuration governs. | Maker-checker where required; target-vs-current delta only; mapped balanced journals; release/restore must reverse the prior basis and retain audit. | Source has provision/suspense paths; measure basis, actual mappings and posting outcomes are not confirmed from runtime. Phase 7. |
| Write off and recover written-off loan | Loan write-off and post-write-off recovery commands | `backend/Transactions/TransactionPostingService.cs`, recovery-notice endpoints and `LoanRecoveryNotice` records | Approved eligibility, effective date, authority and required notice trail under applicable rule/policy. Recovery amount and allocation are explicit. | Status/subledger and approved write-off/recovery journals must commit together; notices, checker and audit required; collection after write-off remains tracked. | Source path exists; actual authority/mapping and runtime journal behavior are unverified. Phase 7. |
| Restructure/reschedule and replay | Loan rescheduling, schedule versions and transaction reprocessing | `backend/Transactions/RestructuringService.cs`, `LoanScheduleRevision.cs`, schedule revision endpoint | Approved amendment and effective date; saved terms at each version; preserve the original schedule and transaction chronology. | Approval and audit; recompute affected schedule and later transaction allocations without duplicate or orphaned journals. | Records/services exist; end-to-end reprocessing and history acceptance remain Phase 6. |
| Deposit/withdraw savings or shares | Savings/share account transactions and accounting | `SavingsAccountService.cs`, transaction posting, `SavingsShareReconciliationService.cs`; savings/share entities | Saved product/account settings, amount and value date; approved rate/fee/charge terms only. | Authorized cash/bank and member-account entries; atomic balance/journal; reversals and fees retain links and audit. | Services exist; live products/accounts absent in the observed database and automated interest/dormancy remain unverified. Phase 8. |
| Import, teller, bank, tax and inter-branch events | Cash-based accounting, bank reconciliation and accounting mappings | `TransactionImportService.cs`, `BankReconciliationService.cs`, `TaxRateService.cs`, `BranchConsolidationService.cs`, `AccountingSettingsService.cs` | Imported statement dates and amounts, configured tax and inter-branch ledgers; source row and branch are explicit. | Duplicate/import idempotency; authorized matching/unmatching/exceptions; balanced branch journals and cash/bank reconciliation with audit. | Runtime settings and tax/inter-branch mappings are absent in the observed DB; each event requires Phase 1/8 verification. |
| Reconcile journals, subledgers and management reports | Journal-entry API, trial balance, loan/savings reconciliation and reports | `backend/Reporting/*`, `SavingsShareReconciliationService.cs`, accounting reconciliation endpoints | Same posted-event set, value dates, branch and as-of date as the underlying ledgers/subledgers. | Discrepancies must be shown rather than hidden; report totals reconcile to journals and balances; filters and zero-data behavior are tested. | Sources exist; some dashboard measures remain unavailable/approximate and no live postings exist. Phase 9. |

### Pinned upstream command crosswalk

The backend target is Fineract 1.14.0 commit `7923d9e`; the Mifos Web App
reference is tag `v1.0.0-fineract1.14`. The versioned Fineract documentation
describes loan repayment processors; the Apache legacy API catalogue below is
used for stable resource/command names and is not by itself proof that every
legacy command is present in the pinned release. A release-specific behavior
claim must be checked against the pinned 1.14 source/docs before implementation.
The Fineract routes are relative to `/api/v1`.

| Event family | Fineract reference command/resource | AIMSCAMS route/source and regression assertion pointer | Parity classification | AIMSCAMS engineering |
|---|---|---|---|
| Institution, branch, staff and role setup | `offices`, `staff`, `users`, `roles`, `roles/{id}/permissions` | `/api/settings/branches`, `/api/settings/users`; `BranchEndpointTests`, `BranchAccessTests`, `UserManagementEndpointTests` | Partial; no branch rows in last DB snapshot; auth/UI unverified. | AIMSCAMS engineering |
| Client/group lifecycle and enrollment | `clients`, `groups`, group/client membership operations and client documents | `/api/clients`, `/api/groups`, `/api/clients/registration-options`; `tests/client-registration.spec.ts` tests registration options, successful create, API errors and duplicate-save prevention. No focused backend client/policy lifecycle test was identified. | Partial; no genuine members/groups/policies in last DB snapshot. | AIMSCAMS engineering |
| COA and manual journals | `glaccounts`; `journalentries` list/create balanced entries; `journalentries/{transactionId}?command=reverse` | `/api/accounting/groups`, `/api/accounting/ledgers`; `/api/accounting/journal-lines` is GET-only in inspected registration. `AccrualWorkflowTests.Settings_round_trip_validates_against_chart_of_accounts` covers accounting settings, not manual journals. | COA exists; manual journal entry route is missing from inspected AIMSCAMS API/UI surface. No duplicate account creation proposed. | AIMSCAMS engineering |
| Loan product terms and accounting options | `loanproducts` CRUD and template; product selects transaction processing strategy and accounting fields | `/api/settings/loan-products`, `/management-fee`; `CatalogAndSavingsEndpointTests.Management_fee_configuration_is_validated_scoped_and_historically_audited`, `LoanProductChargeConcurrencyTests`, `LoanChargeSnapshotTests.Product_charge_changes_do_not_rewrite_existing_loan_terms` | Partial; stored products are missing required runtime term values. | AIMSCAMS engineering |
| Loan application and decisions | `POST loans`, `GET/PUT loans/{id}`, commands `approve`, `reject`, `withdraw`, and officer assign/unassign | `/api/access/loan-applications`, `/approve`, `/reject`, `/create-loan-account`; `CatalogAndSavingsEndpointTests.Loan_account_cannot_be_created_without_an_approved_application`; `tests/client-registration.spec.ts` is not a loan-originations E2E test. | Partial; current borrower/application data and live UI flow are unavailable. | AIMSCAMS engineering |
| Schedule calculation and disbursement | `POST loans?calculateLoanSchedule`; `/loans/{id}?command=disburse`, `undoDisbursal`; multi-tranche details where configured | `/api/access/loan-accounts/{id}/disbursements`, `/schedule`; `/api/transactions`; `LoanScheduleCalculatorTests.Build_schedule_uses_the_saved_tenure_unit`, `Four_week_monthly_rate_schedule_matches_the_approved_synthetic_example`; disbursement API authentication/scope assertions in `LoanDisbursementEndpointTests`. | Partial; no real account; API source/runtime provenance only scoped to three compared files. | AIMSCAMS engineering |
| Repayment, refund, early settlement, write-off and recovery | `/loans/{id}/transactions?command=repayment`, `refundByCash`, `prepayLoan`, `foreclosure`, `writeoff`, `undowriteoff`, `recoverypayment` | `/api/transactions` quote/submit/approve/reject/reverse; `/api/transactions/overpayments/*`; `TransactionEndpointTests.Maker_submits_and_checker_posts_a_balanced_journal`, `Maker_cannot_approve_their_own_transaction`, `Duplicate_idempotency_key_and_source_reference_are_rejected`, `Reversal_is_requested_then_approved_by_a_separate_authorized_actor`. The end-to-end method uses a synthetic fixture. | Partial; no live posting or repayment schedule data. Some special cases are intentionally unsupported/blocked. | AIMSCAMS engineering |
| Loan charges and guarantors/collateral | `/loans/{id}/charges`, `/guarantors`, `/collaterals` CRUD | Loan application subroutes and loan account collateral/guarantor routes in `backend/Program.cs`; `LoanChargeSnapshotTests.Product_charge_changes_do_not_rewrite_existing_loan_terms`; current UI/source is present, but no comprehensive charge/guarantor/collateral browser flow was identified. | Partial; account-level states and journal outcomes need verification. | AIMSCAMS engineering |
| Accrual, arrears, classification, provisions | `POST /runaccruals`, `/provisioningentries`; loan schedule/DPD behavior. GN 675 regulatory classes are AIMSCAMS/Tanzania-specific, not a Fineract parity requirement. | `/api/accounting/interest-accrual/*`, `/api/accounting/arrears-classification/*`, `/api/settings/loan-provisioning*`; `AccrualWorkflowTests`, `LoanDelinquencyServiceTests.Aging_buckets_use_non_overlapping_operational_boundaries`, `LoanRegulatoryClassificationServiceTests.Classification_uses_GN675_Tier3_boundaries`, `LoanProvisioningRuleServiceTests.Provision_rounding_is_minor_unit_away_from_zero_and_basis_must_be_explicitly_supported` | Source/test assertions identified; no current runtime config or loan schedules. | AIMSCAMS engineering |
| Restructure/reschedule | `rescheduleloans`, preview, approve/reject; Fineract schedule/transaction reprocessing behavior | `/api/loans/restructuring*`, `RestructuringService`, `LoanScheduleRevision`; `NewServiceTests.RestructuringService_creates_application` and `prevents_self_approval` are documented in historical test inventory, not re-run here. | Partial; policy is approved; actual stored terms and complete journal/replay path still require evidence. | AIMSCAMS engineering |
| Savings, shares, deposits and withdrawals | `/savingsproducts`, `/savingsaccounts`, `/savingsaccounts/{id}/transactions?command=deposit|withdrawal|undo`; `shareproducts`, `shareaccounts` lifecycle | `/api/access/savings-accounts`, generic `/api/transactions`, share deposit UI; `SavingsPostingTests.Savings_deposit_posts_balanced_journal_updates_subsidiary_and_reconciles`, `Savings_reversal_restores_balance_and_marks_original_reversed`, `Savings_duplicate_idempotency_key_does_not_double_post` | Partial; no genuine savings/share products or accounts in last DB snapshot. |
| Teller, bank, import, tax and inter-branch | Fineract teller/cash management, accounting rules and journal entries; office-scoped financial operations | `/api/accounting/bank-reconciliation/*`, `/api/accounting/branch-consolidation`, `/api/transactions` import paths; `TrackAReconciliationTests.BankReconciliation_ManualMatchAndUnmatch`, `BranchConsolidation_FilterByBranch`, `TransactionEndpointTests.Import_preview_executes_valid_rows_and_reports_invalid_rows` | Partial; runtime tax/settings/inter-branch mappings absent in last snapshot. | AIMSCAMS engineering |
| Reports and reconciliation | `journalentries` filters, `runreports`, loan/savings portfolio and transaction endpoints | `/api/dashboard/reports`, accounting reconciliation, trial balance and reporting routes; `DashboardReportsTests.Funds_in_vs_out_uses_posted_cash_journal_lines_and_nets_posted_reversals`, `Loan_par_and_transaction_charts_use_schedules_and_posted_loan_events`, `Loan_loss_ratio_table_uses_posted_events_and_checks_complete_history` | Partial; assertions are in source, not executed in this pass; no live posted data for reconciliation. | AIMSCAMS engineering |

The route names above were checked against the [pinned Fineract 1.14.0
documentation](https://fineract.apache.org/docs/1.14.0/) and the [Apache Fineract
API catalogue](https://fineract.apache.org/docs/legacy/). The API catalogue is
not a release pin; its role is to make the upstream command families explicit.

### UI and regression-evidence index (source inventory only)

The entries below point to likely user-facing entry points and focused automated
test files present in this checkout. File presence and test names are not proof
that the UI action is correctly wired or that the test currently passes. This
inventory was not executed in this Phase 0 update.

| Flow | AIMSCAMS UI entry points | Focused backend test evidence in source | Verification boundary | AIMSCAMS engineering |
|---|---|---|---|
| Institution, branch and staff access setup | `src/settings/BranchListPage.tsx`, `src/settings/BranchWizardPage.tsx`, `src/settings/UserManagementPage.tsx`, `src/settings/RoleManagementPage.tsx` → `/api/settings/branches`, `/api/settings/users`, role endpoints | `BranchEndpointTests.cs`, `BranchAccessTests.cs`, `UserManagementEndpointTests.cs` | Live database has no branches; UI/browser and current authenticated access grants were not verified. | AIMSCAMS engineering |
| Client/group registration, policies and KYC | `src/ClientsPreview.tsx`, `src/ClientDetailDialog.tsx`, `src/accounts/GroupMembershipPage.tsx` → `/api/clients`, `/api/groups`, `/api/clients/registration-options`, `/api/settings/membership-policies`, `/api/settings/credit-product-policies`, `/api/settings/holidays` | No dedicated client/membership-policy lifecycle test file was identified in this focused inventory. | No client, group, membership-policy or holiday rows are in the live DB; required branch/policy dropdowns cannot be checked against genuine records. | AIMSCAMS engineering |
| COA, accounting settings and fiscal controls | `src/accounts/ChartOfAccountsPage.tsx` → `/api/accounting/groups`, `/api/accounting/ledgers`; accounting settings UI → `/api/accounting/settings`, `/api/accounting/financial-years`; journal view → `/api/accounting/journal-lines` | `backend.tests/AccrualWorkflowTests.cs` includes accounting-setting round-trip and ledger validation; no dedicated COA CRUD/fiscal-year workflow test was identified in the focused inventory. | Runtime COA exists; settings are absent; ledger-event mapping is Phase 1. | AIMSCAMS engineering |
| General financial transactions and maker-checker | `src/accounts/AllTransactionsPage.tsx`, `src/accounts/TransactionDialog.tsx`, `src/accounts/TransactionActionDialog.tsx` → `/api/transactions`, `/submit`, `/approve`, `/reject`, `/reverse`; quotes via `/api/transactions/loan-repayment-quote` | `backend.tests/TransactionEndpointTests.cs` includes balanced checker posting, permission denial, inactive-ledger rejection and a synthetic end-to-end servicing fixture. | Test source is present; suite was not run here; live DB has no postings. | AIMSCAMS engineering |
| Manual general-ledger journal | `src/accounts/JournalBookPage.tsx` (journal viewing) → `/api/accounting/journal-lines` | No manual-journal creation test identified. | Only journal-line read route found; no manual journal creation route found in inspected API registration. | AIMSCAMS engineering |
| Loan product terms and charges | `src/accounts/ProductsPage.tsx`, `src/settings/LoanProductFormPage.tsx` → `/api/settings/loan-products` and `/management-fee` | `CatalogAndSavingsEndpointTests.cs`, `LoanProductChargeConcurrencyTests.cs`, `LoanChargeSnapshotTests.cs` | Active product rows lack rate period and management-fee ledger in the observed DB; no real product-backed loan workflow verified. | AIMSCAMS engineering |
| Applications, assessment and conversion | `src/accounts/LoanApplicationsPage.tsx` → `/api/access/loan-applications`, `/{id}/approve`, `/{id}/reject`, `/{id}/create-loan-account`; details read/edit/guarantor/collateral/document subroutes | `LoanDisbursementEndpointTests.cs`, `CatalogAndSavingsEndpointTests.cs` | UI/API transition path not browser-verified; genuine member/application rows are absent. | AIMSCAMS engineering |
| Disbursement, schedule and interest | `src/accounts/LoanDetailPage.tsx` → `/api/access/loan-accounts/{id}/disbursements`, `/schedule`; posting and accrual use `/api/transactions` and `/api/accounting/interest-accrual/*` | `LoanDisbursementEndpointTests.cs`, `LoanScheduleCalculatorTests.cs`, `AccrualWorkflowTests.cs` | Test sources exist; not run in this update. Release API source provenance is only partially compared to the tracked checkout. | AIMSCAMS engineering |
| Repayment, charges and overpayment | `src/accounts/LoanDetailPage.tsx`, `src/accounts/TransactionDialog.tsx`, `src/accounts/TransactionActionDialog.tsx` → repayment quote and `/api/transactions` submit/approve/reverse; `/api/transactions/overpayments/*` | `TransactionEndpointTests.cs`, `LoanChargeSnapshotTests.cs` | Test source includes synthetic fixtures; real persisted transaction, schedule and journal evidence is unavailable in the live DB. | AIMSCAMS engineering |
| Arrears, classification and provisioning | `src/accounts/LoanArrearsReportPage.tsx`, `src/settings/LoanProvisioningWorkspace.tsx`, `src/accounts/WriteOffRecoveryPage.tsx` | `LoanDelinquencyServiceTests.cs`, `LoanProvisioningRuleServiceTests.cs`, `LoanRegulatoryClassificationServiceTests.cs` | Static test/source coverage only; saved organization thresholds/mappings and real loan schedules are absent. | AIMSCAMS engineering |
| Write-off, recovery and restructuring | `src/accounts/WriteOffRecoveryPage.tsx`, `src/accounts/LoanDetailPage.tsx` | Provisioning and transaction test suites cover adjacent services; no dedicated recovery-notice-to-journal end-to-end test was identified in the focused inventory. | Dedicated operational UI and posting proof remain to be checked in a later gate. | AIMSCAMS engineering |
| Savings and shares | `src/accounts/SavingsPage.tsx` → `/api/access/savings-accounts`; transaction UI → `/api/transactions`; shares via `src/accounts/SharesDepositDialog.tsx` | `SavingsPostingTests.cs`, `CatalogAndSavingsEndpointTests.cs` | Test source includes balanced deposit/withdrawal scenarios; live savings/share products and accounts were not present in the observed DB. | AIMSCAMS engineering |
| Imports, teller, bank and inter-branch | `src/accounts/TransactionImportPage.tsx`, `src/accounts/TellerPage.tsx`, `src/accounts/ReconciliationReportPage.tsx` | `TrackAReconciliationTests.cs`, `TrackBTests.cs` | Source inventory only; actual import configuration, bank matches and inter-branch mappings are not verified in live records. | AIMSCAMS engineering |
| Trial balance, reports and reconciliation | `src/accounts/TrialBalanceReportPage.tsx`, `src/accounts/ReconciliationReportPage.tsx`, dashboard report pages | `DashboardReportsTests.cs`, `LoanLossRatioCalculatorTests.cs`, `SchedulerAndReportTests.cs`, `TrackAReconciliationTests.cs` | Tests exist for scoped/empty reports and posted-history calculations; not executed in this update; zero live journals prevents data reconciliation. | AIMSCAMS engineering |

Non-financial lifecycle and UI rows remain covered by the domain table above.
Every `partial`, `missing`, or `runtime unverified` item is an implementation
or evidence gap, not a pending owner approval. No Fineract default fills a
missing AIMSCAMS product term or institution ledger mapping.

## Cross-cutting financial rules already adopted

- Money is stored and posted in integer minor units; rounding must be explicit.
- Product terms come from the persisted product. Missing or unsupported terms
  must block the affected action instead of receiving a generic default.
- Include the disbursement and repayment dates in interest accrual; apply a
  repayment's principal reduction beginning the next date.
- Aggregate exact interest for each calendar month and round that monthly total
  once to the nearest minor unit, midpoint ties away from zero.
- Use the existing COA and the existing approved ledger configuration; no
  duplicate or synthetic accounts.
- Transaction submission, authorization, journal, subledger, audit and balance
  changes must either all persist or all roll back.
- Generic Fineract behavior does not override the Mainland GN 675 rules or other
  approved AIMSCAMS controls.

## Phase 0 exit checklist

- [~] Every enabled module and financial event is mapped to a Fineract reference
      and an AIMSCAMS backend, UI, persisted-record, and test path or explicitly
      marked missing/not applicable. The source inventory above is not runtime
      verification. Domain-level comparison table (19 rows) and event-level financial
      contract index (16 rows) with pinned upstream command crosswalk (12 rows) and
      UI-to-source/test inventory (14 rows) are documented. Per-event 8-element parity
      records are partially populated; named owner column added to domain table.
- [x] All material entries have an evidence status; historical “done” claims
      are not carried forward as runtime verification.
- [~] Each financial operation maps to product/config inputs, value date,
      rounding/allocation, authorization, ledger components, rollback, and
      report/subledger consequences. The event-level financial contract index
      (16 rows) covers all 8 parity-record elements. Per-event depth varies;
      journal component mappings are preliminary based on code inspection.
- [ ] Current migration status, actual product values and actual COA identities
      are verified read-only in the intended WSL database when it is accessible.
- [ ] Each Phase 0 row has an owner for the next implementation slice and clear
      acceptance evidence; no unresolved technical gap is misreported as an
      approval request.

For the technical rows, the implementation owner is AIMSCAMS engineering; the
institution owner supplies existing approved configuration and evidence through
the recorded decisions, without reopening those approvals. Each row's next gate
and proof is listed above.

Phase 0 remains **IN PROGRESS**. This pass adds a pinned upstream command
crosswalk and a static UI-to-source/test inventory for the primary AIMSCAMS
financial event families. Those are source/documentation evidence only. The
prior read-only database snapshot is dated 2026-12-11 14:47 +03:00; it is not a
current connection check. A fresh port check on 2026-12-11 found no listeners on
the API, Vite, or PostgreSQL ports, and the owner has instructed us not to start
the system. Consequently, current database identity/configuration, authenticated
UI behavior, saved product/ledger values, and runtime persistence cannot be
reconfirmed in this pass. Automated tests were not run. No financial code or
database data was changed as part of this audit update.

The remaining Phase 0 work is now bounded: confirm the read-only database
snapshot against the running WSL instance; trace the authenticated UI actions
to their actual API requests; complete per-event acceptance links for amounts,
dates, rounding/allocation, journal components, authorization, rollback and
report/subledger consequences; and identify technical owners/acceptance proofs
for any enabled route not represented in the source inventory. These are
technical verification tasks, not requests to reopen institution approvals.


### Superseding closeout status — 2026-12-12

The current checkout is `3158087`. See [PHASE0_FINALIZATION_2026-12-12.md](PHASE0_FINALIZATION_2026-12-12.md) for the reconciled 16-event evidence and ownership register. The runtime snapshot above is historical and internally inconsistent with the older closure note. Fresh API/Vite connection checks failed from the Windows host; current DB identity/configuration is unknown. The open authenticated COA browser tab is a UI observation only. Phase 0 remains not signed off because runtime and operational evidence has not been refreshed and individual names are not documented. This is a technical/evidence limitation, not a pending institutional approval.
