param(
    [Parameter(Mandatory=$true)] [string]$BackupFile,
    [string]$TargetDatabase = 'aimscams_restore_test',
    [switch]$Confirm,
    [switch]$OverwriteLiveDev
)
# Guarded restore rehearsal for AIMSCAMS Enterprise.
# Restores a verified custom-format dump into an ISOLATED database and then runs
# post-restore integrity checks. It refuses to target the live development or
# test databases unless -OverwriteLiveDev is supplied explicitly.
$ErrorActionPreference = 'Stop'
if (-not $Confirm) { throw 'Pass -Confirm to proceed with restore (destructive to the target database).' }
if ($TargetDatabase -in @('aimscams_enterprise_dev', 'aimscams_enterprise_test') -and -not $OverwriteLiveDev) {
    throw "Refusing to restore over live database '$TargetDatabase'. Pass -OverwriteLiveDev only for an approved recovery."
}
if (-not $OverwriteLiveDev -and $TargetDatabase -notmatch '(restore|rehearsal|scratch)') {
    throw "Target database '$TargetDatabase' does not look isolated. Use a name containing restore/rehearsal/scratch."
}
if (-not (Test-Path -LiteralPath $BackupFile)) { throw "Backup file not found: $BackupFile" }

$bin = 'C:\Program Files\PostgreSQL\17\bin'
$private = Join-Path $env:LOCALAPPDATA 'AIMSCAMS-Enterprise'
$manifestPath = Join-Path (Join-Path $private 'backup-manifests') (([System.IO.Path]::GetFileNameWithoutExtension($BackupFile)) + '.sha256.json')
$adminSecretPath = Join-Path $private 'postgres-password.dpapi'
$adminEncoded = (Get-Content -Raw -LiteralPath $adminSecretPath).Trim()
$adminSecure = ConvertTo-SecureString $adminEncoded
$adminCredential = [PSCredential]::new('enterprise_admin', $adminSecure)
$adminPassword = $adminCredential.GetNetworkCredential().Password
$env:PGPASSWORD = $adminPassword

function Invoke-Psql([string]$database, [string]$sql) {
    & (Join-Path $bin 'psql.exe') -h 127.0.0.1 -p 55440 -U enterprise_admin -d $database -w -t -A -v ON_ERROR_STOP=1 -c $sql
    if ($LASTEXITCODE -ne 0) { throw "psql failed on $database" }
    return ($LASTEXITCODE)
}

try {
    # Verify the dump hash against its manifest before touching any database.
    if (Test-Path -LiteralPath $manifestPath) {
        $manifest = Get-Content -Raw -LiteralPath $manifestPath | ConvertFrom-Json
        $actual = (Get-FileHash -Algorithm SHA256 -LiteralPath $BackupFile).Hash
        if ($actual -ne $manifest.sha256) { throw 'Backup SHA-256 does not match its manifest; refusing to restore.' }
    } else {
        Write-Warning 'No manifest found for this dump; restore proceeds without hash verification.'
    }
    & (Join-Path $bin 'pg_restore.exe') -l $BackupFile | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'pg_restore --list rejected the dump.' }

    # Recreate the isolated target so the rehearsal starts from a clean state.
    $exists = & (Join-Path $bin 'psql.exe') -h 127.0.0.1 -p 55440 -U enterprise_admin -d postgres -w -t -A `
        -c "SELECT 1 FROM pg_database WHERE datname = '$TargetDatabase'"
    if (($exists | Out-String).Trim() -eq '1') {
        Invoke-Psql 'postgres' "DROP DATABASE `"$TargetDatabase`" WITH (FORCE)" | Out-Null
    }
    Invoke-Psql 'postgres' "CREATE DATABASE `"$TargetDatabase`" TEMPLATE template0" | Out-Null

    & (Join-Path $bin 'pg_restore.exe') -h 127.0.0.1 -p 55440 -U enterprise_admin -d $TargetDatabase --no-owner --no-privileges $BackupFile
    if ($LASTEXITCODE -ne 0) { throw "pg_restore exited with code $LASTEXITCODE." }

    # Post-restore integrity and financial checks on the restored copy. Quoted
    # identifiers are kept in a SQL file because PowerShell strips inline quotes
    # when passing -c to the native psql client.
    $integritySql = Join-Path $PSScriptRoot 'restore-integrity.sql'
    $raw = & (Join-Path $bin 'psql.exe') -h 127.0.0.1 -p 55440 -U enterprise_admin -d $TargetDatabase -w -q -v ON_ERROR_STOP=1 -f $integritySql
    if ($LASTEXITCODE -ne 0) { throw 'Post-restore integrity query failed.' }
    $lines = @($raw | ForEach-Object { "$_".Trim() } | Where-Object { $_ -match '^-?\d+$' })
    $checkNames = @('public_tables', 'applied_migrations', 'unbalanced_journals', 'journal_debit_total',
        'journal_credit_total', 'savings_gl_credit_net', 'savings_subsidiary_total')
    if ($lines.Count -lt $checkNames.Count) { throw "Post-restore integrity query returned $($lines.Count) values, expected $($checkNames.Count)." }
    $results = [ordered]@{}
    for ($i = 0; $i -lt $checkNames.Count; $i++) { $results[$checkNames[$i]] = $lines[$i] }
    if ($results.applied_migrations -ne '51') { throw "Restored migration count is $($results.applied_migrations), expected 51." }
    if ($results.unbalanced_journals -ne '0') { throw "Restored copy contains $($results.unbalanced_journals) unbalanced journals." }
    if ($results.journal_debit_total -ne $results.journal_credit_total) { throw 'Restored journal debit and credit totals differ.' }
    if ($results.savings_gl_credit_net -ne $results.savings_subsidiary_total) { throw 'Restored savings subsidiary does not match its GL control ledger.' }

    $evidence = [ordered]@{
        checkedAtUtc = (Get-Date).ToUniversalTime().ToString('o')
        backupFile = $BackupFile
        targetDatabase = $TargetDatabase
        restoreExitCode = 0
        checks = $results
        verdict = 'HEALTHY'
    }
    $evidencePath = Join-Path (Join-Path $private 'monitoring') 'last-restore-verification.json'
    $evidence | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $evidencePath -Encoding UTF8
    Add-Content -LiteralPath (Join-Path $private 'backup.log') -Value ('{0} [INFO] restore rehearsal healthy target={1} backup={2}' -f (Get-Date).ToUniversalTime().ToString('o'), $TargetDatabase, $BackupFile)
    Write-Host "Restore rehearsal verified: $TargetDatabase <- $BackupFile"
    $evidence | ConvertTo-Json -Depth 5
}
catch {
    Add-Content -LiteralPath (Join-Path $private 'backup.log') -Value ('{0} [ERROR] restore rehearsal failed target={1} error={2}' -f (Get-Date).ToUniversalTime().ToString('o'), $TargetDatabase, $_.Exception.Message)
    throw
}
finally {
    Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
    $adminPassword = $null
}
