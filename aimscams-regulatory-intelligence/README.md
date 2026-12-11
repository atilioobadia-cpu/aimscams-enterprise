# AIMSCams regulatory intelligence

Status: research in progress. This package is not legal advice, an approved compliance specification, or authority to change the application, database, or live configuration.

Last updated: 2026-12-04

## Purpose

Build a source-backed, implementation-ready requirements package for AIMSCams across member management, savings, shares, lending, transactions, accounting, governance, security, and reporting.

The package separates legal duties from supervisory guidance, institution-approved policy, observed product behavior, reference-system behavior, and implementation evidence. It does not convert an unverified claim into a system rule.

## Read these documents first

| Document | Purpose |
|---|---|
| [09_AIMSCAMS_IMPLEMENTATION_BLUEPRINT.md](09_AIMSCAMS_IMPLEMENTATION_BLUEPRINT.md) | Implementation blueprint, requirement-to-module mapping, and unresolved items. |
| [08_LEGAL_CONFIRMATION_REGISTER.md](08_LEGAL_CONFIRMATION_REGISTER.md) | Legal and regulatory confirmation register and next confirmation work. |
| [07_GOLDEN_TEST_CATALOGUE.md](07_GOLDEN_TEST_CATALOGUE.md) | Golden test requirements, current test coverage, and unresolved test items. |
| [06_UI_AND_WORKFLOW_SPECIFICATION.md](06_UI_AND_WORKFLOW_SPECIFICATION.md) | UI and workflow requirements, current implementation behavior, and unresolved items. |
| [05_REPORTING_SPECIFICATION.md](05_REPORTING_SPECIFICATION.md) | Reporting requirements, current implementation behavior, and unresolved reporting items. |
| [04_ACCOUNTING_AND_GL_SPECIFICATION.md](04_ACCOUNTING_AND_GL_SPECIFICATION.md) | Accounting framework, current implementation behavior, COA and journal gaps, reconciliation. |
| [03_REGULATORY_FORMS_REGISTER.md](03_REGULATORY_FORMS_REGISTER.md) | Regulatory forms, reporting evidence, unavailable templates, and next forms work. |
| [02_FINANCIAL_FORMULAS.md](02_FINANCIAL_FORMULAS.md) | Financial formulas, current implementation behavior, boundaries, and unresolved items. |
| [01_REGULATORY_FRAMEWORK.md](01_REGULATORY_FRAMEWORK.md) | Regulatory framework, applicability matrix, conflicts, and next regulatory work. |
| [Research method](research-method.md) | Evidence classes, source hierarchy, and claim requirements. |
| [Source register](source-register.md) | Official sources located so far and their verification limits. |
| [GN 675 lending workflow verification](evidence/source-verification/phase1-gn675-lending-workflow.md) | Primary-source extract for SACCOS loan applications, approvals, security, agreements, servicing disclosures, complaints, and recovery. |
| [BOT consumer-protection amendment verification](evidence/source-verification/phase1-bot-fcp-amendment-2025.md) | Primary-source extract for GN 298/2025, reducing-balance interest, fee approvals, disclosures, language and complaint timeline scope. |
| [BOT complaint guidelines verification](evidence/source-verification/phase1-bot-complaint-guidelines-2025.md) | Primary-source extract for complaint access, channels, tracking, investigation, resolution, retention, and regulator response controls. |
| [Frappe Lending reference review](frappe-lending-reference.md) | Read-only reference-system findings, pinned to a source commit. |
| [Progress tracker](progress-tracker.md) | Work completed, unresolved items, and the next research steps. |
| [Owner decisions](owner-decisions.md) | Owner-approved jurisdiction, COA source, and product-policy direction, with boundaries. |
| [Phase 4 execution report](PHASE4_EXECUTION_REPORT.md) | Gap closure, independent verification, 12 acceptance scenarios, and corrections to Phase 3 counts. |
| [Production deployment readiness](PRODUCTION_DEPLOYMENT_READINESS.md) | Final go / conditional-go / no-go decision, blocking issues, pilot conditions, rollback plan, sign-off. |
| [Security verification report](SECURITY_VERIFICATION_REPORT.md) | Authentication, authorization, isolation, maker-checker, idempotency, atomicity, audit, and reconciliation controls. |
| [Backup and restore evidence](BACKUP_RESTORE_EVIDENCE.md) | Verified backups, retention, monitoring, restore rehearsal, and table-level parity. |
| [Savings posting acceptance](SAVINGS_POSTING_ACCEPTANCE.md) | Nine savings deposit/withdrawal/reversal tests and the enforced posting contract. |
| [Accrual posting acceptance](ACCRUAL_POSTING_ACCEPTANCE.md) | Manual accrual path, automated-run GL gap, scheduler state, and closure conditions. |
| [Regulatory return validation](REGULATORY_RETURN_VALIDATION.md) | Re-search results for penalties, overpayment, restructuring, and TCDC forms; nothing invented. |
| [Current implementation audit](10_CURRENT_IMPLEMENTATION_AUDIT.md) | Static code and test-source mapping, known operational/dashboard gaps, and evidence limits. |
| [Report query catalogue](report-query-catalogue.md) | Bounded source and query inventory; not an approved formula/report specification. |
| [Reconciliation rules](reconciliation-rules.md) | Evidence-backed minimum control assertions; numeric tolerances and accounting mappings remain open. |
| [Jurisdiction and tier audit](evidence/source-verification/phase1-jurisdiction-tier-audit.md) | Official source inventory for Mainland tiers and Zanzibar tiers, with applicability limits. |
| [TCDC forms status](evidence/source-verification/phase1-tcdc-forms-status.md) | Current listings, accessible historical material, and exact form/deadline blockers. |

## Existing starting documents

These documents are preliminary inputs. Their presence does not establish that a rule, formula, report, or legal interpretation is complete or current.

- [`docs/aimscams-full-system-specification.md`](../docs/aimscams-full-system-specification.md)
- [`docs/aimscams-exact-requirements-and-report-mapping.md`](../docs/aimscams-exact-requirements-and-report-mapping.md)
- [`docs/mfi-saccos-requirements-research.md`](../docs/mfi-saccos-requirements-research.md)
- [`regulatory-profile-design.md`](../regulatory-profile-design.md)
- Read-only original-system intelligence: `C:\Users\atili\aimscams-source\docs\cams-intelligence\`
- Existing implementation and gap records: `docs/replication/`

## Safety and scope

- Research is read-only. Do not change application code, schemas, databases, live settings, or production systems.
- Do not commit, push, merge, or deploy as part of this research.
- Do not invent rates, schedules, rounding, accounting mappings, report deadlines, or regulatory requirements.
- Keep Mainland Tanzania and Zanzibar separate. Keep SACCOS, Tier 1, Tier 2, Tier 4, banks, and payment providers separate until applicability is evidenced.
- Treat Frappe Lending as a reference implementation, not as AIMSCams requirements or Tanzanian law.
- Treat existing COA values and mappings as management-approved configuration. Do not recreate, replace, or infer them. Record gaps in source evidence and integration behavior without changing the chart.
- Use synthetic examples only. Mark legal interpretations and institution-specific decisions for review.

## Package completion

Owner decisions now settle Mainland jurisdiction, the existing AIMSCams COA as authoritative, and product settings as the source for product-specific terms. They do not establish the institution's legal tier/licence, supply missing runtime product values, select an accounting framework or auditor-approved journal/tolerance policy, or provide current controlled TCDC forms. See [owner decisions](owner-decisions.md), [progress tracker](progress-tracker.md), and [08_LEGAL_CONFIRMATION_REGISTER.md](08_LEGAL_CONFIRMATION_REGISTER.md). Static source inspection is not runtime or UI verification.

