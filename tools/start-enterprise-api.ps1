$ErrorActionPreference = 'Stop'
$bin = 'C:\Program Files\PostgreSQL\17\bin'
$private = Join-Path $env:LOCALAPPDATA 'AIMSCAMS-Enterprise'
$root = Split-Path -Parent $PSScriptRoot

$role = 'enterprise_dev_app'
$db = 'aimscams_enterprise_dev'
$secretPath = Join-Path $private 'postgres-dev-app.dpapi'
if (-not (Test-Path -LiteralPath $secretPath)) { throw 'Missing app role credential.' }
$s = (Get-Content -Raw -LiteralPath $secretPath).Trim()
$sec = ConvertTo-SecureString $s
$cred = [PSCredential]::new($role, $sec)
$password = $cred.GetNetworkCredential().Password
$conn = "Host=127.0.0.1;Port=55440;Database=$db;Username=$role;Password=$password;"

# Fail fast if another PostgreSQL cluster is listening on 55440. The wrong
# cluster can expose a database with the same name but none of the enterprise
# roles, which surfaces as 503 responses on authenticated requests.
$expectedData = (Join-Path $env:USERPROFILE 'aimscams-enterprise-pgdata').Replace('\', '/')
$adminSecretPath = Join-Path $private 'postgres-password.dpapi'
if (-not (Test-Path -LiteralPath $adminSecretPath)) { throw 'Missing cluster administrator credential.' }
$adminEncoded = (Get-Content -Raw -LiteralPath $adminSecretPath).Trim()
$adminSecure = ConvertTo-SecureString $adminEncoded
$adminCredential = [PSCredential]::new('enterprise_admin', $adminSecure)
$previousPassword = $env:PGPASSWORD
try {
    # Only the cluster administrator can read data_directory. The runtime role
    # is checked separately below so its privileges remain unchanged.
    $env:PGPASSWORD = $adminCredential.GetNetworkCredential().Password
    $identity = & (Join-Path $bin 'psql.exe') -h 127.0.0.1 -p 55440 `
        -U $adminCredential.UserName -d $db -w -t -A -v ON_ERROR_STOP=1 `
        -c "SELECT current_database() || '|' || inet_server_port() || '|' || current_setting('data_directory')"
    if ($LASTEXITCODE -ne 0 -or $identity -ne "$db|55440|$expectedData") {
        throw 'Database at 127.0.0.1:55440 is not the enterprise development cluster. Start it with tools/start-enterprise-db.ps1 before starting the API.'
    }

    $env:PGPASSWORD = $password
    & (Join-Path $bin 'psql.exe') -h 127.0.0.1 -p 55440 `
        -U $role -d $db -w -t -A -v ON_ERROR_STOP=1 `
        -c 'SELECT 1' | Out-Null
    if ($LASTEXITCODE -ne 0) {
        throw "Role '$role' cannot connect to $db. Start it with tools/start-enterprise-db.ps1."
    }

    # format(%I) preserves the quoted mixed-case EF table names without relying
    # on native command-line quote escaping for psql on Windows.
    $privilegeSql = @'
SELECT has_table_privilege(format('%I.%I', 'public', 'StaffSessions'), 'SELECT')
   AND has_table_privilege(format('%I.%I', 'public', 'StaffSessions'), 'INSERT')
   AND has_table_privilege(format('%I.%I', 'public', 'StaffSessions'), 'UPDATE')
   AND has_table_privilege(format('%I.%I', 'public', 'StaffSessions'), 'DELETE')
   AND has_table_privilege(format('%I.%I', 'public', 'Branches'), 'SELECT')
   AND has_table_privilege(format('%I.%I', 'public', 'Clients'), 'SELECT')
'@
    $grants = & (Join-Path $bin 'psql.exe') -h 127.0.0.1 -p 55440 `
        -U $role -d $db -w -t -A -v ON_ERROR_STOP=1 `
        -c $privilegeSql
    if ($LASTEXITCODE -ne 0 -or (($grants | Out-String).Trim()) -ne 't') {
        throw "Role '$role' lacks required runtime privileges on $db. Run tools/start-enterprise-db.ps1 to restore grants."
    }
}
finally {
    if ($null -eq $previousPassword) {
        Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
    } else {
        $env:PGPASSWORD = $previousPassword
    }
}

$verifierPath = Join-Path $private 'verifier-key.dpapi'
if (-not (Test-Path -LiteralPath $verifierPath)) {
    throw 'Missing protected OTP verifier key. Startup will not generate or rotate this key.'
}
try {
    $encodedKey = (Get-Content -Raw -LiteralPath $verifierPath).Trim()
    $verifierSecure = ConvertTo-SecureString $encodedKey
    $verifierKey = [System.Net.NetworkCredential]::new('', $verifierSecure).Password
    $verifierBytes = [Convert]::FromBase64String($verifierKey)
    if ($verifierBytes.Length -lt 32 -or -not ($verifierBytes | Where-Object { $_ -ne 0 })) {
        throw 'invalid key length or contents'
    }
}
catch {
    throw 'Protected OTP verifier key could not be read or is invalid. No key was changed.'
}
finally {
    if ($null -ne $verifierBytes) {
        [Array]::Clear($verifierBytes, 0, $verifierBytes.Length)
    }
}

$env:ConnectionStrings__Enterprise = $conn
$env:EmailChallenge__VerifierKey = $verifierKey
$smtpPassword = $env:Email__Password
if ([string]::IsNullOrWhiteSpace($smtpPassword)) {
    $smtpPassword = [Environment]::GetEnvironmentVariable('Email__Password', 'User')
}
if ([string]::IsNullOrWhiteSpace($smtpPassword)) {
    throw 'Missing SMTP password in the current process or user environment. No credential was changed.'
}
$env:Email__Password = $smtpPassword
$env:ASPNETCORE_ENVIRONMENT = 'Development'
$env:DOTNET_ENVIRONMENT = 'Development'
# These variables are process-scope only. The runtime password is loaded from
# DPAPI and held only in this process for the dotnet run child process.

Push-Location $root
try {
    # Apply pending development migrations before serving requests. The API
    # exposes this guarded mode explicitly; without it, the server could start
    # against an older schema and fail later on otherwise healthy routes.
    # Schema DDL is intentionally unavailable to enterprise_dev_app. Use the
    # already-validated local cluster administrator only for this migration
    # process, then restore the restricted runtime connection before launch.
    $adminPassword = $adminCredential.GetNetworkCredential().Password
    $migrationConnection = "Host=127.0.0.1;Port=55440;Database=$db;Username=$($adminCredential.UserName);Password=$adminPassword;"
    try {
        $env:ConnectionStrings__Enterprise = $migrationConnection
        dotnet run --project backend/Aimscams.Enterprise.Api.csproj --configuration Release -- --migrate
        if ($LASTEXITCODE -ne 0) {
            throw 'Enterprise database migrations failed. API startup was stopped.'
        }
    }
    finally {
        $env:ConnectionStrings__Enterprise = $conn
        $adminPassword = $null
        $migrationConnection = $null
    }

    dotnet run --project backend/Aimscams.Enterprise.Api.csproj --configuration Release
}
finally {
    Pop-Location
}
