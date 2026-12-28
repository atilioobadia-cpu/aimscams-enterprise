[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$postgresBin = 'C:\Program Files\PostgreSQL\17\bin'
$psql = Join-Path $postgresBin 'psql.exe'
$pgDump = Join-Path $postgresBin 'pg_dump.exe'
$pgRestore = Join-Path $postgresBin 'pg_restore.exe'
$privateDirectory = Join-Path $env:LOCALAPPDATA 'AIMSCAMS-Enterprise'
$secretPath = Join-Path $privateDirectory 'postgres-password.dpapi'
$expectedDataDirectory = (Join-Path $env:USERPROFILE 'aimscams-enterprise-pgdata').Replace([string][char]92, '/')
$devDatabase = 'aimscams_enterprise_dev'
$testDatabase = 'aimscams_enterprise_test'
$tables = @(
    'AccountingCategories', 'AccountingSettings', 'AccrualPostingSettings', 'AspNetRoles',
    'Branches', 'BranchScheduleDays', 'BranchSpecialDates', 'CashBankAccounts',
    'CreditProductPolicies', 'CoaGroups', 'CoaLedgers', 'FinancialYears', 'Holidays',
    'InterestRates', 'LoanProducts', 'LoanProductCharges', 'LoanProvisioningRules',
    'LoanProvisioningCriteria', 'ManagementFeeConfigurations', 'MembershipPolicies',
    'OrganisationSettings', 'PenaltyPostingSettings', 'RoleAccessGrants', 'SavingsProducts',
    'SavingsProductCharges', 'TaxComponents', 'TaxRates'
)

foreach ($tool in @($psql, $pgDump, $pgRestore)) {
    if (-not (Test-Path -LiteralPath $tool)) { throw "Required PostgreSQL tool is missing: $tool" }
}
if (-not (Test-Path -LiteralPath $secretPath)) { throw 'The DPAPI-protected enterprise administrator credential was not found.' }

$securePassword = ConvertTo-SecureString (Get-Content -Raw -LiteralPath $secretPath).Trim()
$credential = [PSCredential]::new('enterprise_admin', $securePassword)
$priorPassword = $env:PGPASSWORD
$archivePath = Join-Path $env:TEMP ("aimscams-config-sync-" + [guid]::NewGuid().ToString('N') + '.dump')

function Invoke-VerifiedPsql([string]$Database, [string]$Sql) {
    $result = & $psql -X -q -A -t -w -h 127.0.0.1 -p 55440 -U enterprise_admin -d $Database -v ON_ERROR_STOP=1 -c $Sql
    if ($LASTEXITCODE -ne 0) { throw "Read or validation query failed for $Database." }
    return (($result | Out-String).Trim())
}

try {
    $env:PGPASSWORD = $credential.GetNetworkCredential().Password
    foreach ($database in @($devDatabase, $testDatabase)) {
        $identitySql = "SELECT current_database() || '|' || inet_server_port() || '|' || replace(current_setting('data_directory'), chr(92), '/')"
        $identity = Invoke-VerifiedPsql $database $identitySql
        if ($identity -ne "$database|55440|$expectedDataDirectory") {
            throw "Refusing unexpected database target for $database."
        }
    }

    $devMigrations = Invoke-VerifiedPsql $devDatabase 'SELECT count(*) || ''|'' || coalesce(max("MigrationId"), ''none'') FROM public."__EFMigrationsHistory"'
    $testMigrations = Invoke-VerifiedPsql $testDatabase 'SELECT count(*) || ''|'' || coalesce(max("MigrationId"), ''none'') FROM public."__EFMigrationsHistory"'
    if ($devMigrations -ne $testMigrations) { throw 'Development and test schemas are not at the same migration version.' }

    $sourceCounts = @{}
    foreach ($table in $tables) {
        $quotedTable = '"' + $table.Replace('"', '""') + '"'
        $sourceCounts[$table] = [int](Invoke-VerifiedPsql $devDatabase "SELECT count(*) FROM public.$quotedTable")
        $targetCount = [int](Invoke-VerifiedPsql $testDatabase "SELECT count(*) FROM public.$quotedTable")
        if ($targetCount -ne 0) {
            throw "Refusing to merge or overwrite test configuration: public.$quotedTable already has $targetCount row(s)."
        }
    }

    $dumpArgs = @(
        '--format=custom', '--data-only', '--no-owner', '--no-privileges',
        '--host=127.0.0.1', '--port=55440', '--username=enterprise_admin',
        "--file=$archivePath", "--dbname=$devDatabase"
    )
    foreach ($table in $tables) {
        $quotedTable = '"' + $table.Replace('"', '""') + '"'
        $dumpArgs += @('--table', "public.$quotedTable")
    }
    & $pgDump @dumpArgs
    if ($LASTEXITCODE -ne 0) { throw 'Could not create the selected configuration data archive.' }

    $restoreArgs = @('--data-only', '--single-transaction', '--exit-on-error', '--no-owner', '--no-privileges',
        '--host=127.0.0.1', '--port=55440', '--username=enterprise_admin', "--dbname=$testDatabase", $archivePath)
    & $pgRestore @restoreArgs
    if ($LASTEXITCODE -ne 0) { throw 'The configuration import failed and the transaction was rolled back.' }

    foreach ($table in $tables) {
        $quotedTable = '"' + $table.Replace('"', '""') + '"'
        $targetCount = [int](Invoke-VerifiedPsql $testDatabase "SELECT count(*) FROM public.$quotedTable")
        if ($targetCount -ne $sourceCounts[$table]) {
            throw "Post-import row-count verification failed for public.$quotedTable."
        }
    }

    Write-Output "Copied selected development configuration to $testDatabase in one transaction."
    Write-Output "Verified $($tables.Count) tables; migration history matched: $devMigrations."
    Write-Output 'No users, clients, accounts, applications, transactions, audit history, or backups were copied.'
}
finally {
    Remove-Item -LiteralPath $archivePath -Force -ErrorAction SilentlyContinue
    if ($null -eq $priorPassword) { Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue }
    else { $env:PGPASSWORD = $priorPassword }
}
