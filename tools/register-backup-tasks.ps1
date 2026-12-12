param(
    [string]$TaskPrefix = 'AIMSCAMS-Enterprise',
    [string]$BackupTime = '02:00',
    [string]$MonitorTime = '02:30',
    [switch]$Register
)
# Registers (or prints) Windows Scheduled Tasks for the nightly verified backup
# and the backup freshness monitor. Running without -Register only shows the
# commands, so no system change occurs by default.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$backup = Join-Path $root 'tools\backup-enterprise-db.ps1'
$monitor = Join-Path $root 'tools\verify-backup-freshness.ps1'
$pwsh = (Get-Command powershell.exe).Source

$backupAction = "`"$pwsh`" -NoProfile -ExecutionPolicy Bypass -File `"$backup`""
$monitorAction = "`"$pwsh`" -NoProfile -ExecutionPolicy Bypass -File `"$monitor`""
Write-Host "Backup task : $backupAction at $BackupTime daily"
Write-Host "Monitor task: $monitorAction at $MonitorTime daily"
if (-not $Register) {
    Write-Host 'Dry run only. Re-run with -Register to create the scheduled tasks.'
    return
}

schtasks.exe /Create /TN "$TaskPrefix-Backup" /TR $backupAction /SC DAILY /ST $BackupTime /F | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Failed to register the backup task.' }
schtasks.exe /Create /TN "$TaskPrefix-BackupMonitor" /TR $monitorAction /SC DAILY /ST $MonitorTime /F | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Failed to register the backup monitor task.' }
Get-ScheduledTask -TaskName "$TaskPrefix-Backup", "$TaskPrefix-BackupMonitor" |
    Select-Object TaskName, State | Format-Table -AutoSize
