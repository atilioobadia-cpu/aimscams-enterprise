# AIMSCAMS Enterprise

Independent enterprise implementation of AIMSCAMS. This repository is separate
from the original application and its audit sandbox.

## Project status

This repository contains the multi-module AIMSCAMS Enterprise React/TypeScript
frontend and ASP.NET Core/EF Core/PostgreSQL backend, including clients,
loans, savings, teller/all transactions, accounting, reports, imports, and
settings workflows.

Systemwide verification remains **open** and the system must not be described as
production-ready or complete until every registered route, dialog, wizard,
report, state, and viewport passes the canonical Phase 0–16 acceptance gates in
[docs/ui-modernization/phase-1-verification-plan.md](docs/ui-modernization/phase-1-verification-plan.md)
and [CONSTRAINTS.md](CONSTRAINTS.md). Separate development and test databases
are used; original system behavior is not automatically an approved business rule.

## Technology

- Frontend: React, TypeScript and Vite.
- Backend: ASP.NET Core, C# and Entity Framework Core.
- Database: PostgreSQL, separate from the original and audit databases.
- Deployment: native Ubuntu, with a WSL rehearsal; no Docker for enterprise.

The development tool versions, dependency checks, database isolation and
Ubuntu activation instructions are recorded in
[toolchain-check.md](toolchain-check.md).
The proposed institution-specific regulatory profile design and source review
are in [regulatory-profile-design.md](regulatory-profile-design.md).
The approved UI visual reference and layout direction are recorded in
[ui-direction.md](ui-direction.md).

The system documentation index and completeness register are in
[docs/system-documentation.md](docs/system-documentation.md). The full system
specification is a planning baseline and is being reconciled against
implementation and approved business rules.

## Run the frontend

From the project directory, install the pinned dependencies with `npm ci` and
start the development server with `npm run dev`. Open the local URL printed by
Vite. The page is a foundation screen, not a business application.

- `npm run typecheck` checks the frontend TypeScript.
- `npm run build` checks TypeScript and creates a production build in `dist/`.
- `npm run preview` serves that build locally; it is not a production server.
- `npm test` runs the Playwright desktop and mobile Chromium smoke tests.

Playwright requires its matching Chromium browser. Install it with
`npx playwright install chromium --no-shell`. On this Windows machine, the
browser cache is `F:\DevCache\ms-playwright`; if it is not already configured,
set `$env:PLAYWRIGHT_BROWSERS_PATH='F:\DevCache\ms-playwright'` in PowerShell
before installing the browser or running the tests. Use a separate dependency
installation on Linux rather than sharing Windows `node_modules`.

## Run the backend

Use .NET SDK 10.0.404, selected by `global.json`. In a new PowerShell terminal,
run the following from the project directory:

```powershell
dotnet restore backend.tests/Aimscams.Enterprise.Api.Tests.csproj --locked-mode
dotnet test backend.tests/Aimscams.Enterprise.Api.Tests.csproj --no-restore
.\tools\start-enterprise-db.ps1
.\tools\start-enterprise-api.ps1
```

If the current terminal cannot find `dotnet`, open a new terminal or use
`C:\Users\atili\.dotnet\dotnet.exe` on the configured development machine.
Always use `tools\start-enterprise-api.ps1` for local integration work. It
verifies the enterprise cluster and runtime role before starting the API;
starting with `dotnet run` directly bypasses those checks. The API listens
locally on port 5042.
`/health/live` checks that the application responds. `/health/ready` also
checks the configured PostgreSQL connection through EF Core. Without a
connection, readiness returns HTTP 503. These endpoints do not establish that
the application or database schema is ready for production.

Configure the `ConnectionStrings:Enterprise` setting outside source control,
for example with the `ConnectionStrings__Enterprise` environment variable.
Use the isolated enterprise development database and its restricted runtime
role, not the original database or a migration owner. Do not commit credentials
or enter them in shell history. The test suite's failure cases do not require a
database. No schema or migrations are created automatically.
The health endpoints are unauthenticated; restrict access at deployment.
Authentication endpoints exist but are not yet production-ready. Client APIs
deny all access until scoped authorization is implemented.

The email OTP verifier requires `EmailChallenge:VerifierKey` (environment
variable `EmailChallenge__VerifierKey`): a base64-encoded, cryptographically
random secret of at least 32 bytes. Generate it using a secure random number
generator and supply it through a secret manager, never in source control or
shell history. Use the same secret across application instances; changing it
invalidates outstanding OTP challenges. A missing, invalid or all-zero key
prevents the OTP service from resolving. Key validation cannot guarantee that
the supplied secret was generated with sufficient entropy.

See [COPYRIGHT.md](COPYRIGHT.md) for the project copyright notice.

## Safety boundaries

- Never write to the original application's repository or database as part of
  enterprise development. Do not copy real customer data into development.
- Preserve monetary values in integer minor units until the monetary model and
  rounding rules are explicitly reconciled.
- Do not treat unverified audit findings or existing defects as desired behavior.
- Confirm financial and regulatory business rules before implementing them.
- Production deployment and data cutover require explicit approval.

The audit documents currently live outside this repository under
`C:\Users\atili\AIMSCAMS-*.md`. Do not add credentials or sensitive audit
material to this repository.

## Quality checks

The project rules and the exact required commands are in
[CONSTRAINTS.md](CONSTRAINTS.md). `npm run lint` runs Biome on the frontend
and its tests. `npm test` includes desktop and mobile accessibility smoke
checks. The GitHub Actions workflow runs frontend and backend checks without
deploying or using local databases. Check the actual GitHub Actions run for
the branch before reporting its result.

CodeRabbit is an advisory reviewer for this repository. Its comments do not
gate merges; the GitHub Actions checks remain the required gates. The
configuration is in [.coderabbit.yaml](.coderabbit.yaml), with setup and
evaluation notes in [docs/coderabbit.md](docs/coderabbit.md).
