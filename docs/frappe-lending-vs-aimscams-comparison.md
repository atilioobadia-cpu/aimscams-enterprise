# Frappe Lending App vs AIMSCAMS Enterprise — Structure Comparison

**Source:** `\\wsl.localhost\Ubuntu-24.04\home\unix\frappe-bench\apps\lending` (Frappe/ERPNext Lending app)
**Target:** `C:\Users\atili\aimscams-enterprise` (AIMSCAMS Enterprise, React + .NET)

---

## 1. Module structure

### Frappe Lending
Two modules:
- **loan_origination** — loan application, dashboard
- **loan_management** — loan account, repayment, charges, disbursement, security, collection, restructuring, etc.

### AIMSCAMS
Single `src/accounts/` + `backend/Access/` + `backend/Transactions/` + `backend/Accounting/` — no module separation; all loan logic in Access/Transactions/Accounting folders.

**Gap:** AIMSCAMS has no module boundary between origination and management. Could be reorganized but not critical.

---

## 2. Doctype-by-doctype mapping

### Core loan entities

| Frappe Lending doctype | AIMSCAMS equivalent | Status |
|---|---|---|
| `loan` | `LoanAccount` | Partial — AIMSCAMS missing many Fineract/Frappe fields (see below) |
| `loan_application` | `LoanApplication` | Good parity |
| `loan_product` | `LoanProduct` | Partial — AIMSCAMS missing charge mapping, co-lender, partner sharing |
| `loan_repayment` | `LoanScheduleInstallment` (paid fields) | Partial |
| `loan_repayment_schedule` | `LoanScheduleInstallment` | Good parity |
| `loan_repayment_detail` | (none) | Missing |
| `loan_repayment_charges` | (none) | Missing |
| `loan_charges` | `LoanAccountCharge` | Partial — AIMSCAMS has charge name/fee type/component/value/payment mode; missing waiver/reversal/status |
| `loan_disbursement` | (none — tranche rejected) | Missing |
| `loan_disbursement_charge` | (none) | Missing |

### Loan lifecycle & status

| Frappe Lending doctype | AIMSCAMS equivalent | Status |
|---|---|---|
| `loan_write_off` | `WriteOffRecoveryPage` + `WrittenOffPrincipalMinorUnits` | Partial |
| `loan_refund` | (none) | Missing |
| `loan_transfer` | (none) | Missing |
| `loan_adjustment` | (none) | Missing |
| `loan_balance_adjustment` | (none) | Missing |
| `loan_freeze_log` | (none) | Missing |
| `loan_limit_change_log` | (none) | Missing |
| `loan_category` | (none) | Missing |
| `loan_classification` | (none) | Missing |
| `loan_classification_range` | (none) | Missing |
| `process_loan_classification` | (none) | Missing |

### Interest & accrual

| Frappe Lending doctype | AIMSCAMS equivalent | Status |
|---|---|---|
| `loan_interest_accrual` | `InterestAccrualAutomation` (service) | Partial — AIMSCAMS has accrual service but no doctype/entity |
| `loan_accrual_repost` | (none) | Missing |
| `loan_accrual_repost_detail` | (none) | Missing |
| `process_loan_interest_accrual` | `InterestAccrualScheduler` | Partial |
| `process_loan_interest_change` | (none) | Missing |

### Security & collateral

| Frappe Lending doctype | AIMSCAMS equivalent | Status |
|---|---|---|
| `loan_security` | (none) | Missing |
| `loan_security_type` | (none) | Missing |
| `loan_security_price` | (none) | Missing |
| `loan_security_deposit` | (none) | Missing |
| `loan_security_assignment` | (none) | Missing |
| `loan_security_release` | (none) | Missing |
| `loan_security_shortfall` | (none) | Missing |
| `proposed_pledge` | (none) | Missing |
| `pledge` | (none) | Missing |
| `unpledge` | (none) | Missing |

### Collection & dunning

| Frappe Lending doctype | AIMSCAMS equivalent | Status |
|---|---|---|
| `collection_case` | (none) | Missing |
| `collection_activity` | (none) | Missing |
| `collection_case_log` | (none) | Missing |
| `dunning_rule` | (none) | Missing |
| `process_collection_dunning` | (none) | Missing |
| `promise_to_pay` | (none) | Missing |
| `loan_npa_log` | (none) | Missing |
| `days_past_due_log` | (none) | Missing |

### Repayment processing

| Frappe Lending doctype | AIMSCAMS equivalent | Status |
|---|---|---|
| `loan_repayment` | `LoanScheduleInstallment` (paid fields) | Partial |
| `loan_repayment_detail` | (none) | Missing |
| `loan_repayment_charges` | (none) | Missing |
| `loan_repayment_repost` | (none) | Missing |
| `loan_repayment_repost_detail` | (none) | Missing |
| `loan_repayment_repost_cancel_detail` | (none) | Missing |
| `bulk_repayment_log` | (none) | Missing |
| `prepayment_charges` | (none) | Missing |

### Restructuring

| Frappe Lending doctype | AIMSCAMS equivalent | Status |
|---|---|---|
| `loan_restructure` | `RestructuringApplication` | Partial |
| `loan_restructure_charges` | (none) | Missing |
| `loan_restructure_limit_log` | (none) | Missing |
| `process_loan_restructure_limit` | (none) | Missing |

### Co-lending / partners

| Frappe Lending doctype | AIMSCAMS equivalent | Status |
|---|---|---|
| `loan_partner` | (none) | Missing |
| `loan_partner_shareable` | (none) | Missing |
| `loan_partner_adhoc_charges_shared` | (none) | Missing |
| `loan_product_loan_partner` | (none) | Missing |
| `co_lender_schedule` | (none) | Missing |
| `sanctioned_loan_amount` | (none) | Missing |

### Disbursement

| Frappe Lending doctype | AIMSCAMS equivalent | Status |
|---|---|---|
| `loan_disbursement` | (none — rejected) | Missing |
| `loan_disbursement_charge` | (none) | Missing |

### Process / accounting

| Frappe Lending doctype | AIMSCAMS equivalent | Status |
|---|---|---|
| `process_loan_accounting` | `TransactionPostingService` | Partial — AIMSCAMS has posting but no process doctype |
| `process_loan_accounting_detail` | (none) | Missing |
| `process_loan_demand` | (none) | Missing |
| `loan_demand` | (none) | Missing |
| `loan_demand_offset_detail` | (none) | Missing |
| `loan_demand_offset_order` | (none) | Missing |
| `process_loan_security_shortfall` | (none) | Missing |
| `process_loan_statement_of_accounts` | `AccountStatementReportPage` | Partial |
| `process_loan_statement_of_accounts_applicant` | (none) | Missing |

### IRAC provisioning (India-specific)

| Frappe Lending doctype | AIMSCAMS equivalent | Status |
|---|---|---|
| `loan_irac_provisioning_configuration` | `LoanProvisioningWorkspace` | Partial |
| `loan_npa_log` | (none) | Missing |

### Reports

| Frappe Lending | AIMSCAMS | Status |
|---|---|---|
| `report/` folder | 60+ report pages | AIMSCAMS has more report pages (Tanzania-specific) |

---

## 3. Summary: AIMSCAMS vs Frappe Lending

### AIMSCAMS has (Frappe doesn't or is weaker)
- Tanzania regulatory reports (MSP01-MSP11, TCDC/BoT)
- Universal document viewer (PDF/Word/Excel/CSV/images)
- Modern React UI + branch-scoped security
- Loan application wizard with documents/guarantors/collateral
- OTP/CSRF auth, Mafanikio branding

### Frappe Lending has (AIMSCAMS missing or partial)
- **Loan security/collateral management** (release, shortfall, valuation)
- **Collection & dunning** (collection cases, activities, promise to pay, dunning rules)
- **Co-lending / partner sharing** (loan partners, co-lender schedules)
- **Disbursement tranches** (process_loan_disbursement)
- **Repayment reposting** (repost/cancel detail)
- **Bulk repayment** (bulk_repayment_log)
- **Prepayment charges**
- **Loan refund/transfer/adjustment/balance adjustment**
- **Loan freeze**
- **Loan category/classification** (IRAC)
- **Loan limit change log**
- **Process loan demand** (demand/offset)
- **Loan import details**
- **Promise to pay**

### AIMSCAMS has (partial parity with Fineract Java backend)
- Loan lifecycle (status, disbursement, schedule, repayments, charges, guarantors)
- Interest accrual (automated)
- Restructuring
- Write-off/recovery (partial)
- Accounting/GL (strong parity)
- Loan product (partial)

---

## 4. Recommendation

The Frappe Lending app is **more feature-complete** than AIMSCAMS in loan servicing depth (security, collection, dunning, co-lending, disbursement tranches, repayment reposting, prepayment charges, loan adjustments, freeze, classification). However, it lacks Tanzania regulatory reporting and a modern UI.

**Strategy:**
1. Use Fineract's *loan management* depth as the reference for missing features (security, collection, dunning, co-lending, tranches, adjustments).
2. Use Fineract's *loan origination* structure for the application workflow.
3. Keep AIMSCAMS's Tanzania reports, UI, and auth.
4. Prioritize: collection/dunning, co-lending, disbursement tranches, loan adjustments, freeze, prepayment charges.

**Do not replace the stack.** Port the business rules into .NET as done with the sync plan.

---

*This comparison maps Frappe Lending doctypes to AIMSCAMS entities. For deeper logic, inspect the Frappe doctype JSON schemas and Python controllers in the lending app.*