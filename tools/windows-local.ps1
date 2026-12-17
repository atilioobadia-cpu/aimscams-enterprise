param(
    [Parameter(Mandatory = $true)]
    [ValidateSet('Initialize', 'StartDatabase', 'StopDatabase', 'MigrateAndSeed', 'SeedPolicyDrafts', 'ProvisionAdministrator', 'ConfirmBootstrapAdministrator', 'StartApi', 'Verify')]
    [string] $Action,
    [Guid] $InstitutionId = [Guid]::Parse('00000000-0000-0000-0000-000000000001'),
    [int] $Port = 55445
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$postgresBin = 'C:\Program Files\PostgreSQL\17\bin'
# Use the user's real profile path. Some managed PowerShell sessions virtualize
# LOCALAPPDATA into a per-command sandbox, which would make protected secrets
# disappear between launcher invocations.
$privateRoot = Join-Path $env:USERPROFILE 'AppData\Local\AIMSCAMS-Enterprise-Windows'
$dataDirectory = Join-Path $env:USERPROFILE 'aimscams-enterprise-windows-pgdata'
$metadataPath = Join-Path $privateRoot 'cluster.json'
$script:startedDatabaseForAction = $false

function Protect-LocalSecret([string] $Name, [string] $Value) {
    $secure = ConvertTo-SecureString -String $Value -AsPlainText -Force
    $encrypted = ConvertFrom-SecureString -SecureString $secure
    Set-Content -LiteralPath (Join-Path $privateRoot $Name) -Value $encrypted -Encoding Ascii -NoNewline
    $secure.Dispose()
}

function Read-LocalSecret([string] $Name) {
    $path = Join-Path $privateRoot $Name
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) {
        throw "Required protected local secret is missing: $Name"
    }
    $secure = ConvertTo-SecureString (Get-Content -LiteralPath $path -Raw).Trim()
    try {
        return [System.Net.NetworkCredential]::new('', $secure).Password
    }
    finally {
        $secure.Dispose()
    }
}

function New-RandomSecret {
    $bytes = [byte[]]::new(48)
    [System.Security.Cryptography.RandomNumberGenerator]::Fill($bytes)
    try { return [Convert]::ToBase64String($bytes) }
    finally { [Array]::Clear($bytes, 0, $bytes.Length) }
}

function Write-PrivateBootstrapFile([string] $Name, [string] $Contents) {
    $path = Join-Path $privateRoot $Name
    [System.IO.File]::WriteAllText($path, $Contents, [System.Text.UTF8Encoding]::new($false))
    return $path
}

function Get-ClusterMetadata {
    if (-not (Test-Path -LiteralPath $metadataPath -PathType Leaf)) {
        throw "Windows development cluster is not initialized. Run tools\windows-local.ps1 -Action Initialize first."
    }
    $metadata = Get-Content -LiteralPath $metadataPath -Raw | ConvertFrom-Json
    if ($metadata.DataDirectory -ne $dataDirectory -or
        $metadata.Database -ne 'aimscams_enterprise_dev' -or
        $metadata.Port -lt 1024 -or $metadata.Port -gt 65535 -or
        $metadata.Port -in @(55440, 55441, 55442)) {
        throw 'The local cluster metadata does not match the isolated Windows development target.'
    }
    $preservedDataDirectory = Join-Path $env:USERPROFILE 'aimscams-enterprise-pgdata'
    if ((Test-Path -LiteralPath $preservedDataDirectory) -and
        [System.IO.Path]::GetFullPath($metadata.DataDirectory) -eq
        [System.IO.Path]::GetFullPath($preservedDataDirectory)) {
        throw 'Refusing to use the preserved prior PostgreSQL data directory.'
    }
    return $metadata
}

function Invoke-AdminPsql([string] $Database, [string[]] $Arguments) {
    $oldPassword = $env:PGPASSWORD
    try {
        $env:PGPASSWORD = Read-LocalSecret 'cluster-admin.dpapi'
        & (Join-Path $postgresBin 'psql.exe') -h 127.0.0.1 -p $script:activePort `
            -U enterprise_admin -d $Database -w -v ON_ERROR_STOP=1 @Arguments
        if ($LASTEXITCODE -ne 0) { throw "Read/write database operation failed for $Database." }
    }
    finally {
        if ($null -eq $oldPassword) { Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue }
        else { $env:PGPASSWORD = $oldPassword }
    }
}

function Assert-DatabaseIdentity {
    $metadata = Get-ClusterMetadata
    $script:activePort = [int]$metadata.Port
    $expectedPath = ([string]$metadata.DataDirectory).Replace('\', '/')
    $rows = Invoke-AdminPsql -Database 'aimscams_enterprise_dev' -Arguments @(
        '-t', '-A', '-c', "SELECT current_database() || '|' || inet_server_port() || '|' || current_setting('data_directory')"
    )
    $identity = ($rows | Out-String).Trim().Replace('\', '/')
    if ($identity -ne "aimscams_enterprise_dev|$($metadata.Port)|$expectedPath") {
        throw 'PostgreSQL identity verification failed. No migration or seed was run.'
    }
    Write-Output "Verified isolated development database on loopback port $($metadata.Port)."
    return $metadata
}

function Start-IsolatedDatabase {
    $script:startedDatabaseForAction = $false
    $metadata = Get-ClusterMetadata
    $script:activePort = [int]$metadata.Port
    if (-not (Test-Path -LiteralPath (Join-Path $dataDirectory 'PG_VERSION'))) {
        throw 'The isolated PostgreSQL data directory is missing or incomplete.'
    }
    & (Join-Path $postgresBin 'pg_isready.exe') -h 127.0.0.1 -p $script:activePort | Out-Null
    if ($LASTEXITCODE -ne 0) {
        $listener = Get-NetTCPConnection -State Listen -LocalPort $script:activePort -ErrorAction SilentlyContinue
        if ($listener) { throw "Port $script:activePort is already occupied. Refusing to connect to an unknown server." }
        & (Join-Path $postgresBin 'pg_ctl.exe') -D $dataDirectory `
            -l (Join-Path $dataDirectory 'server.log') `
            -o "-h 127.0.0.1 -p $script:activePort" -w start
        if ($LASTEXITCODE -ne 0) { throw 'The isolated PostgreSQL cluster did not start. Review its local server log.' }
        $script:startedDatabaseForAction = $true
    }
    $ready = $false
    for ($attempt = 0; $attempt -lt 30; $attempt++) {
        & (Join-Path $postgresBin 'pg_isready.exe') -h 127.0.0.1 -p $script:activePort | Out-Null
        if ($LASTEXITCODE -eq 0) { $ready = $true; break }
        Start-Sleep -Seconds 1
    }
    if (-not $ready) { throw 'The isolated PostgreSQL server did not become ready.' }
    Assert-DatabaseIdentity | Out-Null
}

if (-not (Test-Path -LiteralPath $postgresBin)) {
    throw "PostgreSQL 17 binaries were not found at $postgresBin."
}

switch ($Action) {
    'Initialize' {
        if (Test-Path -LiteralPath $dataDirectory) {
            throw "Refusing to initialize an existing data directory: $dataDirectory"
        }
        if (Test-Path -LiteralPath $privateRoot) {
            throw "Refusing to overwrite an existing credential/config directory: $privateRoot"
        }
        if ($Port -in @(55440, 55441, 55442) -or $Port -lt 1024 -or $Port -gt 65535) {
            throw 'Choose a non-privileged port outside the preserved cluster ports 55440, 55441 and 55442.'
        }
        $probe = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, $Port)
        try { $probe.Start() } catch { throw "Port $Port cannot be bound on loopback." }
        finally { $probe.Stop() }

        New-Item -ItemType Directory -Path $privateRoot | Out-Null
        $acl = [System.Security.AccessControl.DirectorySecurity]::new()
        $acl.SetAccessRuleProtection($true, $false)
        $currentSid = [System.Security.Principal.WindowsIdentity]::GetCurrent().User
        $acl.SetOwner($currentSid)
        foreach ($sid in @($currentSid, [System.Security.Principal.SecurityIdentifier]::new('S-1-5-18'))) {
            $rule = [System.Security.AccessControl.FileSystemAccessRule]::new(
                $sid,
                [System.Security.AccessControl.FileSystemRights]::FullControl,
                [System.Security.AccessControl.InheritanceFlags]::ContainerInherit -bor [System.Security.AccessControl.InheritanceFlags]::ObjectInherit,
                [System.Security.AccessControl.PropagationFlags]::None,
                [System.Security.AccessControl.AccessControlType]::Allow)
            $acl.AddAccessRule($rule)
        }
        Set-Acl -LiteralPath $privateRoot -AclObject $acl

        $adminPassword = New-RandomSecret
        $appPassword = New-RandomSecret
        $testPassword = New-RandomSecret
        $verifierKey = [Convert]::ToBase64String([System.Security.Cryptography.RandomNumberGenerator]::GetBytes(48))
        Protect-LocalSecret 'cluster-admin.dpapi' $adminPassword
        Protect-LocalSecret 'development-app.dpapi' $appPassword
        Protect-LocalSecret 'test-app.dpapi' $testPassword
        Protect-LocalSecret 'verifier-key.dpapi' $verifierKey

        $pwFile = Write-PrivateBootstrapFile 'initdb-password.tmp' $adminPassword
        try {
            & (Join-Path $postgresBin 'initdb.exe') -D $dataDirectory `
                -U enterprise_admin --pwfile=$pwFile `
                --auth-local=trust --auth-host=scram-sha-256 --encoding=UTF8
            if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL initialization failed. The new directory was preserved for inspection.' }
        }
        finally {
            Remove-Item -LiteralPath $pwFile -Force -ErrorAction SilentlyContinue
            $adminPassword = $null
        }

        $metadata = [ordered]@{
            DataDirectory = [System.IO.Path]::GetFullPath($dataDirectory)
            Port = $Port
            Database = 'aimscams_enterprise_dev'
            TestDatabase = 'aimscams_enterprise_test'
            AdministratorRole = 'enterprise_admin'
            RuntimeRole = 'enterprise_dev_app'
            TestRuntimeRole = 'enterprise_test_app'
            BindAddress = '127.0.0.1'
            InitializedAtUtc = [DateTimeOffset]::UtcNow.ToString('O')
        }
        $metadata | ConvertTo-Json | Set-Content -LiteralPath $metadataPath -Encoding utf8

        $script:activePort = $Port
        & (Join-Path $postgresBin 'pg_ctl.exe') -D $dataDirectory `
            -l (Join-Path $dataDirectory 'server.log') `
            -o "-h 127.0.0.1 -p $Port" -w start
        if ($LASTEXITCODE -ne 0) { throw 'The isolated PostgreSQL cluster failed to start. Its data directory was preserved.' }

        $sql = @"
CREATE ROLE aimscams_bootstrap_operator NOLOGIN;
GRANT aimscams_bootstrap_operator TO enterprise_admin;
CREATE ROLE enterprise_dev_app LOGIN PASSWORD '$($appPassword.Replace("'", "''"))';
CREATE ROLE enterprise_test_app LOGIN PASSWORD '$($testPassword.Replace("'", "''"))';
CREATE DATABASE aimscams_enterprise_dev OWNER enterprise_admin ENCODING 'UTF8' TEMPLATE template0;
CREATE DATABASE aimscams_enterprise_test OWNER enterprise_admin ENCODING 'UTF8' TEMPLATE template0;
GRANT CONNECT ON DATABASE aimscams_enterprise_dev TO enterprise_dev_app;
GRANT CONNECT ON DATABASE aimscams_enterprise_test TO enterprise_test_app;
\connect aimscams_enterprise_dev
GRANT USAGE ON SCHEMA public TO enterprise_dev_app;
ALTER DEFAULT PRIVILEGES FOR ROLE enterprise_admin IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO enterprise_dev_app;
ALTER DEFAULT PRIVILEGES FOR ROLE enterprise_admin IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO enterprise_dev_app;
\connect aimscams_enterprise_test
GRANT USAGE ON SCHEMA public TO enterprise_test_app;
ALTER DEFAULT PRIVILEGES FOR ROLE enterprise_admin IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO enterprise_test_app;
ALTER DEFAULT PRIVILEGES FOR ROLE enterprise_admin IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO enterprise_test_app;
"@
        $sqlFile = Write-PrivateBootstrapFile 'roles-and-databases.tmp.sql' $sql
        $oldPassword = $env:PGPASSWORD
        try {
            $env:PGPASSWORD = Read-LocalSecret 'cluster-admin.dpapi'
            & (Join-Path $postgresBin 'psql.exe') -h 127.0.0.1 -p $Port `
                -U enterprise_admin -d postgres -w -v ON_ERROR_STOP=1 -f $sqlFile
            if ($LASTEXITCODE -ne 0) { throw 'Database and runtime-role provisioning failed. The isolated cluster was preserved.' }
        }
        finally {
            if ($null -eq $oldPassword) { Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue }
            else { $env:PGPASSWORD = $oldPassword }
            Remove-Item -LiteralPath $sqlFile -Force -ErrorAction SilentlyContinue
            $appPassword = $null
            $testPassword = $null
            $verifierKey = $null
        }
        Assert-DatabaseIdentity | Out-Null
        & (Join-Path $postgresBin 'pg_ctl.exe') -D $dataDirectory -m fast -w stop
        if ($LASTEXITCODE -ne 0) { throw 'Cluster initialization completed, but PostgreSQL did not stop cleanly.' }
        Write-Output 'Isolated Windows PostgreSQL development and test databases are initialized.'
        Write-Output "Protected local credentials are under $privateRoot. Secret values were not displayed."
    }
    'StartDatabase' {
        $metadata = Get-ClusterMetadata
        $script:activePort = [int]$metadata.Port
        if (-not (Test-Path -LiteralPath (Join-Path $dataDirectory 'PG_VERSION'))) {
            throw 'The isolated PostgreSQL data directory is missing or incomplete.'
        }
        & (Join-Path $postgresBin 'pg_isready.exe') -h 127.0.0.1 -p $script:activePort | Out-Null
        if ($LASTEXITCODE -eq 0) {
            Assert-DatabaseIdentity | Out-Null
            Write-Output 'The isolated database is already running. Keep this terminal open if it owns the database process.'
            break
        }
        $listener = Get-NetTCPConnection -State Listen -LocalPort $script:activePort -ErrorAction SilentlyContinue
        if ($listener) { throw "Port $script:activePort is occupied by an unverified server." }
        Write-Output "Running isolated PostgreSQL in this foreground terminal on 127.0.0.1:$script:activePort. Leave this terminal open."
        & (Join-Path $postgresBin 'postgres.exe') -D $dataDirectory -h 127.0.0.1 -p $script:activePort
        if ($LASTEXITCODE -ne 0) { throw 'The isolated PostgreSQL process exited with an error.' }
    }
    'StopDatabase' {
        $metadata = Get-ClusterMetadata
        $script:activePort = [int]$metadata.Port
        & (Join-Path $postgresBin 'pg_isready.exe') -h 127.0.0.1 -p $script:activePort | Out-Null
        if ($LASTEXITCODE -ne 0) {
            Write-Output 'The isolated PostgreSQL server is already stopped.'
            break
        }
        Assert-DatabaseIdentity | Out-Null
        & (Join-Path $postgresBin 'pg_ctl.exe') -D $dataDirectory -m fast -w stop
        if ($LASTEXITCODE -ne 0) { throw 'The isolated PostgreSQL server did not stop cleanly.' }
    }
    'MigrateAndSeed' {
        Start-IsolatedDatabase
        $metadata = Get-ClusterMetadata
        $script:activePort = [int]$metadata.Port
        $oldConnection = $env:ConnectionStrings__Enterprise
        $oldEnvironment = $env:ASPNETCORE_ENVIRONMENT
        $oldDotnetEnvironment = $env:DOTNET_ENVIRONMENT
        try {
            $password = Read-LocalSecret 'cluster-admin.dpapi'
            $env:ConnectionStrings__Enterprise = "Host=127.0.0.1;Port=$script:activePort;Database=aimscams_enterprise_dev;Username=enterprise_admin;Password=$password;"
            $env:ASPNETCORE_ENVIRONMENT = 'Development'
            $env:DOTNET_ENVIRONMENT = 'Development'
            Push-Location $projectRoot
            try {
                dotnet run --project backend/Aimscams.Enterprise.Api.csproj --configuration Debug --no-launch-profile -- --migrate
                if ($LASTEXITCODE -ne 0) { throw 'Database migrations failed. Configuration seeding was skipped.' }
                dotnet run --project backend/Aimscams.Enterprise.Api.csproj --configuration Debug --no-launch-profile -- --seed-configuration $InstitutionId
                if ($LASTEXITCODE -ne 0) { throw 'Approved configuration seeding failed.' }
                dotnet run --project backend/Aimscams.Enterprise.Api.csproj --configuration Debug --no-launch-profile -- --seed-policy-reference-drafts $InstitutionId
                if ($LASTEXITCODE -ne 0) { throw 'Policy reference draft setup failed.' }
            }
            finally { Pop-Location; $password = $null }
        }
        finally {
            if ($null -eq $oldConnection) { Remove-Item Env:ConnectionStrings__Enterprise -ErrorAction SilentlyContinue }
            else { $env:ConnectionStrings__Enterprise = $oldConnection }
            if ($null -eq $oldEnvironment) { Remove-Item Env:ASPNETCORE_ENVIRONMENT -ErrorAction SilentlyContinue }
            else { $env:ASPNETCORE_ENVIRONMENT = $oldEnvironment }
            if ($null -eq $oldDotnetEnvironment) { Remove-Item Env:DOTNET_ENVIRONMENT -ErrorAction SilentlyContinue }
            else { $env:DOTNET_ENVIRONMENT = $oldDotnetEnvironment }
            if ($script:startedDatabaseForAction) {
                & (Join-Path $postgresBin 'pg_ctl.exe') -D $dataDirectory -m fast -w stop | Out-Null
                if ($LASTEXITCODE -ne 0) { Write-Warning 'The database started by this setup command did not stop cleanly.' }
            }
        }
    }
    'SeedPolicyDrafts' {
        Start-IsolatedDatabase
        $metadata = Get-ClusterMetadata
        $script:activePort = [int]$metadata.Port
        $oldConnection = $env:ConnectionStrings__Enterprise
        $oldEnvironment = $env:ASPNETCORE_ENVIRONMENT
        $oldDotnetEnvironment = $env:DOTNET_ENVIRONMENT
        try {
            $password = Read-LocalSecret 'cluster-admin.dpapi'
            $env:ConnectionStrings__Enterprise = "Host=127.0.0.1;Port=$script:activePort;Database=aimscams_enterprise_dev;Username=enterprise_admin;Password=$password;"
            $env:ASPNETCORE_ENVIRONMENT = 'Development'
            $env:DOTNET_ENVIRONMENT = 'Development'
            Push-Location $projectRoot
            try {
                dotnet run --project backend/Aimscams.Enterprise.Api.csproj --configuration Debug --no-launch-profile -- --seed-policy-reference-drafts $InstitutionId
                if ($LASTEXITCODE -ne 0) { throw 'Policy reference draft setup failed.' }
            }
            finally { Pop-Location; $password = $null }
        }
        finally {
            if ($null -eq $oldConnection) { Remove-Item Env:ConnectionStrings__Enterprise -ErrorAction SilentlyContinue }
            else { $env:ConnectionStrings__Enterprise = $oldConnection }
            if ($null -eq $oldEnvironment) { Remove-Item Env:ASPNETCORE_ENVIRONMENT -ErrorAction SilentlyContinue }
            else { $env:ASPNETCORE_ENVIRONMENT = $oldEnvironment }
            if ($null -eq $oldDotnetEnvironment) { Remove-Item Env:DOTNET_ENVIRONMENT -ErrorAction SilentlyContinue }
            else { $env:DOTNET_ENVIRONMENT = $oldDotnetEnvironment }
            if ($script:startedDatabaseForAction) {
                & (Join-Path $postgresBin 'pg_ctl.exe') -D $dataDirectory -m fast -w stop | Out-Null
                if ($LASTEXITCODE -ne 0) { Write-Warning 'The database started by this setup command did not stop cleanly.' }
            }
        }
    }
    'ProvisionAdministrator' {
        Start-IsolatedDatabase
        $metadata = Get-ClusterMetadata
        $script:activePort = [int]$metadata.Port
        $oldPassword = $env:PGPASSWORD
        try {
            $env:PGPASSWORD = Read-LocalSecret 'cluster-admin.dpapi'
            $bootstrapRole = & (Join-Path $postgresBin 'psql.exe') -h 127.0.0.1 -p $script:activePort `
                -U enterprise_admin -d postgres -w -t -A -v ON_ERROR_STOP=1 `
                -c "SELECT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'aimscams_bootstrap_operator')"
            if ($LASTEXITCODE -ne 0) { throw 'Could not inspect the first-administrator database role.' }
            if (($bootstrapRole | Out-String).Trim() -ne 't') {
                & (Join-Path $postgresBin 'psql.exe') -h 127.0.0.1 -p $script:activePort `
                    -U enterprise_admin -d postgres -w -v ON_ERROR_STOP=1 `
                    -c 'CREATE ROLE aimscams_bootstrap_operator NOLOGIN'
                if ($LASTEXITCODE -ne 0) { throw 'Could not create the first-administrator bootstrap role.' }
            }
            & (Join-Path $postgresBin 'psql.exe') -h 127.0.0.1 -p $script:activePort `
                -U enterprise_admin -d postgres -w -v ON_ERROR_STOP=1 `
                -c 'GRANT aimscams_bootstrap_operator TO enterprise_admin'
            if ($LASTEXITCODE -ne 0) { throw 'Could not authorize the local database operator for administrator bootstrap.' }
        }
        finally {
            if ($null -eq $oldPassword) { Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue }
            else { $env:PGPASSWORD = $oldPassword }
        }
        $oldConnection = $env:ConnectionStrings__Enterprise
        $oldEnvironment = $env:ASPNETCORE_ENVIRONMENT
        $oldDotnetEnvironment = $env:DOTNET_ENVIRONMENT
        try {
            $password = Read-LocalSecret 'cluster-admin.dpapi'
            $env:ConnectionStrings__Enterprise = "Host=127.0.0.1;Port=$script:activePort;Database=aimscams_enterprise_dev;Username=enterprise_admin;Password=$password;"
            $env:ASPNETCORE_ENVIRONMENT = 'Development'
            $env:DOTNET_ENVIRONMENT = 'Development'
            Push-Location $projectRoot
            try {
                dotnet run --project backend/Aimscams.Enterprise.Api.csproj --configuration Debug --no-launch-profile -- --provision-first-administrator $InstitutionId
                if ($LASTEXITCODE -ne 0) { throw 'First administrator provisioning did not complete.' }
            }
            finally { Pop-Location; $password = $null }
        }
        finally {
            if ($null -eq $oldConnection) { Remove-Item Env:ConnectionStrings__Enterprise -ErrorAction SilentlyContinue }
            else { $env:ConnectionStrings__Enterprise = $oldConnection }
            if ($null -eq $oldEnvironment) { Remove-Item Env:ASPNETCORE_ENVIRONMENT -ErrorAction SilentlyContinue }
            else { $env:ASPNETCORE_ENVIRONMENT = $oldEnvironment }
            if ($null -eq $oldDotnetEnvironment) { Remove-Item Env:DOTNET_ENVIRONMENT -ErrorAction SilentlyContinue }
            else { $env:DOTNET_ENVIRONMENT = $oldDotnetEnvironment }
        }
    }
    'ConfirmBootstrapAdministrator' {
        Start-IsolatedDatabase
        $metadata = Get-ClusterMetadata
        $script:activePort = [int]$metadata.Port
        $oldConnection = $env:ConnectionStrings__Enterprise
        $oldEnvironment = $env:ASPNETCORE_ENVIRONMENT
        $oldDotnetEnvironment = $env:DOTNET_ENVIRONMENT
        try {
            $password = Read-LocalSecret 'cluster-admin.dpapi'
            $env:ConnectionStrings__Enterprise = "Host=127.0.0.1;Port=$script:activePort;Database=aimscams_enterprise_dev;Username=enterprise_admin;Password=$password;"
            $env:ASPNETCORE_ENVIRONMENT = 'Development'
            $env:DOTNET_ENVIRONMENT = 'Development'
            Push-Location $projectRoot
            try {
                dotnet run --project backend/Aimscams.Enterprise.Api.csproj --configuration Bootstrap --no-launch-profile -- --confirm-bootstrap-administrator-email
                if ($LASTEXITCODE -ne 0) { throw 'Bootstrap administrator email confirmation did not complete.' }
            }
            finally { Pop-Location; $password = $null }
        }
        finally {
            if ($null -eq $oldConnection) { Remove-Item Env:ConnectionStrings__Enterprise -ErrorAction SilentlyContinue }
            else { $env:ConnectionStrings__Enterprise = $oldConnection }
            if ($null -eq $oldEnvironment) { Remove-Item Env:ASPNETCORE_ENVIRONMENT -ErrorAction SilentlyContinue }
            else { $env:ASPNETCORE_ENVIRONMENT = $oldEnvironment }
            if ($null -eq $oldDotnetEnvironment) { Remove-Item Env:DOTNET_ENVIRONMENT -ErrorAction SilentlyContinue }
            else { $env:DOTNET_ENVIRONMENT = $oldDotnetEnvironment }
            if ($script:startedDatabaseForAction) {
                & (Join-Path $postgresBin 'pg_ctl.exe') -D $dataDirectory -m fast -w stop | Out-Null
                if ($LASTEXITCODE -ne 0) { Write-Warning 'The database started by this setup command did not stop cleanly.' }
            }
        }
    }
    'StartApi' {
        Start-IsolatedDatabase
        $metadata = Get-ClusterMetadata
        $script:activePort = [int]$metadata.Port
        $adminPassword = Read-LocalSecret 'cluster-admin.dpapi'
        $appPassword = Read-LocalSecret 'development-app.dpapi'
        $oldConnection = $env:ConnectionStrings__Enterprise
        $oldVerifier = $env:EmailChallenge__VerifierKey
        $oldKeyRingPath = $env:DataProtection__KeyRingPath
        $oldEnvironment = $env:ASPNETCORE_ENVIRONMENT
        $oldDotnetEnvironment = $env:DOTNET_ENVIRONMENT
        $oldUrls = $env:ASPNETCORE_URLS
        try {
            $env:ConnectionStrings__Enterprise = "Host=127.0.0.1;Port=$script:activePort;Database=aimscams_enterprise_dev;Username=enterprise_admin;Password=$adminPassword;"
            $env:ASPNETCORE_ENVIRONMENT = 'Development'
            $env:DOTNET_ENVIRONMENT = 'Development'
            Push-Location $projectRoot
            try {
                dotnet run --project backend/Aimscams.Enterprise.Api.csproj --configuration Debug --no-launch-profile -- --migrate
                if ($LASTEXITCODE -ne 0) { throw 'Database migrations failed. API startup was stopped.' }
            }
            finally { Pop-Location }

            $env:ConnectionStrings__Enterprise = "Host=127.0.0.1;Port=$script:activePort;Database=aimscams_enterprise_dev;Username=enterprise_dev_app;Password=$appPassword;"
            $env:EmailChallenge__VerifierKey = Read-LocalSecret 'verifier-key.dpapi'
            $env:DataProtection__KeyRingPath = Join-Path $privateRoot 'aspnet-keyring'
            $env:ASPNETCORE_URLS = 'http://127.0.0.1:5042'
            if ([string]::IsNullOrWhiteSpace($env:Email__Password)) {
                $userSmtpPassword = [Environment]::GetEnvironmentVariable('Email__Password', 'User')
                if (-not [string]::IsNullOrWhiteSpace($userSmtpPassword)) { $env:Email__Password = $userSmtpPassword }
            }
            Write-Output 'Starting the local Development API on http://127.0.0.1:5042. SMTP readiness is determined from the configured sender credentials.'
            Push-Location $projectRoot
            try { dotnet run --project backend/Aimscams.Enterprise.Api.csproj --configuration Release --no-launch-profile }
            finally { Pop-Location }
        }
        finally {
            if ($null -eq $oldConnection) { Remove-Item Env:ConnectionStrings__Enterprise -ErrorAction SilentlyContinue }
            else { $env:ConnectionStrings__Enterprise = $oldConnection }
            if ($null -eq $oldVerifier) { Remove-Item Env:EmailChallenge__VerifierKey -ErrorAction SilentlyContinue }
            else { $env:EmailChallenge__VerifierKey = $oldVerifier }
            if ($null -eq $oldKeyRingPath) { Remove-Item Env:DataProtection__KeyRingPath -ErrorAction SilentlyContinue }
            else { $env:DataProtection__KeyRingPath = $oldKeyRingPath }
            if ($null -eq $oldEnvironment) { Remove-Item Env:ASPNETCORE_ENVIRONMENT -ErrorAction SilentlyContinue }
            else { $env:ASPNETCORE_ENVIRONMENT = $oldEnvironment }
            if ($null -eq $oldDotnetEnvironment) { Remove-Item Env:DOTNET_ENVIRONMENT -ErrorAction SilentlyContinue }
            else { $env:DOTNET_ENVIRONMENT = $oldDotnetEnvironment }
            if ($null -eq $oldUrls) { Remove-Item Env:ASPNETCORE_URLS -ErrorAction SilentlyContinue }
            else { $env:ASPNETCORE_URLS = $oldUrls }
            $adminPassword = $null
            $appPassword = $null
        }
    }
    'Verify' {
        $metadata = Get-ClusterMetadata
        $script:activePort = [int]$metadata.Port
        & (Join-Path $postgresBin 'pg_isready.exe') -h 127.0.0.1 -p $script:activePort | Out-Null
        if ($LASTEXITCODE -ne 0) { throw 'The isolated Windows development database is not running.' }
        Assert-DatabaseIdentity | Out-Null

        $countsQuery = @'
SELECT 'migrations=' || (SELECT count(*) FROM "__EFMigrationsHistory") ||
       '; membership_policy_drafts=' || (SELECT count(*) FROM "MembershipPolicies" WHERE "Status" = 'Draft') ||
       '; credit_policy_drafts=' || (SELECT count(*) FROM "CreditProductPolicies" WHERE "Status" = 'Draft') ||
       '; loan_products=' || (SELECT count(*) FROM "LoanProducts") ||
       '; clients=' || (SELECT count(*) FROM "Clients") ||
       '; loans=' || (SELECT count(*) FROM "LoanAccounts") ||
       '; financial_transactions=' || (SELECT count(*) FROM "FinancialTransactions") ||
       '; journal_entries=' || (SELECT count(*) FROM "JournalEntries");
'@
        Invoke-AdminPsql -Database 'aimscams_enterprise_dev' -Arguments @('-t', '-A', '-c', $countsQuery)

        foreach ($endpoint in @(
            'http://127.0.0.1:5042/health/live',
            'http://127.0.0.1:5042/health/ready',
            'http://127.0.0.1:5174/'
        )) {
            try {
                $response = Invoke-WebRequest -Uri $endpoint -TimeoutSec 5 -UseBasicParsing
                Write-Output "$endpoint HTTP $($response.StatusCode)"
            }
            catch {
                Write-Output "$endpoint unavailable"
            }
        }
    }
}
