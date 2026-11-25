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
        throw "Role '$role' cannot connect to $db. Run tools/start-enterprise-db.ps1 to restore runtime grants."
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
    $bytes = [byte[]]::new(32)
    $rng = New-Object System.Security.Cryptography.RNGCryptoServiceProvider
    $rng.GetBytes($bytes)
    $rng.Dispose()
    $encoded = [Convert]::ToBase64String($bytes)
    $secure = ConvertTo-SecureString $encoded -AsPlainText -Force
    $protected = $secure | ConvertFrom-SecureString
    Set-Content -LiteralPath $verifierPath -Value $protected -NoNewline
}
$encodedKey = (Get-Content -Raw -LiteralPath $verifierPath).Trim()
$verifierSecure = ConvertTo-SecureString $encodedKey
$verifierKey = [System.Net.NetworkCredential]::new('', $verifierSecure).Password

$env:ConnectionStrings__Enterprise = $conn
$env:EmailChallenge__VerifierKey = $verifierKey
$env:ASPNETCORE_ENVIRONMENT = 'Development'
$env:DOTNET_ENVIRONMENT = 'Development'
# Persist to user scope so future processes inherit the non-secret connection shape
# is intentionally NOT stored with the password; the password stays in DPAPI only.

Push-Location $root
try {
    dotnet run --project backend/Aimscams.Enterprise.Api.csproj --configuration Release
}
finally {
    Pop-Location
}
