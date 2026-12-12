$ErrorActionPreference = 'Stop'

$bin = 'C:\Program Files\PostgreSQL\17\bin'
$data = Join-Path $env:USERPROFILE 'aimscams-enterprise-pgdata'
$private = Join-Path $env:LOCALAPPDATA 'AIMSCAMS-Enterprise'
$secret = Join-Path $private 'postgres-password.dpapi'
$expectedData = $data.Replace('\', '/')

if (-not (Test-Path -LiteralPath (Join-Path $data 'PG_VERSION')) -or
    -not (Test-Path -LiteralPath $secret)) {
    throw 'The enterprise database cluster or its protected local credential is missing.'
}

& (Join-Path $bin 'pg_ctl.exe') -D $data status
if ($LASTEXITCODE -ne 0) {
    $listener = Get-NetTCPConnection -State Listen -LocalPort 55440 -ErrorAction SilentlyContinue
    if ($listener) {
        throw 'Port 55440 is already in use; refusing to start the enterprise server.'
    }
    $task = Get-ScheduledTask -TaskName 'AIMSCAMS Enterprise PostgreSQL' -ErrorAction SilentlyContinue
    if (-not $task) {
        throw 'The enterprise PostgreSQL scheduled task is missing.'
    }
    if ($task.State -ne 'Running') {
        Start-ScheduledTask -TaskName 'AIMSCAMS Enterprise PostgreSQL'
    }
    $ready = $false
    for ($attempt = 0; $attempt -lt 30; $attempt++) {
        & (Join-Path $bin 'pg_isready.exe') -h 127.0.0.1 -p 55440 | Out-Null
        if ($LASTEXITCODE -eq 0) {
            $ready = $true
            break
        }
        Start-Sleep -Seconds 1
    }
    if (-not $ready) {
        throw 'The enterprise PostgreSQL scheduled task did not become ready.'
    }
}

$encoded = (Get-Content -Raw -LiteralPath $secret).Trim()
$secure = ConvertTo-SecureString $encoded
$credential = [PSCredential]::new('enterprise_admin', $secure)
$previousPassword = $env:PGPASSWORD
try {
    $env:PGPASSWORD = $credential.GetNetworkCredential().Password
    foreach ($database in @('aimscams_enterprise_dev', 'aimscams_enterprise_test')) {
        $identity = & (Join-Path $bin 'psql.exe') -h 127.0.0.1 -p 55440 `
            -U enterprise_admin -d $database -w -t -A -v ON_ERROR_STOP=1 `
            -c "SELECT current_database() || '|' || inet_server_port() || '|' || current_setting('data_directory')"
        if ($LASTEXITCODE -ne 0 -or $identity -ne "$database|55440|$expectedData") {
            throw "Unexpected connection target for $database."
        }
        Write-Output "Verified $database on the separate enterprise server."

        $isDev = $database -eq 'aimscams_enterprise_dev'
        $appRole = if ($isDev) { 'enterprise_dev_app' } else { 'enterprise_test_app' }
        $ownerRole = if ($isDev) { 'enterprise_dev_owner' } else { 'enterprise_test_owner' }
        $ownerSecret = if ($isDev) { 'postgres-dev-owner.dpapi' } else { 'postgres-test-owner.dpapi' }

        # The runtime role needs DML on every application table. Migrations add
        # tables over time, so grant existing tables and set defaults for the
        # owner that runs those migrations.
        $grantSql = @"
GRANT USAGE ON SCHEMA public TO "$appRole";
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO "$appRole";
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO "$appRole";
"@
        & (Join-Path $bin 'psql.exe') -h 127.0.0.1 -p 55440 `
            -U enterprise_admin -d $database -w -v ON_ERROR_STOP=1 -c $grantSql
        if ($LASTEXITCODE -ne 0) { throw "Could not grant runtime DML on $database." }

        $ownerSec = ConvertTo-SecureString (Get-Content -Raw -LiteralPath (Join-Path $private $ownerSecret)).Trim()
        $ownerCredential = [PSCredential]::new($ownerRole, $ownerSec)
        $defaultsSql = @"
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO "$appRole";
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO "$appRole";
"@
        $previousOwnerPassword = $env:PGPASSWORD
        try {
            $env:PGPASSWORD = $ownerCredential.GetNetworkCredential().Password
            & (Join-Path $bin 'psql.exe') -h 127.0.0.1 -p 55440 `
                -U $ownerRole -d $database -w -v ON_ERROR_STOP=1 -c $defaultsSql
            if ($LASTEXITCODE -ne 0) { throw "Could not set runtime defaults on $database." }
        }
        finally {
            if ($null -eq $previousOwnerPassword) {
                Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
            } else {
                $env:PGPASSWORD = $previousOwnerPassword
            }
        }
        Write-Output "Granted runtime DML to $appRole on $database."
    }
}
finally {
    if ($null -eq $previousPassword) {
        Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
    } else {
        $env:PGPASSWORD = $previousPassword
    }
}
