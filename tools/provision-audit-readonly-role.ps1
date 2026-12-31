param(
    [switch]$Rotate
)

$ErrorActionPreference = 'Stop'

$bin = 'C:\Program Files\PostgreSQL\17\bin'
$data = Join-Path $env:USERPROFILE 'aimscams-enterprise-pgdata'
$private = Join-Path $env:LOCALAPPDATA 'AIMSCAMS-Enterprise'
$adminSecret = Join-Path $private 'postgres-password.dpapi'
$ownerSecret = Join-Path $private 'postgres-dev-owner.dpapi'
$auditSecret = Join-Path $private 'postgres-dev-audit-ro.dpapi'
$database = 'aimscams_enterprise_dev'
$auditRole = 'enterprise_dev_audit_ro'
$ownerRole = 'enterprise_dev_owner'
$expectedData = $data.Replace('\', '/')

if (-not (Test-Path -LiteralPath (Join-Path $data 'PG_VERSION')) -or
    -not (Test-Path -LiteralPath $adminSecret) -or
    -not (Test-Path -LiteralPath $ownerSecret)) {
    throw 'The enterprise database cluster or required local DPAPI credentials are missing.'
}

& (Join-Path $bin 'pg_isready.exe') -h 127.0.0.1 -p 55440 | Out-Null
if ($LASTEXITCODE -ne 0) {
    throw 'Enterprise PostgreSQL is not reachable on 127.0.0.1:55440.'
}

# Generate or load the audit role password strictly in memory / DPAPI (never printed).
if ($Rotate -or -not (Test-Path -LiteralPath $auditSecret)) {
    $bytes = New-Object byte[] 32
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try {
        $rng.GetBytes($bytes)
    }
    finally {
        $rng.Dispose()
    }
    $plain = [Convert]::ToBase64String($bytes).Replace('+', '').Replace('/', '').Replace('=', '').Replace("'", '').Replace('\', '').Replace('"', '')
    $secureAudit = ConvertTo-SecureString $plain -AsPlainText -Force
    $encodedAudit = $secureAudit | ConvertFrom-SecureString
    Set-Content -LiteralPath $auditSecret -Value $encodedAudit -Encoding ASCII -NoNewline
    $plain = $null
    Write-Output "Stored DPAPI credential for $auditRole."
} else {
    $encodedAudit = (Get-Content -Raw -LiteralPath $auditSecret).Trim()
    $secureAudit = ConvertTo-SecureString $encodedAudit
    Write-Output "Loaded existing DPAPI credential for $auditRole."
}

$auditCred = [PSCredential]::new($auditRole, $secureAudit)
$adminSec = ConvertTo-SecureString (Get-Content -Raw -LiteralPath $adminSecret).Trim()
$adminCred = [PSCredential]::new('enterprise_admin', $adminSec)
$ownerSec = ConvertTo-SecureString (Get-Content -Raw -LiteralPath $ownerSecret).Trim()
$ownerCred = [PSCredential]::new($ownerRole, $ownerSec)

$previousPassword = $env:PGPASSWORD
try {
    $env:PGPASSWORD = $adminCred.GetNetworkCredential().Password
    $identity = & (Join-Path $bin 'psql.exe') -h 127.0.0.1 -p 55440 `
        -U enterprise_admin -d $database -w -t -A -v ON_ERROR_STOP=1 `
        -c "SELECT current_database() || '|' || inet_server_port() || '|' || current_setting('data_directory')"
    if ($LASTEXITCODE -ne 0 -or $identity -ne "$database|55440|$expectedData") {
        throw "Unexpected connection target for $database."
    }
    Write-Output "Verified $database on the separate enterprise server."

    $auditPw = $auditCred.GetNetworkCredential().Password
    if ($auditPw -match "['\\`"]") {
        throw 'Audit password contains unsupported SQL literal characters; rerun with -Rotate.'
    }

    # Pass SQL over stdin so the password never appears on the process command line.
    $roleSql = @"
DO `$`$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '$auditRole') THEN
        EXECUTE 'CREATE ROLE "$auditRole" LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION PASSWORD ''$auditPw''';
    ELSE
        EXECUTE 'ALTER ROLE "$auditRole" LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION PASSWORD ''$auditPw''';
    END IF;
END
`$`$;
ALTER ROLE "$auditRole" SET default_transaction_read_only = on;
REVOKE CREATE ON SCHEMA public FROM "$auditRole";
GRANT CONNECT ON DATABASE "$database" TO "$auditRole";
GRANT USAGE ON SCHEMA public TO "$auditRole";
GRANT SELECT ON ALL TABLES IN SCHEMA public TO "$auditRole";
"@
    $auditPw = $null
    $roleSql | & (Join-Path $bin 'psql.exe') -h 127.0.0.1 -p 55440 `
        -U enterprise_admin -d $database -w -q -v ON_ERROR_STOP=1
    $roleSql = $null
    if ($LASTEXITCODE -ne 0) {
        throw "Failed to provision read-only role $auditRole on $database."
    }
    Write-Output "Provisioned least-privilege read-only role $auditRole on $database."

    # Set default privileges as the migration owner role for future tables.
    $env:PGPASSWORD = $ownerCred.GetNetworkCredential().Password
    $defaultsSql = @"
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO "$auditRole";
"@
    $defaultsSql | & (Join-Path $bin 'psql.exe') -h 127.0.0.1 -p 55440 `
        -U $ownerRole -d $database -w -q -v ON_ERROR_STOP=1
    if ($LASTEXITCODE -ne 0) {
        throw "Failed to set default SELECT privileges for $auditRole."
    }
    Write-Output "Granted default future-table SELECT privileges to $auditRole."
}
finally {
    if ($null -eq $previousPassword) {
        Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
    } else {
        $env:PGPASSWORD = $previousPassword
    }
}
