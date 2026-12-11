# Progress tracker

Status: owner decision record updated; remaining evidence gates are enumerated below.

Last updated: 2026-12-04

## Current checkpoint

| Item | Status |
|---|---|
| Research scope | Full CAMS: members, savings, shares, lending, transactions, accounting, governance, security, and reports. |
| Research boundary | Read-only. No application, schema, database, or live configuration changes. No commit, push, merge, or deployment. |
| Existing specification documents | Inspected as preliminary inputs. They contain unverified rules and are not treated as complete requirements. |
| Original AIMSCams corpus | Its documentation index and regulatory inventory were inspected read-only. The regulatory section remains a pending evidence area in that corpus. |
| Official source discovery | Initial source register created. Multiple official Mainland, Zanzibar, TCDC, BOT, PDPC, FIU, OAG, and TRA sources were located. Direct source inspection now includes the revised Cap.407 PDF, original GN 675 provisions, and TCDC core-system accounting section. |
| Jurisdiction | Mainland Tanzania confirmed by the owner on 2026-12-04. Zanzibar is out of the institution baseline. |
| Institution legal tier/licence | The existing AIMSCams full-system specification names Tier 3 SACCOS as the primary product target, but actual operator licence/tier and delegated supervisor are not evidenced. Use Tier 3 as a labeled design target only; confirm actual licence before production compliance decisions. |
| COA | Owner confirms the COA already implemented in AIMSCams is authoritative. Preserve it and use its active ledgers per transaction. The accounting framework, event accounting directions, and reconciliation tolerances remain open. |
| Product terms | Owner approves product-specific settings as the authority for interest basis, schedule, charges, allocation and servicing rules, plus the listed arrears/provision/settlement/restructure/write-off/recovery behavior. The application must not invent missing values; unsupported operations remain blocked until configured and implemented. |
| Exact formulas and rounding | Midpoint ties away from zero approved for the discussed four-week test loan. Product terms otherwise come from each product's saved settings. The code's current weekly calculator is not automatically the approved formula for every product. |
| TCDC and BOT templates | Partially located. Current forms, versions, exact fields, and submission instructions need source-level extraction. |
| COA and accounting mappings | Management has confirmed the existing chart as authoritative. Do not recreate or replace it. Per-transaction active-ledger selection is approved. Framework and auditor-approved transaction treatment/reconciliation tolerances remain open. |
| Frappe Lending source review | Reference comparison completed against official v16.8.4 release notes and the official `version-16` branch. Exact tag source was inaccessible; branch-level code observations are labeled as potentially lagging the release. This is comparative evidence, not an AIMSCams requirement. |
| Golden test cases | Catalogue and current test-source inventory reviewed statically. No tests were executed. The approved synthetic four-week case may be used as a test fixture; product-specific golden results still require stored product terms and approved accounting treatment. |
| Legal and policy questions | Open. Record them in the relevant requirement package and do not resolve by assumption. |

## Findings that require correction or qualification

The preliminary documents include several claims that need source review before use:

- Category A quarterly and Category B monthly reporting frequencies are not established by the current evidence. The 2024 TCDC handbook says Appendix 6 forms may be submitted monthly or quarterly as TCDC specifies. An older 2017 manual contains frequencies and deadlines, but current applicability is unverified.
- The original GN 675 loan-classification thresholds and minimum provisioning rates have now been checked directly in the official BOT PDF (regs.39-43). They are verified as text of the 2019 instrument; amendment/currentness review and the provision base remain open. Do not merge those parameters across tiers or jurisdictions.
- TCDC Form 16-20 labels and periodic questionnaire fields need exact current source documents and field-by-field extraction. OCR or search excerpts are not enough to freeze a schema.
- Statements that annual reports, tax forms, complaints forms, or other reports apply to every category need instrument, provision, scope, frequency, and current-template evidence.
- The existence of an official Tier 2 draft or proposed text under a BOT feedback path does not establish enactment. The Gazette and commencement evidence remain open.
- Mainland Tier 1, Tier 2, and Tier 3 reporting rules come from separate instruments. The Tier 1 regulation 67 heading and text differ. Confirm its controlling interpretation before specifying return frequency.
- The 2024 TCDC cybersecurity guideline gives distinct reporting recipients, triggers, and clocks for BOT and TCDC. Do not compress these into one generic incident deadline.
- The source inventory now includes the 2024 amendment to the Mainland personal-data regulations and the Mainland Finance Act 2026. Current Zanzibar tax treatment remains a separate legal question.
- BOT's 2026 Zanzibar Tier 2 licensing notice sets a deadline for existing providers. Applicability depends on institution status and should be checked against later notices.
- The source inventory now includes official Mainland financial consumer protection, payment-system, and credit-reference sources. Their applicability to a given SACCOS remains unresolved.
- Personal Data Protection Act commencement is evidenced as 2023-05-01 by the official English text, PDPC history, and a Government statement in Parliament. OAG MIS metadata labels 2023-06-13 as commencement; the Gazette index lists a GN 348 erratum whose exact text remains to be retrieved. Preserve this metadata discrepancy; current operational obligations remain open.
- The Cooperative Societies Act, Cap. 211, amendment in Act No. 1 of 2025 was directly inspected. OAG MIS records commencement on 2025-03-14. Its effects include cooperative structure/affiliation, society-formation minima, registration decisions, audit oversight, and distinct cooperative-bank provisions. The OAG R.E. 2023 text does not consolidate this amendment and has blank amendment metadata; TCDC’s consolidated Swahili PDF is listed but its download was inaccessible in this browser pass. Current subsidiary regulations and circulars remain to be reviewed.
- Cooperative-law scope review found GN 272 of 2015 expressly excludes cooperative financial institutions unless otherwise provided by their own regulations. GN 496 of 2014 claims broad SACCOS scope and overlaps GN 675 of 2019 on investment controls; current legal effect of GN 496 for Tier 3 is unresolved and recorded as LQ-031. TCDC’s 2024 request for comments on proposed changes to GN 272 does not by itself establish an enacted amendment.
- GN 675 regs.28-37, 72-79 and 84 have been extracted into a dedicated lending-workflow evidence note. It records prescribed application particulars, committee/security decision, written agreement and itemized schedule, refusal reasons within seven days, account disclosures, complaint/recovery controls, and credit-data consent. GN 496 reg.120 creates an unresolved three-business-day cooling-off question; do not infer a disbursement hold until current applicability is confirmed.
- BOT GN 298/2025 was directly inspected and added as a separate evidence note. It revises FCP scope, requires reducing-balance interest for covered providers, consumer-language agreements, prior fee disclosure, and prior written approval for new/increased fees. It lists 14 days for “credit facilities” under “Banking products”; whether that deadline classification applies to Tier 3 SACCOS and how fee approval interacts with GN 675 reg.36 remain under LQ-011.
- BOT's 2025 Guidelines for Handling Financial Consumer Complaints were inspected from the official PDF and added as a separate evidence note. Relevant controls include at least three channels, free/toll-free complaint access, immediate acknowledgement and traceable reference, bilingual notice, impartial handling, written decisions, agent accountability, five-year records, and ten-day responses to BOT notices. Tier 3 applicability and the base resolution deadline remain bounded by LQ-011.
- Current TCDC publications index lists a 2024 Sacco Supervision Handbook and a separate off-site supervision manual, but their linked PDFs could not be retrieved in this research environment. The accessible legacy handbook is not accepted as proof of current forms or deadlines. TCDC's 2025 annual performance report contains an annual snapshot/questionnaire (Appendix C), not a substitute for a prescribed template or filing calendar. See `evidence/source-verification/phase1-tcdc-forms-status.md`.
- A separate, read-only legal inventory now documents Mainland Tier 1–4 and Zanzibar Tier 2–4 sources. It does not resolve the target institution's licence/jurisdiction, Zanzibar Act commencement notice, full Mainland GN 887/888 delegation powers, or every later Gazette amendment. See `evidence/source-verification/phase1-jurisdiction-tier-audit.md` and LQ register.
- A current-checkout implementation audit replaces stale assumptions about loan-account linkage and schedule persistence. Source now includes linked loan posting, persisted weekly installments and repayment allocation; it still explicitly blocks unsupported charges/arrears and leaves several dashboard measures unavailable. See `10_CURRENT_IMPLEMENTATION_AUDIT.md`. This is static evidence, not runtime verification.

## Research packages

| Package | Status | Completion evidence |
|---|---|---|
| Source register and methodology | Substantially inventoried; bounded | Official sources and evidence notes are linked. This is not an exhaustive Gazette/currentness opinion; unavailable or ambiguous authorities remain explicitly open. |
| Regulatory framework | Research pass complete; applicability gate open | Separate Mainland/Zanzibar and tier inventory is recorded in `01_REGULATORY_FRAMEWORK.md`; counsel/regulator must confirm target scope and unresolved provisions. |
| Financial formulas | Static behavior mapped; policy gate open | Code behavior and legal reducing-balance boundary are recorded. Day-count, schedule conventions, settlement, allocation, charges and provisions remain unresolved. |
| Regulatory forms | Partial, blocked by current templates | GN 675 and TCDC source references are recorded, but current TCDC 2024 handbook/off-site templates and authoritative filing dates were inaccessible. |
| Accounting and GL | Partial, blocked by approved accounting evidence | Current software posting shape is documented separately from approved statutory/auditor mapping. COA account values and mappings are not invented. |
| Reporting specification | Partial, current gaps enumerated | Static source identifies current dashboard/report gaps; canonical formulas, definitions and reporting packages need decisions and source data. |
| UI and workflow | Static route/workflow evidence partial | Existing source flows are identified. Legal required fields, complete permissions and browser/runtime state are not claimed verified. |
| Implementation blueprint | Static audit available; not implementation-ready | See `09_AIMSCAMS_IMPLEMENTATION_BLUEPRINT.md`, `10_CURRENT_IMPLEMENTATION_AUDIT.md`, and bounded traceability data. |
| Frappe Lending comparison | Reference pass complete, source caveat | See `frappe-lending-reference.md`; exact release-tag source could not be fetched; branch-level code may lag. |
| Golden tests | Source inventory complete; golden gate open | Existing test files were inspected, not executed. Golden cases requiring unresolved product/legal/accounting choices remain blocked. |
| Legal confirmation | Open | Questions are tracked in `08_LEGAL_CONFIRMATION_REGISTER.md`; legal decisions are outside static repository research. |

## Newly verified source evidence

- Original GN 675 provisions 18, 28-43, 46-48, 51-53, 67, 72-79, and 81-84 have been opened/searched and inspected directly in the BOT-hosted PDF across source passes. See `evidence/source-verification/phase1-gn675-verification.md` and `evidence/source-verification/phase1-gn675-lending-workflow.md`. Original text is verified; amendments, delegated directions, form versions, and institution-specific applicability remain open.
- GN 675 regs.35-37 additionally cover related-party approval/recusal and exposure, Board interest/fee/penalty authority, and no-penalty early repayment with no future-term interest after full prepayment. Formula boundaries and currentness are recorded in `02_FINANCIAL_FORMULAS.md` and LQ-016/LQ-022.
- TCDC core-system guidance accounting section around PDF page 17 is inspected; it supports at-least-five-level configurable COA/system capabilities but does not supply the referenced COA code table.
- Current amendments, delegated authority instrument, TCDC return schemas/deadlines, and provision base remain open.
- All requested core machine-readable files were found in `data/`; none is absent. The current bounded files include 11 traceability rows, 25 role-matrix rows covering 17 role names (effective non-bootstrap grants remain database-dependent), three golden-test catalogue rows including one owner-approved synthetic fixture, and a COA-reference template that is not populated from live institution rows. The owner has confirmed the existing COA is authoritative; the runtime chart has not been read. Other policy/form/workflow files remain skeletal. These files still do not satisfy the full master brief; counts and limitations are recorded in `10_CURRENT_IMPLEMENTATION_AUDIT.md` and the README.
- Owner decisions are recorded in `owner-decisions.md`: Mainland jurisdiction, existing COA as authoritative, product configuration as the terms source, per-transaction ledger choice, and half-away-from-zero rounding for the four-week test loan. The exact legal tier/licence remains unconfirmed.
- Two requested operational specifications were missing and have now been added as explicitly bounded drafts: `report-query-catalogue.md` and `reconciliation-rules.md`. They do not invent formulas or tolerances.

## Next actions

1. Obtain the TCDC 2024 handbook and off-site supervision manual (or written TCDC extracts/confirmation) to close exact current form fields and schedules. Current listing is verified; the PDFs were not accessible here.
2. Obtain the exact Mainland licence/tier/class, deposit-taking scope, and delegated supervisor. Mainland jurisdiction is confirmed; the applicable rule set still cannot be selected without the institution's legal category.
3. Ask qualified counsel/BOT/TCDC to resolve open legal questions, including GN 496/GN 675 overlap, Zanzibar commencement notice, delegation powers, GN 675 currentness, fee approval, and complaint SLA category.
4. Obtain Finance/auditor-approved accounting framework, journal treatment, reconciliation procedure and tolerances. The existing COA itself is confirmed authoritative and must be preserved.
5. Read the saved product terms for each product. Owner has approved using those settings; record missing values and do not enable operations the current service cannot safely process.
6. Use the static implementation audit to replace remaining generic/stale matrix rows with verified service/entity/endpoint/UI/test mappings; preserve `UNKNOWN` where source does not establish behavior.
7. After the above inputs are resolved, independently calculate golden datasets and perform an authorized test/runtime/browser verification phase. This package did not run tests or inspect live records.

## Completion rule

Do not mark a claim or package complete because a document exists. This research pass is complete only for source discovery, bounded legal inventory, Frappe reference comparison, and static code-gap discovery. The package is **not implementation-ready** until the legal, institution, accounting, product, template, and golden-data gates above are closed. Do not mark unavailable dashboards as working zeros or treat source inspection as runtime verification.



## Phase 4 execution status (2026-12-05)

This section supersedes the "did not run tests or inspect live records" limitation for the items below. Phase 4 executed the suite and the backup/restore drill against the development environment.

| Area | Status | Evidence |
|---|---|---|
| Backend suite | 292 passed, 0 failed (283 Phase 3 + 9 savings) | PHASE4_EXECUTION_REPORT.md §2 |
| Frontend lint/build | Lint clean (255 files); build succeeded | PHASE4_EXECUTION_REPORT.md §2 |
| Savings posting | Implemented and verified | SAVINGS_POSTING_ACCEPTANCE.md |
| Accrual | Manual path only; automated GL posting blocked | ACCRUAL_POSTING_ACCEPTANCE.md |
| Security controls | Verified at application layer; deployment-level gaps named | SECURITY_VERIFICATION_REPORT.md |
| Backup/restore | Verified backup, isolated restore, 61/61 table parity | BACKUP_RESTORE_EVIDENCE.md |
| Regulatory returns | Re-searched; templates and calendar still unavailable | REGULATORY_RETURN_VALIDATION.md |
| Deployment decision | Conditional go for controlled pilot; no-go unrestricted | PRODUCTION_DEPLOYMENT_READINESS.md |

Remaining open actions are the blockers P4-01 to P4-09, SEC-01 to SEC-09, and BR-01 to BR-07 with the owners and closure conditions stated in the reports above.