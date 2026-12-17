# AIMSCAMS Windows Local Setup

This runbook describes the isolated Windows development copy at
`C:\Users\atili\aimscams-enterprise-windows`. It does not start, modify, or
restore the previous PostgreSQL cluster, the source checkout, production, or
any legacy database.

## Project and runtime identity

| Component | Windows development target |
|---|---|
| Project root | `C:\Users\atili\aimscams-enterprise-windows` |
| PostgreSQL data | `%USERPROFILE%\aimscams-enterprise-windows-pgdata` |
| PostgreSQL address | `127.0.0.1:55445` |
| Development database | `aimscams_enterprise_dev` |
| Test database | `aimscams_enterprise_test` |
| API | `http://127.0.0.1:5042` |
| Vite | `http://127.0.0.1:5174` |
| Protected local credentials | `%USERPROFILE%\AppData\Local\AIMSCAMS-Enterprise-Windows` |
| Institution configuration scope | `00000000-0000-0000-0000-000000000001` |

The copy was initially synchronized from the WSL/Windows source checkout without
`.git`, `node_modules`, `bin` or `obj`. Its initial non-generated file manifest
matched the source. The Windows copy is now the active development working copy.
The first Windows-specific change removes a Linux-only TypeScript package from
`package.json` and its lockfile so the repository's pinned install works on
Windows.

## One-time setup

Run PowerShell from the project root. PostgreSQL 17 and the .NET 10 SDK must be
installed. Dependencies use the checked-in lockfiles.

```powershell
npm ci --ignore-scripts --cache "$env:USERPROFILE\AppData\Local\Temp\aimscams-npm-cache"
dotnet restore backend.tests/Aimscams.Enterprise.Api.Tests.csproj --locked-mode
.\tools\windows-local.ps1 -Action Initialize
.\tools\windows-local.ps1 -Action MigrateAndSeed
```

`Initialize` creates a new cluster and database roles only when both its data
directory and protected credential directory do not exist. It binds PostgreSQL
to loopback, uses a port separate from the old clusters, generates local-only
secrets, stores them with Windows DPAPI under the current user, and deletes the
temporary bootstrap files after use. It refuses to overwrite an existing
target. If it fails, preserve the partial directory for inspection and do not
delete or reuse it without an explicit recovery decision.

`MigrateAndSeed` first verifies the database name, port and data directory. It
then applies the checked-in EF migrations and invokes the existing idempotent
configuration seeder for the institution ID above. It also imports the existing
reference-draft set through `PolicyReferenceDraftSeeder`. This creates or
enriches only Draft membership and credit policies. It preserves Approved
policies and leaves missing role and ledger matches unset. The credit policy
drafts are enriched from saved loan-product terms and captured reference
fields. They are not approved or eligible for use until required fields are
reviewed and saved.

The configuration seeder inserts only configuration represented in
`backend/Seeding/ConfigurationSeedData.cs`, based on the owner-approved
provenance in `docs/replication/SEED_CONFIGURATION_PROVENANCE.md`. Neither
seeder creates client, member, staff, loan, transaction, journal or other
business records. Branches, holidays, and organization/accounting settings
remain absent where approved values or target mappings are undocumented. Do
not fill those gaps with guessed values.

To import the Draft policies separately after initial setup, run
`tools\windows-local.ps1 -Action SeedPolicyDrafts`. This action is idempotent,
checks that it is writing to `aimscams_enterprise_dev`, and leaves an already
running database running.

### First administrator

Provision the actual owner/admin account interactively after the migrations.
The setup script supplies the configured institution GUID, so the prompt asks
only for the administrator email and password. Use a visible PowerShell terminal
so account credentials remain out of shell history.

```powershell
.\tools\windows-local.ps1 -Action ProvisionAdministrator
```

The command refuses to invent a default password. Use the intended administrator
email and a newly chosen password in the secure prompt. The institution GUID is
`00000000-0000-0000-0000-000000000001` unless you explicitly pass a different
`-InstitutionId` value to the script. Do not enter an institution number in its
place. Development sign-in OTP skip is enabled by the existing
`appsettings.Development.json` only when the
API runs in the Development environment. Never use this setting outside local
development.

If the initial administrator was provisioned before the local bootstrap fix and
sign-in says the email/password is invalid, run
`tools\\windows-local.ps1 -Action ConfirmBootstrapAdministrator`. It only
confirms the single administrator linked by the local bootstrap record, only in
`aimscams_enterprise_dev`, and writes an audit event. Invitation-created users
still confirm their email through the invitation flow.

## Start the system

Use separate PowerShell terminals.

```powershell
# Terminal 1, start or verify the isolated database
.\tools\windows-local.ps1 -Action StartDatabase

# Terminal 2, start the API in the foreground
.\tools\windows-local.ps1 -Action StartApi

# Terminal 3, start Vite
npm run dev -- --host 127.0.0.1 --port 5174
```

Open `http://127.0.0.1:5174`. The API launcher rechecks the database identity,
applies pending development migrations as the cluster administrator, then runs
the web API using the restricted development role. It binds to loopback on
port 5042. The cookie-encryption key ring is stored in the protected local
credential directory and wrapped with the current user's DPAPI key, allowing
local sessions to survive API restarts on this Windows account.

To stop PostgreSQL cleanly, use another PowerShell terminal:

```powershell
.\tools\windows-local.ps1 -Action StopDatabase
```

Stop the API and Vite with `Ctrl+C` in their respective foreground terminals.

## Verification

```powershell
.\tools\windows-local.ps1 -Action Verify

Invoke-WebRequest 'http://127.0.0.1:5042/health/live' -TimeoutSec 5 -UseBasicParsing |
  Select-Object -ExpandProperty StatusCode
Invoke-WebRequest 'http://127.0.0.1:5042/health/ready' -TimeoutSec 5 -UseBasicParsing |
  Select-Object StatusCode, Content
Invoke-WebRequest 'http://127.0.0.1:5174/' -TimeoutSec 5 -UseBasicParsing |
  Select-Object -ExpandProperty StatusCode
```

`/health/ready` checks database, SMTP and OTP verifier configuration. The
launcher reads `Email__Password` from its inherited process environment or the
current Windows user's environment without printing or persisting it. The
current local API returned HTTP 200 for readiness, confirming the effective
configuration is valid without exposing the secret. If readiness is unhealthy
on another machine, configure the approved SMTP password in that machine's
secret store. Do not send test email until a recipient test is authorized.

Do not paste credentials into PowerShell commands, this runbook, project files,
logs, issues or commits. `cluster.json` stores only the local target metadata.
DPAPI files are user-bound and are not portable to another Windows account or
machine. Re-provision a separate local development cluster when changing users.
`Verify` performs read-only database identity/count checks and probes the local
API and Vite URLs. It does not start or stop services and does not print
credentials.

## Rebuild and recovery rules

- Keep `C:\Users\atili\aimscams-enterprise-pgdata` and all discovered backup
  archives unchanged. This runbook never references them for writes.
- Keep the source checkout `C:\Users\atili\aimscams-enterprise` unchanged
  while Windows development is active.
- Do not use the legacy database `aimscams_dev` as the new target and do not
  import it into the Windows development database.
- The bootstrap script refuses to overwrite an initialized Windows data or
  protected credential directory. Preserve an interrupted setup for inspection.
- Back up the Windows development cluster before any manual PostgreSQL repair.
  Verify archive integrity and rehearse restores into a separate disposable
  database before relying on a backup.
- The Windows copy has no Git metadata by design. Keep a copy of the initial
  source commit identifier and review the package changes before later attaching
  the folder to version control. Do not copy `.git` from the source checkout.

## Current limitations

This is a local development setup, not a production deployment or data recovery.
Only migrations and evidence-backed configuration seeders are included. The
policy importer creates incomplete Draft records that still require review.
Missing branch, holiday, accounting, organization and SMTP values must be
added from verified owner-approved evidence before they are seeded.
