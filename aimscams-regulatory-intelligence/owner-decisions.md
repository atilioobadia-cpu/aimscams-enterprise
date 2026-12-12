# AIMSCams owner decisions for implementation planning

**Recorded:** 2026-12-04  
**Status:** Decisions recorded from the system owner's direct instructions in this conversation.  
**Scope:** These decisions direct AIMSCams implementation. They do not replace law, regulator instructions, auditor approval, or product data required by the application.

| ID | Decision | Implementation consequence | Remaining limit |
|---|---|---|---|
| `OD-001` | Institution jurisdiction is Mainland Tanzania. The existing full-system specification names Tier 3 SACCOS as the primary product target. | Use Mainland sources as the starting branch and the Tier 3 SACCOS rules as a labeled design target; keep Zanzibar-specific rules out of the baseline. | The product target is not proof of the operator's actual legal form, licence, tier or delegated supervisor; confirm these before production compliance decisions. |
| `OD-002` | The Chart of Accounts already implemented in AIMSCams is the authoritative institution chart. | Preserve and use the existing chart. Do not replace it with a reference or newly invented chart. Let the transaction user choose an active approved ledger for each transaction, subject to balancing and permission controls. | The applicable accounting framework, auditor-approved event-to-ledger treatment, and numeric reconciliation tolerances remain separate decisions. The current chart's compliance against an official reference has not been asserted. |
| `OD-003` | Product configuration is the authoritative source for each product's interest, schedule, charge and repayment-allocation settings. The owner approved using those settings for all products. | Implement calculations against each saved product's explicit settings; do not silently apply a system-wide rate, charge, schedule, or allocation order. If a required parameter is absent or unsupported, block that product operation and explain the missing configuration. | Product-by-product stored values have not been inspected in the runtime database. The application currently supports weekly schedules and principal/interest allocation, but rejects several charge, arrears and excess-payment cases. |
| `OD-004` | For the previously discussed four-week test loan, use weekly installments over four weeks. | This remains the accepted synthetic/test scenario; it does not set other products' cadence. | It is not a global cadence or product term. Other products continue to use their own saved configuration. |
| `OD-005` | Product settings govern repayment allocation; use the order explicitly saved on the product (the discussed product displays Charges, Interest and Principal). | Do not substitute a hard-coded universal order. Apply the configured order only where it is present and the servicing engine supports all listed components. | Charges and penalties are not fully supported by the current schedule/posting path; unsupported components must not be posted partially. |
| `OD-006` | Use the existing approved COA ledgers selected per transaction instead of adding mandatory product-level ledger mappings. | Disbursement and repayment flows should present searchable active ledgers from the institution's existing COA and preserve maker-checker, branch, and balanced-journal checks. | Event/component accounting directions must still satisfy the approved framework and be confirmed with Finance/auditor; user selection is not authority to post an unbalanced or unauthorized entry. |
| `OD-007` | The owner approved product terms covering interest basis, schedules, rounding, allocation, charges, arrears, provisions, settlement, restructuring, write-off, and recovery. | These become implementation requirements through applicable law plus each product's saved settings and institution policy. For legally prescribed matters, follow the applicable rule. | This approval does not invent absent rates, fee amounts, day-count values, arrears thresholds, provision bases, restructuring limits, journal mappings, or write-off authority. Confirm institution tier and capture any required product-specific value before enabling the affected operation. |
| `OD-008` | Loan interest accrues on the disbursement date and on a repayment date; principal reduction takes effect the following date. For each calendar month, aggregate that month's exact interest and round the monthly total once to the nearest minor unit, with midpoint ties away from zero. | Schedule calculation must include both the disbursement and installment/repayment dates in the balance interval. Monthly rounded interest is allocated across schedule installments so the installments sum to the once-rounded monthly amount. | This defines calculation dates and rounding, not the journal event, recognition account, or actual monthly accrual posting process. Product-specific rates and repayment cadence still come from saved product terms; the live product inventory and migration status remain unverified. |

## Implementation gate after these decisions

Implementation may proceed for reversible UI/API work that uses the existing COA and existing product configuration, with validation and safe rejection when required settings or supported posting components are missing. Production-style financial posting and regulatory claims remain gated by the relevant legal tier, stored product values, accounting framework, and current official forms. Do not represent those gates as resolved by the owner's broad policy approval.

## Owner clarification (2026-12-04)

Management, Finance, and relevant institutional stakeholders have completed and granted the required approvals for the institutional configurations and business rules, including the approved COA, tax mappings, inter-branch ledger, lending decisions, provisioning, classification, interest, write-off, recovery, and accounting rules. These approvals are **not pending**. This direct owner clarification supersedes earlier wording in this package that described those approvals as awaiting a decision. Implementation must use existing approved evidence and persisted configuration, must not create duplicate COA accounts, and must not ask the owner to approve these same decisions again.

This approval record is not itself proof that this Windows checkout can currently read the Linux runtime database. Runtime verification still needs read-only evidence from the intended environment for the saved rules, ledger identities, and applied migrations. Treat an inaccessible runtime as a technical verification gap, not as an approval gap; do not replace saved decisions with generic defaults.

Implementation follow-up: manual accrual posting, interest suspense/restore, provision adjustment/release, principal write-off, and principal recovery now follow the saved product rule and existing ledger mappings with maker-checker controls. Automated accrual scheduling, restructuring, interest recovery, and non-loan reconciliation dimensions remain technical work; these are not pending owner approvals.


---

## Fineract-derived decisions (added 2026-12-10)

### Status model
Adopted Fineract's 8+ status model with transition guards. AIMSCAMS uses 6 statuses mapped to Fineract states. Status transitions enforced at backend via `LoanStatusTransitionValidator`.

### Repayment allocation
Adopted Fineract's mifos-standard priority (penalties ? charges ? interest ? principal). AIMSCAMS uses strategy string parsing in `LoanScheduleCalculator.AllocateRepayment`. Pluggable strategy selector not yet implemented (fixed to "Charges, Interest and Principal").

### Interest recalculation
Adopted Fineract's recalculation-on-prepayment concept. AIMSCAMS implements reducing-balance recalculation via `LoanInterestRecalculationService`. Triggered when `RecalculateInterestOnRepayment` flag is true.

### Charge lifecycle
Adopted Fineract's charge status model (ASSESSED ? PAID/WAIVED/REVERSED). AIMSCAMS implements waive/reverse/pay endpoints. Due dates calculated by payment mode. Duplicate prevention via existing charge check.

### Guarantor fund blocking
Adopted Fineract's blocked funds concept. AIMSCAMS blocks funds in guarantor's savings account on add, releases on delete/amend. Consent and eligibility partially implemented.

### Collateral management
Adopted Fineract's loan-account-level collateral (not application-level). AIMSCAMS has `LoanCollateral` entity with CRUD + release. Document versioning exists.

### Disbursement tranches
Adopted Fineract's multi-tranche concept. AIMSCAMS has `LoanDisbursementDetail` entity + GET/POST endpoints. Schedule regeneration on tranche not yet implemented.

### Schedule revisions
Adopted Fineract's original + revised schedule preservation. AIMSCAMS has `LoanScheduleRevision` table with snapshot. UI has save + list.

### Standing instructions
Adopted Fineract's auto-create at disbursement + execution engine. AIMSCAMS has CRUD + scheduler (disabled by default). Auto-creation at disbursement not yet linked.

### Write-off & recovery
Adopted Fineract's write-off with recovery tracking. AIMSCAMS has recovery notices, write-off fields, arrears scheduler. Recovery posting via transaction engine.

### Officer assignment history
Adopted Fineract's `LoanOfficerAssignmentHistory`. AIMSCAMS has entity + GET/POST endpoints.

### Accounting integration
All financial events post balanced journals via `TransactionPostingService`. Reconciliation view verifies subledger ? GL. Trial balance available. Idempotency keys prevent duplicates. Reversals generate corrective entries. Decimal precision in minor units.

## Interpretation clarification (2026-12-12)

OD-005 and the persisted, supported product repayment strategy are authoritative for AIMSCAMS repayment allocation. The Fineract-derived `penalties → charges → interest → principal` sequence is a comparison reference, not an approved replacement strategy and must not be hard-coded over product configuration. Do not post a partial allocation when a configured component is unsupported.
