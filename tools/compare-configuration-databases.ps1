[CmdletBinding()]
param(
    [string]$OutputDirectory = (Join-Path $env:LOCALAPPDATA 'AIMSCAMS-Enterprise\configuration-comparisons')
)

$ErrorActionPreference = 'Stop'
$postgresBin = 'C:\Program Files\PostgreSQL\17\bin'
$psql = Join-Path $postgresBin 'psql.exe'
$privateDirectory = Join-Path $env:LOCALAPPDATA 'AIMSCAMS-Enterprise'
$secretPath = Join-Path $privateDirectory 'postgres-password.dpapi'
$expectedDataDirectory = (Join-Path $env:USERPROFILE 'aimscams-enterprise-pgdata').Replace([string][char]92, '/')
$databases = @('aimscams_enterprise_dev', 'aimscams_enterprise_test')

# This allowlist is intentionally limited to setup/configuration data. It excludes
# users, clients, accounts, applications, transactions, audit history, and backups.
$tables = @(
    'AccountingCategories', 'AccountingSettings', 'AccrualPostingSettings', 'AspNetRoles',
    'Branches', 'BranchScheduleDays', 'BranchSpecialDates', 'CashBankAccounts', 'CreditProductPolicies',
    'CoaGroups', 'CoaLedgers', 'FinancialYears', 'Holidays', 'InterestRates',
    'LoanProducts', 'LoanProductCharges', 'LoanProvisioningRules',
    'LoanProvisioningCriteria', 'ManagementFeeConfigurations', 'MembershipPolicies',
    'OrganisationSettings', 'PenaltyPostingSettings', 'RoleAccessGrants', 'SavingsProducts',
    'SavingsProductCharges', 'TaxComponents', 'TaxRates'
)

if (-not (Test-Path -LiteralPath $psql)) { throw 'PostgreSQL 17 psql.exe was not found at the expected installation path.' }
if (-not (Test-Path -LiteralPath $secretPath)) { throw 'The DPAPI-protected enterprise administrator credential was not found.' }

$encodedSecret = (Get-Content -Raw -LiteralPath $secretPath).Trim()
$securePassword = ConvertTo-SecureString $encodedSecret
$credential = [PSCredential]::new('enterprise_admin', $securePassword)
$priorPassword = $env:PGPASSWORD
$runDirectory = Join-Path $OutputDirectory (Get-Date -Format 'yyyyMMdd-HHmmss')
New-Item -ItemType Directory -Path $runDirectory -Force | Out-Null

try {
    $env:PGPASSWORD = $credential.GetNetworkCredential().Password
    $exports = @{}
    foreach ($database in $databases) {
        $identitySql = "SELECT current_database() || '|' || inet_server_port() || '|' || replace(current_setting('data_directory'), chr(92), '/')"
        $identity = & $psql -X -q -A -t -w -h 127.0.0.1 -p 55440 -U enterprise_admin -d $database -v ON_ERROR_STOP=1 -c $identitySql
        if ($LASTEXITCODE -ne 0) { throw "Could not verify the database identity for $database." }
        $identity = ($identity | Out-String).Trim()
        if ($identity -ne "$database|55440|$expectedDataDirectory") {
            throw "Refusing unexpected database target for $database. Identity check did not match the expected local enterprise cluster."
        }

        $snapshot = [ordered]@{}
        foreach ($table in $tables) {
            $quotedTable = '"' + $table.Replace('"', '""') + '"'
            $sql = @"
BEGIN READ ONLY;
SELECT COALESCE(json_agg(row_data ORDER BY row_data::text), '[]'::json)
FROM (
    SELECT (
        SELECT jsonb_object_agg(entry.key,
            CASE WHEN entry.key ~* '(email|phone|address|registration|licen[cs]e|taxnumber|wakandiid|mpin|password|secret|token|credential)'
                 THEN to_jsonb('[REDACTED]'::text) ELSE entry.value END)
        FROM jsonb_each(to_jsonb(row_source)) AS entry(key, value)
    ) AS row_data
    FROM public.$quotedTable AS row_source
) AS safe_rows;
COMMIT;
"@
            $json = & $psql -X -q -A -t -w -h 127.0.0.1 -p 55440 -U enterprise_admin -d $database -v ON_ERROR_STOP=1 -c $sql
            if ($LASTEXITCODE -ne 0) { throw "Read-only export failed for $database table $table." }
            $text = ($json | Out-String).Trim()
            if ([string]::IsNullOrWhiteSpace($text)) { throw "The export of $database table $table returned no JSON." }
            try { $snapshot[$table] = ConvertFrom-Json -InputObject $text -Depth 100 }
            catch { throw "The export of $database table $table was not valid JSON." }
        }
        $exports[$database] = $snapshot
        $snapshot | ConvertTo-Json -Depth 100 | Set-Content -LiteralPath (Join-Path $runDirectory "$database.json") -Encoding utf8
    }

    $differences = [System.Collections.Generic.List[object]]::new()
    foreach ($table in $tables) {
        $dev = ConvertTo-Json -InputObject $exports['aimscams_enterprise_dev'][$table] -Depth 100 -Compress
        $test = ConvertTo-Json -InputObject $exports['aimscams_enterprise_test'][$table] -Depth 100 -Compress
        $differences.Add([pscustomobject]@{
            Table = $table
            DevRows = @($exports['aimscams_enterprise_dev'][$table]).Count
            TestRows = @($exports['aimscams_enterprise_test'][$table]).Count
            Status = if ($dev -ceq $test) { 'MATCH' } else { 'DIFFERENT' }
        })
    }
    $report = [pscustomobject]@{
        GeneratedAtUtc = [DateTime]::UtcNow.ToString('o')
        Databases = $databases
        ReadOnly = $true
        RedactedFields = 'Keys matching email, phone, address, registration, licence, tax number, Wakandi ID, MPIN, password, secret, token, or credential are replaced.'
        Results = $differences
    }
    $report | ConvertTo-Json -Depth 20 | Set-Content -LiteralPath (Join-Path $runDirectory 'comparison.json') -Encoding utf8
    $report.Results | Format-Table -AutoSize
    Write-Output "Comparison report: $(Join-Path $runDirectory 'comparison.json')"
    Write-Output "Sanitized snapshots: $runDirectory"
}
finally {
    if ($null -eq $priorPassword) { Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue }
    else { $env:PGPASSWORD = $priorPassword }
}


