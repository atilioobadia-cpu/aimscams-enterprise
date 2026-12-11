param(
    [string]$Database = 'aimscams_enterprise_dev',
    [int]$MaxAgeHours = 26
)
# Backup freshness and integrity monitor. Intended to be scheduled shortly after
# the nightly backup so a missing, stale, or corrupt backup raises an alert.
# Exit 0 = healthy, 1 = unhealthy. Writes a status file consumed by monitoring.
$ErrorActionPreference = 'Stop'
$private = Join-Path $env:LOCALAPPDATA 'AIMSCAMS-Enterprise'
$backupDir = Join-Path $private 'backups'
$manifestDir = Join-Path $private 'backup-manifests'
$statusDir = Join-Path $private 'monitoring'
if (-not (Test-Path $statusDir)) { New-Item -ItemType Directory -Path $statusDir | Out-Null }
$statusPath = Join-Path $statusDir 'backup-status.json'

$problems = [System.Collections.Generic.List[string]]::new()
$latest = Get-ChildItem $backupDir -Filter "${Database}_*.dump" -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTime -Descending | Select-Object -First 1
if ($null -eq $latest) {
    $problems.Add('No backup file found.')
} else {
    $age = (Get-Date) - $latest.LastWriteTime
    if ($age.TotalHours -gt $MaxAgeHours) {
        $problems.Add("Newest backup is $([math]::Round($age.TotalHours,1))h old; limit is ${MaxAgeHours}h.")
    }
    $manifestPath = Join-Path $manifestDir (($latest.BaseName) + '.sha256.json')
    if (-not (Test-Path -LiteralPath $manifestPath)) {
        $problems.Add("No verification manifest for $($latest.Name).")
    } else {
        $manifest = Get-Content -Raw -LiteralPath $manifestPath | ConvertFrom-Json
        $actual = (Get-FileHash -Algorithm SHA256 -LiteralPath $latest.FullName).Hash
        if ($actual -ne $manifest.sha256) {
            $problems.Add("SHA-256 mismatch for $($latest.Name).")
        }
        if (-not $manifest.verified) {
            $problems.Add("Manifest records an unverified backup for $($latest.Name).")
        }
    }
}

$status = [ordered]@{
    database = $Database
    checkedAtUtc = (Get-Date).ToUniversalTime().ToString('o')
    healthy = ($problems.Count -eq 0)
    maxAgeHours = $MaxAgeHours
    backupFile = if ($latest) { $latest.FullName } else { $null }
    backupAgeHours = if ($latest) { [math]::Round(((Get-Date) - $latest.LastWriteTime).TotalHours, 2) } else { $null }
    problems = $problems
}
$status | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $statusPath -Encoding UTF8
if ($problems.Count -gt 0) {
    Add-Content -LiteralPath (Join-Path $private 'backup.log') -Value ('{0} [ALERT] {1}' -f (Get-Date).ToUniversalTime().ToString('o'), ($problems -join ' '))
    Write-Error ("Backup monitor unhealthy: " + ($problems -join ' '))
    exit 1
}
Write-Host "Backup monitor healthy: $($status.backupFile)"
