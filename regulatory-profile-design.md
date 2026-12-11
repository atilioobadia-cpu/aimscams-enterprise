# Regulatory profiles: design and source review

Status: architecture direction accepted by the user; implementation contracts
and regulatory requirements remain subject to review. This is a preliminary
source review, not legal advice or an approved regulatory specification. Checked
2026-11-14. No percentages,
thresholds, deadlines or regulatory profiles are enabled by this document.
Management and Finance must approve the applicable rules for each licensed
institution before implementation and use; qualified regulatory review must
verify the current law, amendments, licences and regulator instructions.

## Objective and isolation

CAMS should support microfinance institutions, savings and credit cooperatives,
and commercial lending companies without assuming they share a licence or
regulator. Continue the existing design of a separate installation and database
per institution; configurable profiles are not an authorization to combine
institutions in one shared database.

Select applicable obligations from the actual jurisdiction, licence, regulator,
institution, products and reporting period, not the institution's name alone.
An institution can be subject to more than one applicable rule set. Mainland
Tanzania and Zanzibar require separate applicability checks.

## Proposed architecture

1. The loan engine records approved schedules, transactions, outstanding
   components and the evidence needed to reconstruct balances as of a date.
   It does not embed regulatory thresholds or reporting formulas.
2. An arrears evaluator applies an approved, effective-dated policy to those
   facts. Separate contractual overdue status from regulatory classification;
   do not assume an operational grace period changes a legal deadline.
3. A regulatory profile contains licence and jurisdiction applicability,
   effective dates, source references, arrears definitions, classification
   boundaries, provisioning bases and rates, and reporting obligations. Store
   validated structured rules, not administrator-supplied executable code.
4. Provisioning calculates a traceable assessment from a dated loan snapshot
   and the approved applicable profile. A separate authorized posting process
   reconciles any provision adjustment to the ledger.
5. Reporting generates period-specific returns from traceable snapshots and
   approved templates. Each output records its source data cutoff, profile and
   template versions, preparer, approval and generation time. Preserve
   submitted versions and produce corrections through an auditable process.

Profile versions follow draft, independent review, approval and activation.
Record authors, approvers, reasons, authoritative sources and effective dates.
The requester cannot approve their own request. Prevent unauthorized or
overlapping effective versions for the same obligation and scope. Fail closed
and flag missing or conflicting rules rather than inventing defaults. Keep
previous versions and distinguish effective date from recording date, so
historical reports can be reproduced and later corrections traced.

Authorized administrators may prepare configuration within explicitly granted
permissions and branch or institution scope; a separate authorized reviewer
approves it. Configuration must not bypass mandatory legal requirements.
Overrides and exceptional classifications require recorded justification,
separate approval where applicable, and an audit trail. Retention, locked-period
handling and report corrections require approved policies.

## Proposed boundaries and contracts

These contracts describe the planned design; they are not implemented APIs.

| Capability | Input | Output and boundary |
| --- | --- | --- |
| Profile administration | Institution and licence scope, obligation, source evidence, structured rule draft and effective interval | Immutable submitted version; an independently authorized approval records the approver and evidence. No activation without verified applicability. |
| Profile selection | Institution, jurisdiction, licence, obligation, product where relevant, business date and knowledge cutoff | Exactly one approved version for that obligation and scope, or a missing/conflicting-rule error. Different obligations can select different applicable versions. |
| Arrears evaluation | Loan facts as of a business date, schedule version, payments and selected approved rules | Component-level overdue amounts, delinquency classification where approved, calculation provenance and rule version. No ledger writes. |
| Provision assessment | Dated loan and classification facts, approved provisioning rules and prior posted provision | Calculated assessment and proposed adjustment, with source and rule versions. The separate posting workflow requires authorization and reconciliation. |
| Return generation | Institution, report type, reporting period, data and knowledge cutoff, approved profile and template | A versioned draft with line-level provenance, reconciliation results and validation errors; an authorized approval controls finalization. |

Monetary outputs stay in integer minor units. Calculation precision, rounding
and correction policy must be explicitly approved for the applicable rule.
Approval or activation cannot itself grant data access or override mandatory
regulatory requirements.

## Implementation sequence and release gate

1. Define the data ownership, permission matrix and version-selection contract
   with synthetic examples. Keep missing, ambiguous and unapproved profiles
   unavailable to calculation and report-generation workflows.
2. Build and test generic profile drafting, review and audit facilities without
   embedding an institution-specific rule set or connecting to production.
3. For each institution, verify the licence and current authoritative
   requirements, including templates, definitions and deadlines. Obtain
   Management and Finance approval and qualified regulatory review.
4. Only after that approval, implement the applicable calculations and reports
   against approved synthetic examples and reconciliation tests. Activate only
   the verified profile for its authorized institution and effective period.
5. Require separate production deployment and activation approval; retain a
   rollback and correction procedure that preserves previously issued reports.

Profile administration, authenticated permissions, persistent version and audit
storage, database isolation enforcement, calculation and reporting workflows,
and production activation controls have not been implemented. No regulatory
profile can be activated through the current application.

## Primary sources for validation

The following are identified starting points, not a determination of the current
law applicable to a particular institution. Verify current commencement,
amendments, replacements and licence conditions directly with the regulator.

| Source | Relevance | Status and review needed |
| --- | --- | --- |
| [Bank of Tanzania, Microfinance Act 2018, section 5](https://www.bot.go.tz/Publications/Acts,%20Regulations,%20Circulars,%20Guidelines/Acts/en/202002130644421418.pdf) | Identifies different microfinance tiers, including non-deposit-taking providers and SACCOS. | Identify the institution's actual licence, jurisdiction, products and applicable amendments. |
| [Bank of Tanzania, non-deposit-taking microfinance regulations 2019, regulations 44–45](https://www.bot.go.tz/Publications/Acts,%20Regulations,%20Circulars,%20Guidelines/Regulations/en/2020021122490967551.pdf) | Published Tier 2 source contains past-due, classification and provisioning rules, with distinct treatment for housing microfinance. | Verify current legal status and all later amendments. Do not install its figures as an approved profile. A [2024 text in the bank's feedback area](https://www.bot.go.tz/webdocs/Feedback/en/2024011012392161.pdf) must not be assumed to be enacted law. |
| [TCDC, SACCOS regulations 2019, regulations 39–43](https://www.ushirika.go.tz/uploads/MICROFINANCE_REGULATION.pdf) | Published Tier 3 source addresses delinquency, loan classification, provisions, interest accrual and restructuring. | Verify current applicability and amendments, including the effect on the proposed interest and restructuring rules. |
| [TCDC core SACCOS system guidelines](https://www.ushirika.go.tz/uploads/ACQUIRING_OR_DEVELOPING_A_CORE_BANKING_SYSTEM_FOR_SACCOS_GUIDELINES.pdf) | Describes system capabilities for delinquency, loan classification, provisions, audit trails and reporting. | Verify applicable edition, status and implementation requirements for the specific SACCOS. |
| [Zanzibar SACCOS regulations 2025](https://www.bot.go.tz/Publications/Acts,%20Regulations,%20Circulars,%20Guidelines/Regulations/en/2026041308532140.pdf) | Published source describes Tier 3 SACCOS requirements in Zanzibar, distinct from mainland instruments. | Confirm applicability, commencement and subsequent amendments with the competent authority. |
| [Bank of Tanzania regulations index](https://www.bot.go.tz/BankSupervision/Regulations?lang=en) | Starting point for banking, financial-institution and microfinance rules. | Identify the actual licence and binding risk-asset, return and circular requirements for each institution. |

The [TCDC supervision manual](https://www.ushirika.go.tz/uploads/SACCO_SUPERVISION_HANDBOOK_2024.pdf)
contains inconsistent loss-category day boundaries in different passages.
Do not resolve that discrepancy by guessing; check the governing instrument,
amendments and regulator guidance.

## Approval and verification before implementation

- Obtain the licence, jurisdiction, regulator and authoritative, current
  instruments for each target institution and applicable reporting period.
- Record exact classification thresholds, calculation bases, required returns,
  formats, deadlines and mandatory restrictions from verified sources.
- Have Management, Finance and regulatory/compliance reviewers approve each
  profile and signed-off synthetic worked examples.
- Test grace-period and day-boundary cases, partial payments, restructuring,
  late entries, source corrections, historical profile versions and year-end
  reporting against those examples.
- Reconcile provision calculations and postings with the ledger; verify report
  line items and totals against authoritative data before submission.
- Define role permissions, review authority, audit retention, period locks,
  correction and recovery procedures before enabling the workflow.

No applicable institution-specific rules, mandatory percentages or reporting
deadlines have been approved in this project. No claims of regulatory compliance
follow from this design.
