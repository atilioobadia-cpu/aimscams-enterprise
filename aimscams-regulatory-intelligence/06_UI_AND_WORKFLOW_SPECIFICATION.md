# UI and workflow specification

Status: research in progress. This file records UI and workflow findings from official sources, read-only AIMSCams implementation evidence, and read-only Frappe Lending reference evidence. It is not a complete UI specification. It is not legal or accounting advice.

Last updated: 2026-12-04

## Scope

This file covers:

- Regulatory and supervisory UI or workflow requirements supported by official sources.
- Current AIMSCams Enterprise implementation behavior.
- Frappe Lending reference workflow behavior.
- Role, permission, and state-transition requirements.
- Unresolved UI and workflow items.

## Evidence rule used here

- `VERIFIED` means the source text and citation were directly reviewed.
- `PARTIALLY VERIFIED` means an official source exists, but the full instrument or applicability has not yet been reviewed.
- `UNKNOWN` means the current source or rule has not been established.
- `CONFLICTING` means official sources disagree or the effective source cannot be determined.

No UI element, workflow, permission, or status transition is presented as a requirement unless an authoritative source or implementation evidence supports it.

## Official UI and workflow requirements

### TCDC core-system requirements

Authoritative source: TCDC Guidelines on Acquisition or Developing a Core SACCOS System in Tanzania, issue date 2024-10-31.

| Requirement | Source | Evidence status |
|---|---|---|
| The system must support member management, loan management, savings and deposit management, accounting, reporting, integration, and security. | TCDC core-system guideline | `PARTIALLY VERIFIED` |
| The system must support regulatory compliance and reporting. | TCDC core-system guideline | `PARTIALLY VERIFIED` |
| The system must support approval processes and user access control. | TCDC core-system guideline | `PARTIALLY VERIFIED` |
| The system must support audit trails. | TCDC core-system guideline | `PARTIALLY VERIFIED` |
| The system must support reconciliation. | TCDC core-system guideline | `PARTIALLY VERIFIED` |
| The system must support fixed asset register and accounting functions. | TCDC core-system guideline | `PARTIALLY VERIFIED` |

### Mainland SACCOS regulatory workflow requirements

Authoritative source: Microfinance (Savings and Credit Cooperative Societies) Regulations, 2019, GN 675.

| Requirement | Source | Evidence status |
|---|---|---|
| Loan applications must use a standard form with minimum particulars. | GN 675, regulation 29 | `PARTIALLY VERIFIED` |
| Loan application decision must be made by the Credit Committee; the loan must have partial or full security. | GN 675, regulation 30 | `PARTIALLY VERIFIED` |
| The SACCOS must enter a written loan agreement with a member found eligible and capable of repayment; the contract includes the required pricing, fees, itemized schedule, security and signature particulars. | GN 675, regulation 31 | `PARTIALLY VERIFIED`; the inspected wording does not expressly say “before advancing.” |
| A refused application must be given reasons within seven days. | GN 675, regulation 32 | `PARTIALLY VERIFIED` |
| Member loan exposure, collateral records and guarantor disclosures are subject to specified security and core-capital controls. | GN 675, regulations 33–34 | `PARTIALLY VERIFIED` |
| Borrower consent for credit information sharing must be captured. | GN 675, regulation 84 | `PARTIALLY VERIFIED` |
| Share/savings/time-deposit terms and loan disclosures must be provided; account terms include specified balance, fee, withdrawal, payment and interest disclosures. | GN 675, regulations 31, 72-74 | `PARTIALLY VERIFIED` |
| Complaints handling and dispute resolution mechanism must exist. | GN 675, regulation 77 | `PARTIALLY VERIFIED` |
| Guarantor disclosure statements must be provided. | GN 675, regulation 78 | `PARTIALLY VERIFIED` |
| Debt recovery procedures must include notice and prohibited practices. | GN 675, regulation 79 | `PARTIALLY VERIFIED` |
| External debt collectors must be registered with the Commission. | GN 675, regulation 79 | `PARTIALLY VERIFIED` |
| Annual audited financial statements must be displayed. | GN 675, regulation 53 | `PARTIALLY VERIFIED` |
| Internal audit duties include reconciliation and provision adequacy checks. | GN 675, regulation 56 | `PARTIALLY VERIFIED` |

Detailed original-text evidence and limits are recorded in [`phase1-gn675-lending-workflow.md`](evidence/source-verification/phase1-gn675-lending-workflow.md). These are requirements in the inspected 2019 text; currentness, amendments, delegation, and institution-specific applicability are not closed by this source review.

### Lending workflow requirements from the inspected GN 675 text

These controls describe what the system should be able to evidence if the target institution is a Mainland Tier 3 SACCOS subject to these provisions. They are not a substitute for approved product policy or a legal determination of current application.

| Workflow stage | Required evidence/control | Source | Product/UI implication |
|---|---|---|---|
| Application | Capture the prescribed applicant, purpose, financial position, existing-loan, collateral and credit-information consent particulars. Retain the submitted version and consent evidence. | GN 675 reg.29; reg.84 | Wizard validates required fields by applicant type; persist a versioned application snapshot and consent event. |
| Credit decision | Record Credit Committee decision and evidence that security is at least partial. | GN 675 reg.30 | Persist committee members/authority, decision time, outcome, rationale and linked security; do not treat account creation as approval or disbursement. |
| Security and guarantors | Record collateral and registration details, third-party owner authorization, collateral register data and guarantor liability disclosure/acknowledgement where applicable. Membership shares cannot be collateral. | GN 675 regs.33-34 | Keep documents, valuation/registration status, owner and guarantor acknowledgements linked to the loan before advancing funds. |
| Agreement and disbursement gate | Preserve signed written terms including nominal rate, fees, effective annual rate, calculation method, due-date schedule split into principal/interest/fees, total payable, penalties/recovery costs and security notice. | GN 675 reg.31 | Generate a reproducible schedule from approved product terms. Requiring signed agreement before disbursement is a prudent system control; reg.31 does not expressly state this timing. Exact formulas and rounding remain product/legal decisions. |
| Exposure and guarantees | Apply reg.33 core-capital borrowing caps according to the security conditions; retain collateral register and third-party owner authorization; deliver guarantor liability statement and retain signature. | GN 675 regs.33-34, 78 | Persist cap basis, security evidence, disclosure and signatures; confirm precise current legal application before enforcing caps. |
| Refusal | Communicate reasons within seven days after refusal and retain delivery evidence. | GN 675 reg.32 | Store decision date, reason, notice date/channel and delivery outcome; alert on approaching deadline. |
| Deposit/share accounts | Disclose written terms; for interest-bearing accounts include current rate, annual percentage yield, calculation method, and fixed/variable status. Provide statements on member request. | GN 675 regs.72-74 | Version disclosures at opening/change and provide an auditable statement-request workflow. |
| Consumer terms and charges | Use plain agreement language and English or Kiswahili by consumer preference; disclose all fees and charges before each transaction. Covered providers must use reducing-balance loan interest. New or increased fees require prior written BOT approval. | BOT FCP Regulations as amended by GN 298/2025 regs.2, 13(4), 15, 23, 25; GN 675 reg.81 | Capture language preference, disclosure version/time, reducing-balance calculation, fee approval and effective date. Confirm target provider scope and interaction between BOT approval and GN 675 reg.36 internal rate/fee authority. |
| Related-party lending and early repayment | Apply connected-party approval, recusal, equal-terms and aggregate exposure controls. Permit full/partial repayment on a business day without penalty; full prepayment removes interest for the remaining maturity period under the original Tier 3 rule. | GN 675 regs.35-37 | Capture related-party status, recusal and limits; calculate payoff from approved accrued terms, excluding future-term interest. Verify amendments and formula/rounding policy. |
| Complaints and recovery | Maintain a complaint process with at least three suitable submission channels, a dedicated officer, immediate acknowledgement and unique tracking number, accessible bilingual public information, no complaint-handling fee, toll-free telephone channels, impartial investigation, regular updates, written decisions and five-year records. Remain responsible for agent complaints. Separately, follow GN 675 recovery notice, conduct, disclosed-cost and registered-collector controls. | GN 675 regs.77, 79; BOT FCP Complaints Guidelines 2025 cls.3, 8–13, 17–24 | Store channel, received/acknowledged times, reference, owner, SLA, investigation, updates, outcome/redress, appeal notice, correspondence and evidence. Make statutory SLA configurable until the applicable First Schedule category is confirmed. Keep complaint and collection cases distinct. |

The 2025 BOT First Schedule lists a 14-day resolution period for “credit facilities” under “Banking products.” It does not label a separate SACCOS/microfinance category. The 2025 BOT complaint guidelines require providers to use the statutory resolution timeframe and document any permitted delay; they do not independently resolve which First Schedule category applies to Tier 3 SACCOS. Keep the deadline configurable until written confirmation under `LQ-011`; do not hard-code the Banking products category without that determination.

The targeted GN 675 text search did not locate a cooling-off provision. GN 496 of 2014 contains a three-business-day cooling-off rule, but whether that rule remains operative for a Tier 3 SACCOS alongside GN 675 is unresolved under `LQ-031`. Do not add a disbursement hold on that basis until the competent authority or counsel confirms applicability.

### TCDC cybersecurity workflow requirements

Authoritative source: TCDC Cybersecurity Guideline for SACCOS No. 1 of 2024.

| Requirement | Source | Evidence status |
|---|---|---|
| Self-assessments within 90 days and annually by 31 December. | TCDC cybersecurity guideline, section 1.3 | `PARTIALLY VERIFIED` |
| Reporting to BOT within 48 hours after detection of an incident. | TCDC cybersecurity guideline, section 5.5.4 | `PARTIALLY VERIFIED` |
| Reporting a successful attack to TCDC within two hours after verification. | TCDC cybersecurity guideline, section 5.5.8 | `PARTIALLY VERIFIED` |
| Reporting to TCDC within four working days after a successful attack. | TCDC cybersecurity guideline, section 5.5.8 | `PARTIALLY VERIFIED` |
| Appendix A contains an incident reporting form. | TCDC cybersecurity guideline, Appendix A | `PARTIALLY VERIFIED` |

## Current AIMSCams Enterprise implementation behavior

Current code reviewed read-only:

- `backend/Access/LoanScheduleCalculator.cs`
- `backend/Transactions/TransactionPostingService.cs`
- `backend/Seeding/ConfigurationSeeder.cs`
- `backend/Seeding/ConfigurationSeedData.cs`

Observed behavior:

- Loan schedules are calculated deterministically from approved product terms.
- Weekly schedules use a specific equal-installment reducing-balance method.
- Repayment allocation requires an explicit repayment strategy string.
- Transactions are created as drafts, submitted, then posted by a different authorized checker.
- Posting writes a journal and updates ledger balances in one transaction boundary.
- Idempotency keys and source references are enforced.
- Every posting line must use an active ledger from the approved chart of accounts.
- Debit and credit amounts must balance.
- Branch scope is enforced before transaction creation.
- Audit events are recorded for transaction creation and posting.
- Configuration seeding is idempotent and never updates existing values.

This is implementation behavior. It does not establish that the current workflows match regulatory or operational requirements.

## Frappe Lending reference workflow behavior

Reference repository: [frappe/lending](https://github.com/frappe/lending), `develop` branch, commit `67acadbd87ec437ffdfd9d150651c66306644c5d`.

Reference behavior observed:

- Loan products include accounting accounts, charges, and collection offset sequences.
- Loan repayment schedules support multiple frequencies and restructures.
- Loan repayments support many repayment types, including normal repayment, advance payment, prepayment, settlement, waiver, adjustment, and write-off-related flows.
- Repayment allocation derives amounts from loan demands and configurable collection offset sequences.
- Interest accrual supports multiple day-count conventions.
- Disbursement and accrual code construct ledger entries from selected accounts.
- Repayment processing includes value dates, backdated detection, accrual reversal, demand reversal, repost processing, and cancellation handling.
- Upstream tests include partial EMI advance payment and additional-interest demand allocation.

This is reference-system behavior only. It is not Tanzanian law, AIMSCams policy, or an implementation requirement.

## Role and permission matrix

No role and permission matrix is included yet.

The following must be defined from verified requirements and approved institution policy:

- User roles.
- Module permissions.
- Branch access.
- Approval limits.
- Maker-checker separation.
- Role-based access to reports.
- Role-based access to configuration.
- Role-based access to audit events.
- Role-based access to regulatory submissions.

## Workflow state transition matrix

No workflow state transition matrix is included yet.

The following workflows must be defined with verified states, transitions, actors, and side effects:

- Member registration and KYC.
- Group registration.
- Savings and share account opening.
- Loan application.
- Loan approval.
- Loan account creation.
- Disbursement.
- Repayment.
- Partial repayment.
- Penalty and fee assessment.
- Arrears and collections.
- Restructuring.
- Write-off.
- Recovery after write-off.
- Early settlement.
- Refund.
- Transaction reversal.
- Cash-to-bank transfer.
- Inter-branch transfer.
- Period close.
- Regulatory report submission.

## Unresolved UI and workflow items

1. The complete UI field set is not defined for every workflow. The minimum GN 675 loan application/agreement evidence above is extracted, but membership, savings, complaints, and current prescribed forms still need full review.
2. The role and permission matrix is not defined.
3. The full workflow state transition matrix is not defined. Loan application-to-agreement gates are partially specified above; operational transitions and reversals remain open.
4. The maker-checker rules for each workflow are not defined.
5. The notification rules for each workflow are not defined.
6. The cancellation and reversal behavior for each workflow is not defined.
7. The UI requirements from TCDC guidance are not fully extracted.
8. The Frappe Lending reference behavior must be compared against AIMSCams requirements without copying its implementation.
