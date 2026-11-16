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
