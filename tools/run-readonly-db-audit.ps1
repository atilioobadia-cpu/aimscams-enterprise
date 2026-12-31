$ErrorActionPreference = 'Stop'

$bin = 'C:\Program Files\PostgreSQL\17\bin'
$private = Join-Path $env:LOCALAPPDATA 'AIMSCAMS-Enterprise'
$auditSecret = Join-Path $private 'postgres-dev-audit-ro.dpapi'
$database = 'aimscams_enterprise_dev'
$auditRole = 'enterprise_dev_audit_ro'

if (-not (Test-Path -LiteralPath $auditSecret)) {
    throw "Missing DPAPI credential for $auditRole. Run tools/provision-audit-readonly-role.ps1 first."
}

$encodedAudit = (Get-Content -Raw -LiteralPath $auditSecret).Trim()
$secureAudit = ConvertTo-SecureString $encodedAudit
$auditCred = [PSCredential]::new($auditRole, $secureAudit)

$previousPassword = $env:PGPASSWORD
try {
    $env:PGPASSWORD = $auditCred.GetNetworkCredential().Password

    $auditSql = @'
\echo === 1. Role and Read-Only Enforcement ===
SELECT current_user,
       current_database(),
       current_setting('transaction_read_only') AS tx_read_only,
       rolsuper,
       rolcreatedb,
       rolcreaterole,
       rolcanlogin,
       rolinherit,
       rolreplication
FROM pg_roles
WHERE rolname = current_user;

\echo === 2. Negative Write-Block Proof ===
DO $$
BEGIN
    CREATE TEMP TABLE _ro_probe(id int);
    RAISE EXCEPTION 'UNEXPECTED_WRITE_ALLOWED';
EXCEPTION
    WHEN read_only_sql_transaction OR insufficient_privilege THEN
        RAISE NOTICE 'WRITE_BLOCKED_OK: %', SQLSTATE;
END $$;

\echo === 3. Migrations (Count + Latest 10) ===
SELECT COUNT(*) AS total_migrations FROM "__EFMigrationsHistory";
SELECT "MigrationId", "ProductVersion"
FROM "__EFMigrationsHistory"
ORDER BY "MigrationId" DESC
LIMIT 10;

\echo === 4. OverpaymentRecords Schema Check ===
SELECT table_name, column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'OverpaymentRecords'
  AND column_name = 'ResolutionTransactionId';

SELECT indexname, indexdef
FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename = 'OverpaymentRecords'
  AND indexname = 'IX_OverpaymentRecords_InstitutionId_ResolutionTransactionId';

\echo === 5. Double-Entry Accounting Invariant ===
SELECT COUNT(*) AS total_journal_entries FROM "JournalEntries";
SELECT COUNT(*) AS total_journal_lines FROM "JournalLines";
SELECT COUNT(*) AS unbalanced_journal_entries
FROM (
    SELECT j."Id"
    FROM "JournalEntries" j
    LEFT JOIN "JournalLines" l ON l."JournalEntryId" = j."Id"
    GROUP BY j."Id"
    HAVING COALESCE(SUM(l."DebitMinorUnits"), 0) <> COALESCE(SUM(l."CreditMinorUnits"), 0)
) u;

\echo === 6. Zero-PII Aggregate Row Counts ===
SELECT t.tbl,
       (xpath('/row/cnt/text()', query_to_xml(format('SELECT count(*) AS cnt FROM public.%I', t.tbl), false, true, '')))[1]::text::int AS row_count
FROM unnest(ARRAY[
    'InstitutionRegulatoryFacts',
    'InstitutionBusinessDates',
    'Branches',
    'Clients',
    'LoanProducts',
    'SavingsProducts',
    'LoanApplications',
    'LoanAccounts',
    'SavingsAccounts',
    'ShareProducts',
    'ShareAccounts',
    'TermDepositProducts',
    'TermDepositAccounts',
    'CoaGroups',
    'CoaLedgers',
    'FinancialTransactions',
    'OverpaymentRecords',
    'OutboxMessages',
    'MobileMoneyTransactions',
    'CrbExportBatches',
    'AspNetRoles',
    'RoleAccessGrants'
]) AS t(tbl)
WHERE EXISTS (
    SELECT 1
    FROM information_schema.tables it
    WHERE it.table_schema = 'public'
      AND it.table_name = t.tbl
)
ORDER BY t.tbl;

\echo === 7. Missing Expected Tables (if any) ===
SELECT t.tbl AS missing_table
FROM unnest(ARRAY[
    'InstitutionRegulatoryFacts',
    'InstitutionBusinessDates',
    'Branches',
    'Clients',
    'LoanProducts',
    'SavingsProducts',
    'LoanApplications',
    'LoanAccounts',
    'SavingsAccounts',
    'ShareProducts',
    'ShareAccounts',
    'TermDepositProducts',
    'TermDepositAccounts',
    'CoaGroups',
    'CoaLedgers',
    'FinancialTransactions',
    'OverpaymentRecords',
    'OutboxMessages',
    'MobileMoneyTransactions',
    'CrbExportBatches',
    'AspNetRoles',
    'RoleAccessGrants'
]) AS t(tbl)
WHERE NOT EXISTS (
    SELECT 1
    FROM information_schema.tables it
    WHERE it.table_schema = 'public'
      AND it.table_name = t.tbl
)
ORDER BY t.tbl;

\echo === 8. RBAC Shares Permission Check ===
SELECT "Permission", COUNT(DISTINCT "RoleId") AS role_count
FROM "RoleAccessGrants"
WHERE "Permission" IN ('shares.view', 'shares.create', 'shares.edit')
GROUP BY "Permission"
ORDER BY "Permission";

\echo === 9. Negative Balance Sanity Checks ===
SELECT COUNT(*) AS negative_share_accounts
FROM "ShareAccounts"
WHERE "Units" < 0 OR "TotalPaidMinorUnits" < 0;

SELECT COUNT(*) AS negative_term_deposit_accounts
FROM "TermDepositAccounts"
WHERE "PrincipalMinorUnits" < 0;
'@

    $auditSql | & (Join-Path $bin 'psql.exe') -h 127.0.0.1 -p 55440 `
        -U $auditRole -d $database -w -v ON_ERROR_STOP=1
    if ($LASTEXITCODE -ne 0) {
        throw "Read-only database audit failed with exit code $LASTEXITCODE."
    }
}
finally {
    if ($null -eq $previousPassword) {
        Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
    } else {
        $env:PGPASSWORD = $previousPassword
    }
}
