param(
    [string]$Database = 'aimscams_enterprise_dev',
    [int]$RetentionCount = 7
)
# Automated PostgreSQL backup for the AIMSCAMS Enterprise development cluster.
# - Creates a custom-format dump with pg_dump.
# - Verifies the dump can be read back with pg_restore --list.
# - Records a SHA-256 manifest and a structured log line.
# - Applies retention, keeping the newest $RetentionCount verified dumps.
# Credentials are read from DPAPI-protected files; no secret is written to disk
# or the log. Exit code 1 means the backup or its verification failed.
$ErrorActionPreference = 'Stop'
$bin = 'C:\Program Files\PostgreSQL\17\bin'
$private = Join-Path $env:LOCALAPPDATA 'AIMSCAMS-Enterprise'
$backupDir = Join-Path $private 'backups'
$manifestDir = Join-Path $private 'backup-manifests'
$logPath = Join-Path $private 'backup.log'
foreach ($path in @($backupDir, $manifestDir)) {
    if (-not (Test-Path $path)) { New-Item -ItemType Directory -Path $path | Out-Null }
}

function Write-BackupLog([string]$level, [string]$message) {
    $line = '{0} [{1}] {2}' -f (Get-Date).ToUniversalTime().ToString('o'), $level, $message
    Add-Content -LiteralPath $logPath -Value $line
}

$adminSecretPath = Join-Path $private 'postgres-password.dpapi'
$adminEncoded = (Get-Content -Raw -LiteralPath $adminSecretPath).Trim()
$adminSecure = ConvertTo-SecureString $adminEncoded
$adminCredential = [PSCredential]::new('enterprise_admin', $adminSecure)
$adminPassword = $adminCredential.GetNetworkCredential().Password

$timestamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$backupFile = Join-Path $backupDir "${Database}_$timestamp.dump"
$manifestFile = Join-Path $manifestDir "${Database}_$timestamp.sha256.json"
$env:PGPASSWORD = $adminPassword
try {
    & (Join-Path $bin 'pg_dump.exe') -h 127.0.0.1 -p 55440 -U enterprise_admin -d $Database -Fc -f $backupFile
    if ($LASTEXITCODE -ne 0) { throw "pg_dump exited with code $LASTEXITCODE." }

    # Read-back verification proves the archive header and table of contents are
    # valid; a truncated or unreadable dump fails here rather than at restore time.
    $toc = & (Join-Path $bin 'pg_restore.exe') -l $backupFile 2>&1
    if ($LASTEXITCODE -ne 0) { throw "pg_restore --list rejected the dump: $($toc -join ' ')" }
    $objectCount = ($toc | Where-Object { $_ -match '^\d+;' }).Count
    if ($objectCount -lt 1) { throw 'pg_restore --list returned no archive objects.' }

    $hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $backupFile).Hash
    $manifest = [ordered]@{
        database = $Database
        backupFile = $backupFile
        createdAtUtc = (Get-Date).ToUniversalTime().ToString('o')
        sizeBytes = (Get-Item -LiteralPath $backupFile).Length
        sha256 = $hash
        archiveObjectCount = $objectCount
        pgDumpExitCode = 0
        verified = $true
    }
    $manifest | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $manifestFile -Encoding UTF8
    Write-BackupLog 'INFO' "verified backup=$backupFile objects=$objectCount sha256=$hash"
}
catch {
    Remove-Item -LiteralPath $backupFile -ErrorAction SilentlyContinue
    Write-BackupLog 'ERROR' "backup failed database=$Database error=$($_.Exception.Message)"
    throw
}
finally {
    Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
    $adminPassword = $null
}

# Retention applies only to dumps with matching verified manifests.
$manifests = Get-ChildItem $manifestDir -Filter "${Database}_*.sha256.json" | Sort-Object LastWriteTime -Descending
if ($manifests.Count -gt $RetentionCount) {
    $expired = $manifests | Select-Object -Skip $RetentionCount
    foreach ($item in $expired) {
        $name = $item.Name -replace '\.sha256\.json$', '.dump'
        Remove-Item -LiteralPath (Join-Path $backupDir $name) -ErrorAction SilentlyContinue
        Remove-Item -LiteralPath $item.FullName -ErrorAction SilentlyContinue
        Write-BackupLog 'INFO' "retention removed $name"
    }
}
Write-Host "Backup created and verified: $backupFile"
