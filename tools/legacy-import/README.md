# Legacy import utility

This is a standalone .NET 10 console project. It uses Npgsql 10.0.3 directly and does not call application posting services. The default mode is a dry-run preflight. It has no credentials in source control; database connection strings are read only from `LEGACY_CONNECTION` and `ENTERPRISE_CONNECTION`.

## Status

This version is report/preflight-only. It can verify database identities, table presence and known evidence counts, the target empty-business-data guard, and emit a report and mapping/exception CSV. Offline supplied evidence includes exact opening/reversal IDs and aggregate per-loan reconciliation totals. It includes a tested pure FIFO component allocator, but does **not** yet load real source schedules/journal splits, produce per-installment FIFO allocations, project all target rows, calculate ledger balances, or write the serializable target transaction. Consequently, `--apply` is deliberately blocked before any target write. Do not remove that guard until the source schema and row-level projection are verified and those validations are implemented.

The read-only source schema contract is not established by the available source code in this workspace. The source project available here contains no backend data model. The utility therefore checks expected table names and aggregate evidence counts but must not be pointed at either database until the migration owner reviews the schema contract and authorizes a read-only rehearsal.

## Usage

Set these variables in the process environment; do not put connection strings in command history, scripts, or files:

- `LEGACY_CONNECTION`: connection string to the Windows PostgreSQL source database `aimscams_dev`.
- `ENTERPRISE_CONNECTION`: connection string to the target database `aimscams_enterprise_dev`.

Build:

```powershell
dotnet build .\tools\legacy-import\LegacyImport.csproj --configuration Release
```

Default dry-run (read-only connections required):

```powershell
dotnet run --project .\tools\legacy-import\LegacyImport.csproj --configuration Release
```

Explicit dry-run:

```powershell
dotnet run --project .\tools\legacy-import\LegacyImport.csproj --configuration Release -- --dry-run --report-dir .\tools\legacy-import\artifacts
```

Offline report generation from the supplied aggregate evidence (does not connect to either database):

```powershell
dotnet run --project .\tools\legacy-import\LegacyImport.csproj --configuration Release -- --self-test --report-dir .\tools\legacy-import\artifacts
```

The expected target database defaults to `aimscams_enterprise_dev`. Set `EXPECTED_TARGET_DATABASE` or pass `--target-database-name` to select the restored rehearsal clone:

```powershell
dotnet run --project .\tools\legacy-import\LegacyImport.csproj --configuration Release -- --dry-run --target-database-name aimscams_enterprise_migration_rehearsal
```

Only `aimscams_enterprise_dev` and `aimscams_enterprise_migration_rehearsal` are accepted expected names. The runner compares `current_database()` exactly to the selected expected name and reports a blocker on any mismatch. `--apply` is rejected unless the expected name is the rehearsal clone; a matching rehearsal database name is still not sufficient to apply.

`--apply` currently fails closed after preflight because the row-level import projection, exact schedule allocations, and serializable write transaction are not implemented. Do not remove that fail-closed check until those pieces and their tests are complete. No database was accessed while building or testing this version.

The report contains aggregate counts, blockers, and mapping exceptions only. It intentionally excludes source names, email addresses, phone numbers, national IDs, document contents, connection strings, and audit details.

## Current mapping and exception register

| Area | Status | Decision |
| --- | --- | --- |
| Source institution | Verified evidence | Source institution ID is `8baa94f9-4b0a-406d-be1f-97c3fe768f2b`; source timezone is `Africa/Dar_es_Salaam`. |
| Target institution | Verified evidence | Use the existing target institution; do not replace target configuration. |
| Staff user | Verified evidence | Match the sole source user to the existing target account by email. Never include the email in the report. |
| Branch | Verified evidence / planned | Source is the default, open MWZ branch with 12 employees. Monday-Friday 08:00-17:00, Saturday 08:00-13:00, Sunday closed. Map source branch `85e85e8c-aca6-411c-9fba-e3d389e5876b` to a new deterministic target branch and import its seven weekly hours. |
| Timezones | Verified evidence | PostgreSQL session timezone is `Africa/Nairobi`; organisation timezone is `Africa/Dar_es_Salaam`. Both are UTC+03 for this dataset. |
| Existing target configuration | Verified evidence | Target has no branches, membership policies, organisation settings, product charges, or penalty posting settings. It has five current products, 38 COA groups and 94 ledgers. Preserve the current product fee/interest mappings. |
| Membership policies | Planned | Preserve source policy IDs; map status/member type to target enums; absent booleans default false. |
| Product without source FK | Inferred | Map the null-product loan/application to current ASSET FINANCING using 1201 principal and 4001 interest journal evidence. Record inference in application remarks/report. |
| Management fee | Conflicting source config / verified runtime | Legacy product configuration reports 0bp, but `aimscams-source/apps/api/src/transactions/transactions.service.ts` hardcodes `feeMinor = principalMinor * 500 / 10000` for disbursement and falls back to active `LOAN MANAGEMENT FEE`. Journal evidence confirms 3,500,000 minor units per 70,000,000 principal. Preserve target 5% product configuration; derive historical account fee from journal credits. |
| STAFF LOAN interest | Conflicting | Preserve historical source lines under 4001. Keep target product's current 4005 mapping for future transactions. |
| Source posting ledgers | Verified evidence | Legacy posts to 1002, 1010, 1201, 1205, 4001 and 4101. All except 1010 map by exact code. |
| Legacy TELLERS ledger 1010 | Conditional | Add an inactive `LEGACY TELLERS CONTROL` ledger under the existing TELLERS group only if a retained journal line needs it. Never remap to child ledgers 1011/1012. |
| Opening fixture/reversal | Excluded | Do not map group codes 1, 2, 3, 4, 5, 1000 as ledgers. Exclude/archive the exact cancelling pair together. Source journal IDs: fixture `aaa66dc0-f4af-4366-bea5-7e82f0fab6c1`, reversal `137ebf2f-e79c-465f-9be1-99692a7dfb44`. |
| Non-transaction journals | Planned | Five postable entries require deterministic historical `FinancialTransaction` wrappers, namespaced source references, and direct journal inserts. Never replay posting services. |
| Failed submitted transaction | Planned | Preserve the SUBMITTED/FAILED item as terminal rejected/non-posted history; do not invent a checker or journal. |
| Checker | Verified evidence | Preserve null checker IDs on approved/posting history and state in the report that source checker evidence is absent. |
| Schedule paid amounts | Planned | All 24 source rows have `PaidMinor=0` despite one `PAID` and two `PARTIAL` statuses. Aggregate principal reconciles exactly per loan (see report); reconstruct per-installment principal/interest allocations FIFO from posted journal splits and fail if any schedule cap or outstanding balance does not reconcile. |
| Client KYC document | Planned | One Bank Statement PDF, 937,628 bytes. Preserve metadata in target `Client.ProfileJson`; duplicate the binary to linked application evidence documents with deterministic IDs and an explicit comment. |
| Organisation settings | Planned | Insert source name/registration only if no target row exists; never overwrite target values. |
| Audit history | Not imported | Source has 154 audit events; target cannot represent source before/after/IP/user-agent evidence. Keep it in source/backup. |
| Global `LOAN_PENALTY` | Unmapped / inactive in observed path | Source has a 50bp setting and income 4104, but observed repayment code posts `penaltyMinor` without calculating or assigning it. The legacy setting is not active in that transaction path. Cadence and asset debit/receivable mapping are undefined; keep target auto-penalty disabled and do not invent a debit mapping. |
| GL 3409 | Unmapped unused | No journal lines use it. Target has two 3401 entries; do not overwrite or repurpose either target row. Report the mismatch. |

### Per-loan aggregate reconciliation

| Loan | Mapping | Principal | Outstanding | Principal credits | Interest credits | Fee credits | Scheduled principal | Scheduled interest | Principal check |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 000001 | STAFF LOAN (exact FK) | 70,000,000 | 60,412,400 | 9,587,600 | 12,578,428 | 3,500,000 | 70,000,000 | 16,926,517 | Pass |
| 000002 | ASSET FINANCING (inferred from 1201/4001) | 70,000,000 | 65,206,124 | 4,793,876 | 2,522,438 | 3,500,000 | 70,000,000 | 16,926,517 | Pass |

The aggregate arithmetic proves each loan's principal equation and that its journal interest credits fit within total scheduled interest. It does not prove each installment's FIFO paid allocation; the report keeps that as a blocker until individual source schedule and journal rows are loaded and validated.

## Backup and rollback

Existing pre-import backups are not a substitute for fresh cutover backups. Before any future apply, the migration owner must take fresh source and target backups, verify their completion and restoreability, and record backup identifiers outside this utility.

The future apply implementation must write all target changes in one serializable transaction and roll back on every error. If it fails before commit, verify the transaction was rolled back and rerun the dry-run. If a committed cutover must be reverted, stop writes to the target and restore the fresh pre-import target backup using the approved operational restore procedure. Never delete or reverse imported financial history ad hoc. The source is never modified.
