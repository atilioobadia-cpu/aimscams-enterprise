# Phase 1/2 Source Verification Addendum — GN 675

**Checked:** 4 December 2026 (Africa/Nairobi). Research-only; no product, database, configuration, or financial transaction changes.

## Official document inspected

- **Document:** Microfinance (Savings and Credit Cooperative Societies) Regulations, 2019, GN 675.
- **Publisher/source:** Bank of Tanzania official PDF: <https://www.bot.go.tz/Publications/Acts,%20Regulations,%20Circulars,%20Guidelines/Regulations/en/2020031803513151.pdf>
- **Gazette instrument date:** 13 September 2019.
- **Scope:** Regulation 2 says it applies to Tier 3 microfinance service providers.
- **Review boundary:** Original official instrument text was opened and searched/read. This is not proof that no subsequent amendment, circular, or delegated direction modifies it. Exact current delegated authority and report templates are still open.

## Provisions directly inspected

| Regulation | Directly observed text | Safe conclusion | Still open |
|---|---|---|---|
| 18 | Category A starts/maintains TZS 10m core capital; Category B TZS 200m. Core capital ≥8% total assets; institutional capital ≥6%; net institutional capital ≥6%. Regulator may set higher levels in specified risk conditions. | The original regulation states these category-specific minima/ratios. | Definitions and calculations for capital components; later amendments; current category/license of target entity. |
| 39 | Delinquency includes short-paid installment, one missed contractual installment, >30-day missed interest/principal, or one-off loan not fully paid within 30 days after due date. Interest-only miss makes full one-off principal delinquent. Defaulting member cannot receive new loan until existing loan paid. | This is a statutory SACCOS delinquency rule in the original text. | Meaning of `regularized` in related rules; amendment/currentness; implementation behavior. |
| 40 | Classification bands: 0–30 current; 31–90 especially mentioned; 91–180 substandard; 181–365 doubtful; >365 loss. Minimum provision table: 10%, 30%, 50%, 100% for the four non-current bands. | Original GN 675 establishes these DPD classes and minimum percentages. | Provision base, collateral/guarantee adjustments, current directions, journal mapping, and reconciliation. Do not call this a general PAR formula. |
| 41 | Suspend interest accrual at 90 delinquent days; reverse accrued but uncollected interest to suspense; restore after borrower regularizes. | Original text establishes SACCOS non-accrual/suspense treatment. | Precise cure/regularization test, date boundary, currentness, and detailed GL entries. |
| 42 | Restructure subject to policy, at most once; no better classification until four consecutive installments are fully and timely paid; report separately on statement of financial position. | Original text establishes those constraints. | Currentness; the institution's approved lending policy; detailed accounting presentation. |
| 43 | Write off when >1 year delinquent or specified uncollectible conditions apply; keep off-balance-sheet; continue collection; protect loan information confidentiality. | Original text establishes write-off conditions and continuing off-balance-sheet collection. | Currentness; precise accounting entries and any later directives. |
| 46–48 | Liquid assets at least 15% of member deposits, savings, short-term borrowings and other short-term liabilities; single FI deposit ≤25% core capital unless authorized; external borrowing ≤25% total assets with approvals. | Original text establishes these liquidity/borrowing constraints. | Asset eligibility details, approval path, currentness, and any higher supervisory requirements. |
| 51–53 | Accounting/reporting FY Jan–Dec; audited accounts and audit report due within four months after year end; current audited financial statements displayed at principal place, branches and outlets throughout year. | Original text establishes calendar-year statutory reporting and annual account obligations. | Amendments, any current reporting directions, applicable cooperative accounting standard. |
| 67 | Periodic reports in format/frequency prescribed by BOT or delegated authority. | Exact form/frequency cannot be inferred from GN 675 alone. | Current TCDC/BOT format, frequency, deadline, submission channel, and operative delegation notice. |

## TCDC core-system guidance inspected

Official TCDC **Acquiring or Developing a Core Banking System for SACCOS Guidelines**, accounting and finance table around PDF page 17, was opened. It calls for a configurable COA with at least five levels, account code/name/nature, customization, accrual concept, automatic posting, reconciliation, GL/subledgers, and approval controls for journals. The inspected section references a TCDC default COA but does not contain the authoritative code list. Therefore no codes are inferred or added.

Official PDF: <https://www.ushirika.go.tz/uploads/ACQUIRING_OR_DEVELOPING_A_CORE_BANKING_SYSTEM_FOR_SACCOS_GUIDELINES.pdf>

## Other records updated

- `source-register.md`: records direct inspection and keeps post-2019 amendment/currentness questions open.
- `01_REGULATORY_FRAMEWORK.md`: adds SACCOS-only verified original-text requirements.
- `02_FINANCIAL_FORMULAS.md`: replaces the blanket unknown classification/provision statements with tier-scoped GN 675 facts and outstanding applicability caveats.
- `progress-tracker.md`: records the source verification milestone.

No current electronic regulatory form schema or due date has been inferred from these sources.

## Bounded amendment-catalogue check (4 December 2026)

- BOT's current regulations index lists the Microfinance Savings and Credit Cooperative Societies Regulations 2019 (GN 675); no later GN 675 amendment appeared in that index during this check: <https://www.bot.go.tz/Publications/Filter/38?lang=en>.
- OAG's revised Microfinance Act, Chapter 407 record (published 25 April 2025; proclaimed 23 April 2025) shows no amending legislation in the record: <https://oagmis.oag.go.tz/portal/revised-acts/revised/511>.
- The official Written Laws (Miscellaneous Amendments) (No. 2) Act, 2026 was inspected. Its parts amend land use planning, local government, national security, natural wealth, valuation, and wildlife laws; it does not amend the Microfinance Act: <https://oagmis.oag.go.tz/portal/acts/342/download>.
- This check narrows the currentness question but does not establish that no Gazette notice, BOT circular, TCDC delegated instruction, or other supervisory direction changes implementation. GN 675 is therefore still treated as verified original text with current operational directions pending.

## Personal Data Protection Act commencement-date evidence (4 December 2026)

- The official English Act hosted by the Ministry prints `[1st May, 2023]` and `[GN No. 326 of 2023]` immediately before the Act text: <https://www.mawasiliano.go.tz/uploads/documents/sw-1691158828-The%20Personal%20Data%20Protection%20Act%202022_English.pdf>.
- The PDPC historical page states that the Act came into force on 1 May 2023: <https://pdpc.go.tz/background-history/>. A Government answer in the Parliamentary record also states 1 May 2023: <https://polis.parliament.go.tz/questions/9676>.
- OAG MIS metadata labels 13 June 2023 as commencement, which is also the date on the official English translation publication record: <https://oagmis.oag.go.tz/portal/acts/237>.
- The 12 May 2023 Gazette index lists an erratum (GN 348) concerning typographical errors in the GN 326 commencement notice: <https://www.brela.go.tz/uploads/documents/sw-1684830559-Gazeti%20la%20Serikali-GAZETI%20LA%20TAREHE%2012%20MEI%202023.pdf>. The exact text of the subsidiary supplement containing GN 348 has not yet been obtained. Evidence therefore supports 1 May 2023 as the operative date, while the metadata mismatch and erratum text remain documented for final legal review.
