# Finance configuration and `IMPORTED` evidence — 2026-11-28

This record preserves the read-only discovery for A-04 Finance configuration,
A-06 journal and ledger behavior, and every local or source-referenced meaning of
`IMPORTED`. It does not create Finance policy, select production values, or
change acceptance. Final acceptance remains `FAIL for final acceptance` and
production acceptance remains `NO-GO`.

## Scope and method

A read-only `general` discovery agent inspected the enterprise workspace and the
read-only `C:\Users\atili\aimscams-source` reference corpus. The orchestrator
spot-checked the decisive records and implementation lines. No production,
hosted, or Wakandi system was accessed; no member, customer, tenant, or real
financial data was used; no tests were run by the discovery agent.

Evidence classes follow `.opencode/reference/concepts.md`. `PARTIALLY VERIFIED`
and `CONFLICTING` below are descriptive subdivisions and are not upgraded to
`VERIFIED` for any missing behavior or owner decision.

## Blocking findings

| Finding | Evidence class | Evidence | Outcome |
|---|---|---|---|
| Actual approved live Finance configuration is not accessible in development. The owner decision says live COA, tax and inter-branch configurations are authoritative, but no machine-readable approved export or read-only approved access was supplied. | VERIFIED for directive and local code; UNKNOWN for live values | `SYSTEM_OWNER_ACCEPTANCE_DIRECTIVE.md:44-50`, `:60-68`; `backend/Transactions/TransactionImportService.cs:109-111`, `:299-301`; `backend/Transactions/TransactionPostingService.cs:510-534` | `EXTERNAL EVIDENCE REQUIRED` |
| Non-zero fee and tax imports are deliberately rejected because no approved mapping exists. Fee and tax request fields carry values only; no approved ledger mapping entity is found. Products-page ledger and tax selections are not persisted. | VERIFIED | `backend/Transactions/TransactionImportService.cs:60-65`; `backend/Transactions/TransactionModels.cs:157-169`; `src/settings/ProductsPage.tsx:896-897`; `SEED_CONFIGURATION_STAGING_EVIDENCE.md:99`, `:111-122` | `OWNER DECISION REQUIRED` plus `EXTERNAL EVIDENCE REQUIRED` |
| Local `IMPORTED` technical meaning is verified: the row created a transaction and submitted it for approval; it did not post it and did not create a journal. Product-facing terminology remains unconfirmed. | VERIFIED local; UNKNOWN product terminology; CONFLICTING source copy | `TRANSACTION_IMPORT_VERIFICATION_2026-11-27.md:86-88`; `A06_TRANSACTION_IMPORT.md:67-69`; `A02_A06_RULE_RECONCILIATION_2026-11-27.md:51`; source `transaction-import-wizard-page.tsx:326`, `:333` | Technical meaning resolved; product label `OWNER DECISION REQUIRED` |
| Seeded COA contains two active ledgers with code `3401`, while import preview and execution build a dictionary keyed only by ledger code. | VERIFIED seed and lookup; INFERRED runtime failure before any guard | `backend/Seeding/ConfigurationSeedData.cs:130-131`; `backend/Seeding/ConfigurationSeeder.cs:186-199`; `backend/Transactions/TransactionImportService.cs:109-111`, `:299-301` | Technical fail-safe required; approved identity rule `OWNER DECISION REQUIRED` |
| Inter-branch ledger selection is persisted and exposed, but no branch-pair, counterparty, debit/credit, or reconciliation posting rule was found. Staging shows only a placeholder for the selected ledger. | VERIFIED storage and absence in reviewed path; UNKNOWN approved rule | `backend/Accounting/AccountingSettings.cs:14-17`; `backend/Accounting/AccountingSettingsService.cs:14-30`; `backend/Transactions/TransactionPostingService.cs:530-534`; `SEED_CONFIGURATION_STAGING_EVIDENCE.md:46-48` | `EXTERNAL EVIDENCE REQUIRED` plus `OWNER DECISION REQUIRED` |
| Governed disposition remains `FAIL`/`NO-GO` because live source evidence, approved mappings, production configuration proof, owner decisions and human visual review are absent. | VERIFIED | `FINAL_ACCEPTANCE_REPORT.md:17-42`, `:245-254`; `ACCEPTANCE_REGISTER.md:262-289` | Disposition unchanged |

## Additional high findings

- Journal accounting dimensions are narrower than the required accounting
  model. `JournalEntry` has institution, transaction, number, posting date,
  value date, currency, totals, reversal reference, actor and timestamp, but no
  branch, product, account reference, member reference, period, cost centre or
  fund, or policy version. `JournalLine` has ledger, code, name, line number,
  debit, credit and memo. Evidence:
  `backend/Transactions/TransactionModels.cs:53-81`. Any added dimension needs
  an owner-approved schema and reporting decision.
- Financial-year lock and close fields exist, but the reviewed posting path
  validates balanced lines and active ledgers without a financial-year or
  closed-period check. Evidence:
  `backend/Accounting/FinancialYear.cs:11-13`;
  `backend/Seeding/ConfigurationSeedData.cs:196-200`;
  `backend/Transactions/TransactionPostingService.cs:182-250`. The approved
  period-close and controlled-reopening rule is `UNKNOWN`.
- Seed configuration is approved for Enterprise seeding, not live Finance
  production configuration. Evidence:
  `SEED_CONFIGURATION_PROVENANCE.md:7`, `:19-22`;
  `BLOCKERS_AND_DECISIONS.md` `D-030`.
- The seeder is idempotent and deliberately leaves existing rows untouched, so
  rerunning it cannot apply an approved Finance export. Evidence:
  `backend/Seeding/ConfigurationSeeder.cs:8-12`, `:143-149`, `:179-199`,
  `:216-320`. A separate versioned configuration path is required.
- Frontend fixtures and import UI treat `IMPORTED` as a positive state and show
  the raw technical term. Evidence:
  `src/accounts/ImportWorkspace.tsx:218-225`, `:242-243`, `:684`, `:702`;
  `tests/helpers/transaction-fixtures.ts:389-392`, `:573-574`. No silent
  relabel is justified.

## Verified local behavior

- Import execution calls `CreateAsync` then `SubmitAsync`, stores the transaction
  ID, then sets the row to `IMPORTED`. No `PostAsync` or `ApproveAsync` call is
  made by import. Evidence:
  `backend/Transactions/TransactionImportService.cs:316-346`;
  `backend/Transactions/TransactionPostingService.cs:74-97`, `:123-127`,
  `:149-154`, `:201-250`.
- The disposable PostgreSQL harness asserts that imported rows have transaction
  IDs, transactions are `PENDING_APPROVAL`, and no journals or ledger balances
  exist before approval. After approval it asserts journals, balanced lines and
  updated balances. Evidence: `backend.transaction.integration/Program.cs:832-876`;
  `POSTGRESQL_RUNTIME_EVIDENCE_2026-11-28.md`. This is local synthetic evidence;
  CI and production runtime remain `UNKNOWN`.

## Configuration evidence table

| Area | Evidence | Verified locally | Target status | Class | Outcome |
|---|---|---|---|---|---|
| Owner authority | `SYSTEM_OWNER_ACCEPTANCE_DIRECTIVE.md:44-50`, `:60-68` | Finance approval is recorded; integration is required. | Live approved values absent. | VERIFIED directive; UNKNOWN values | `EXTERNAL EVIDENCE REQUIRED` |
| Decision register | `BLOCKERS_AND_DECISIONS.md` `D-030`, `D-036`, `D-038` | Staging labels may be seeded; mappings and proof are open. | No machine-readable Finance export supplied. | VERIFIED | Open |
| Seed provenance | `SEED_CONFIGURATION_PROVENANCE.md:7`, `:19-22` | Staging/testing configuration approved for seeding; hash pinned. | Not live Finance production configuration. | VERIFIED | Local seed only |
| COA groups and ledgers | `backend/Seeding/ConfigurationSeedData.cs:44-186` | 38 groups and 94 ledger rows seeded. | No approved live code/name/hierarchy export. | VERIFIED seed; UNKNOWN target | Open |
| Duplicate COA code | `ConfigurationSeedData.cs:130-131`; `ConfigurationSeeder.cs:186-199`; `TransactionImportService.cs:109-111`, `:299-301` | Two `3401` rows; code-keyed lookup. | Approved uniqueness identity absent. | VERIFIED defect; INFERRED pre-guard failure | Fail-safe needed; owner identity decision open |
| Cash and bank | `ConfigurationSeedData.cs:188-194`; `TransactionPostingService.cs:519-523` | Four seeded rows exposed in posting options. | Approved account-to-ledger mapping absent. | VERIFIED local; UNKNOWN target | Open |
| Financial years | `ConfigurationSeedData.cs:196-200`; `FinancialYear.cs:11-13` | Two years seeded; lock/close fields exist. | Approved period rules absent. | VERIFIED fields; UNKNOWN rules | Open |
| Tax | `TaxRate.cs:16-24`; `TaxRateService.cs:35-47`; `TransactionPostingService.cs:524-529` | Component stores a `LedgerCode`; options expose code and rate. No seeded tax rates. | Approved rate, component, taxable base, order and rounding absent. | VERIFIED local; UNKNOWN approved values | Open |
| Fees | `TransactionImportService.cs:60-65`; `src/settings/ProductsPage.tsx:896-897`; `backend/Settings/ChargeService.cs:34-58` | Positive import fees rejected; UI selections not persisted; charge service does not persist ledger mapping fields. | Approved fee-to-ledger mapping and calculation order absent. | VERIFIED | Open |
| Inter-branch | `AccountingSettings.cs:14-17`; `AccountingSettingsService.cs:19-30`; `TransactionPostingService.cs:530-534` | A selected active ledger ID can be stored and exposed. | Approved selection and posting rule absent. | VERIFIED local; UNKNOWN target | Open |
| Source COA evidence | `C:\Users\atili\aimscams-source\docs\cams-intelligence\Accounting\Charts-of-Accounts\v3-coa.md:5`, `:20-37`, `:41-51` | Source structure is read-only observation, explicitly not workflow or posting proof. | No behavioral benchmark. | VERIFIED limits | Reference only |
| Source accounting settings | `C:\Users\atili\aimscams-source\docs\cams-intelligence\Settings\Accounting\v3-settings-accounting.md:20-34`, `:43-64`, `:84-99` | Inter-branch value is `Select option`; tax data absent; forms empty. | No approved Enterprise target mapping. | VERIFIED observation; UNKNOWN mapping | Reference only |

## `IMPORTED` terminology table

| Surface | Evidence | Observed meaning | Class | Outcome |
|---|---|---|---|---|
| Local import execution | `TransactionImportService.cs:316-346` | Created and submitted a transaction; no posting call. | VERIFIED | Accepted technical meaning |
| Local posting engine | `TransactionPostingService.cs:74-97`, `:123-127`, `:149-154`, `:201-250` | Creation is `Draft`; submission is `PENDING_APPROVAL`; journal and balances occur only on approval by a different checker. | VERIFIED | Not posted |
| Local documentation | `TRANSACTION_IMPORT_VERIFICATION_2026-11-27.md:86-88`; `A06_TRANSACTION_IMPORT.md:67-69` | Pending approval, not posted; naming remains a product terminology question. | VERIFIED | Label open |
| Rule reconciliation | `A02_A06_RULE_RECONCILIATION_2026-11-27.md:51` | Local meaning verified; product terminology UNKNOWN; final-acceptance failure. | VERIFIED | Open |
| Correction protection | `TransactionImportService.cs:218-220` | Rows already `IMPORTED` cannot be corrected. | VERIFIED | Operational status |
| Frontend | `src/accounts/ImportWorkspace.tsx:218-225`, `:242-243`, `:684`, `:702` | Positive state rendered as raw `IMPORTED`, `Imported rows` and `Imported records`. | VERIFIED | Product label unapproved |
| Frontend fixtures | `tests/helpers/transaction-fixtures.ts:389-392`, `:573-574` | Mock execution maps `VALID` to `IMPORTED` and attaches a transaction ID. | VERIFIED | Test fixture only |
| PostgreSQL harness | `backend.transaction.integration/Program.cs:832-854` | `IMPORTED` rows have transaction IDs, pending transactions, and no journal or balance before approval. | VERIFIED local | Local PASS; production UNKNOWN |
| Source import copy | source `transaction-import-wizard-page.tsx:326`, `:333` | Says transactions were “imported successfully” and importing creates ledger transactions. | CONFLICTING / UNKNOWN | Not adopted as Enterprise semantics |
| Source status vocabulary | source `import-batches-page.tsx:28-40`; source `lib/transactions.ts:3-4` | Batch filters and status types do not expose uppercase `IMPORTED`. | VERIFIED absence; UNKNOWN product decision | Open |

## Required owner evidence

1. Redacted Finance export with approved COA codes, names, group hierarchy,
   active status, uniqueness rule and effective date, or read-only access to
   the approved Finance configuration plus the same export.
2. Redacted fee and charge mapping export with code, applicability, debit and
   credit ledgers, calculation basis, percentage or amount representation, and
   effective date.
3. Redacted tax mapping export with rate code, component, ledger identifier,
   taxable base, order relative to fees, rounding rule and effective date.
4. Approved inter-branch ledger selection and posting rule, including branch
   pair or category, counterparty, debit/credit rule and reconciliation control.
5. A decision for duplicate COA code `3401`: approved unique codes or an
   approved composite identity for the two named ledgers.
6. A product decision for row status `IMPORTED`: exact label, meaning, and any
   separate status after approval and posting.
7. Approved financial-year lock, close and controlled-reopening rules.
8. Approved journal dimensions for branch, product, member or account
   reference, cost centre or fund, period and policy version.
9. Production configuration proof, migration and DBA sign-off, observed CI
   harness run, and human visual review before any disposition change.

## Duplicate-code guard addendum

The locally controllable part of the duplicate `3401` finding was closed after
discovery. `backend/Transactions/TransactionImportService.cs` now rejects
ambiguous active ledger codes in preview, row correction, and execution instead
of calling `ToDictionaryAsync(Code)` on a duplicate set. Three focused backend
tests were added. Format checks, all 167 backend tests, and the ten-line
disposable PostgreSQL harness passed at `2026-11-28T12:12:27.3158908+03:00`.
Evidence is in `IMPORT_DUPLICATE_LEDGER_GUARD_2026-11-28.md`.

The approved identity for the two seed ledgers named `3401` remains
`OWNER DECISION REQUIRED`. The guard does not rename, merge, or select either
ledger and does not establish Finance policy.

## Disposition

Finance-approved configuration integration is `EXTERNAL EVIDENCE REQUIRED`. Fee,
tax, inter-branch, period-close, journal-dimension, duplicate-code identity and
`IMPORTED` product-label decisions are `OWNER DECISION REQUIRED`. Local journal
and ledger behavior is `IMPLEMENTED AND TESTED` within the synthetic boundary.
This record does not change `FAIL for final acceptance` or production `NO-GO`.
