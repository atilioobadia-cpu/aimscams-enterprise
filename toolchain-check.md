# Toolchain check

Checked on 2026-11-14. The development tools and initial dependencies below were
verified. The enterprise business application has not yet been implemented.

| Tool | Windows | Ubuntu 24.04.4 LTS under WSL 2 |
|---|---|---|
| .NET SDK | 10.0.404 installed at `C:\Users\atili\.dotnet`; user PATH updated. | 10.0.404 at `~/.local/share/aimscams-dotnet`; activate the project tools as described below. |
| ASP.NET Core runtime | 10.0.15 | 10.0.15 |
| Node.js | 24.16.0 | 24.22.3 with project tool activation; system default remains 18.19.1. |
| npm | 11.13.0 | 11.19.1 with project tool activation; system default remains 9.2.0. |
| Git | 2.54.0.windows.1 | 2.43.0 |
| PostgreSQL client | `psql` 17.10 at `C:\Program Files\PostgreSQL\17\bin\psql.exe`; user PATH updated. | `psql` and `pg_dump` 17.12 with project tool activation. Ubuntu's previously installed client 16 remains available. |
| PostgreSQL server | An independent enterprise PostgreSQL 17 cluster was created on port 55440. The pre-existing server on port 5432 is not an enterprise database. | Native PostgreSQL 17.12 cluster `17/main` was installed, started and verified in WSL. |

Both .NET installations successfully generated and ran a separate temporary
console application. The WSL Node.js archive's SHA-256 was checked against
the official Node.js release listing before extraction. `tools/verify-wsl.sh`
successfully reported the activated WSL tool versions from this project.

New Windows terminals must be opened to receive the updated user PATH. To use
the enterprise tools in an Ubuntu shell without changing the system Node.js or
shell startup files, go to this project and run:

```sh
. ./tools/activate-wsl.sh
```

The original Node.js in Ubuntu is unchanged. Vite 7 and 8 require Node.js
20.19+ or 22.12+; the activated Node.js 24 meets that requirement. Initial
frontend dependency versions are pinned below. The activation script directs
npm's cache to `/mnt/f/DevCache/npm` and reports an error if that configured
cache location is unavailable.

The isolated audit server on Windows port 55439 was not responding at the
initial check. No attempt was made to start it or connect to the original
application database during this setup.

## Enterprise databases

- A separate PostgreSQL 17 cluster was initialized in
  `C:\Users\atili\aimscams-enterprise-pgdata`, bound to `127.0.0.1:55440`.
  It does not share a server with the original or the audit cluster.
- `aimscams_enterprise_dev` and `aimscams_enterprise_test` were created from
  `template0`. Each was verified on the separate server with zero public tables.
- SCRAM password authentication was configured and an incorrect password was
  rejected. The administrator credential is protected with Windows DPAPI in
  `C:\Users\atili\AppData\Local\AIMSCAMS-Enterprise`, outside the repository.
  Separate non-superuser development and test database owner roles and DPAPI
  credentials were created. Each owner can connect to its own database and
  was rejected from the other. These owners can manage their own schemas for
  migrations; they are not runtime roles. Separate `enterprise_dev_app` and
  `enterprise_test_app` logins were also created with protected credentials.
  Each can connect to its own database, was rejected from the other database,
  and has no `CREATE` privilege on the public schema. The databases contain no
  application tables, so no table privileges have been granted; those grants
  had to be designed and tested with the future application schema. The runtime
  roles now receive SELECT, INSERT, UPDATE and DELETE on application tables and
  USAGE/SELECT on sequences through `tools/start-enterprise-db.ps1`. The script
  also sets owner default privileges so tables added by later migrations inherit
  the same runtime DML grants. Do not copy any credentials into source control.
- EF Core and Npgsql successfully connected to the test database and verified
  its name, port and data directory with a read-only query. This initial
  smoke test used the local administrator credential. A subsequent EF Core
  read-only connection also succeeded using the restricted test runtime role
  and verified its database, port and user.
- The Windows cluster stopped unexpectedly when started from the agent
  environment; its logs showed recovery after interruption, but the cause was
  not established. A limited, interactive-user Windows scheduled task named
  `AIMSCAMS Enterprise PostgreSQL` now runs `postgres.exe` directly at user
  logon and is configured to retry failures. Manual task start succeeded, and
  `.\tools\start-enterprise-db.ps1` subsequently verified both database
  targets. After confirming no development or test connections existed, the
  server was stopped cleanly and the project script restarted the scheduled
  task and verified both database targets. The task's actual behavior after a
  Windows logoff, login or restart has not been tested; this is not proof of
  long-term reliability. The script refuses to start the server if another
  process occupies its port.
- WSL has a separate local rehearsal database
  `aimscams_enterprise_rehearsal` on PostgreSQL 17.12, stored under
  `/var/lib/postgresql/17/main`. A peer-authenticated, non-superuser `atilio`
  owns it. This is not a production deployment or a copy of original data.
  The PostgreSQL Global Development Group repository was added to Ubuntu
  after checking the published signing-key fingerprint. Installation also
  upgraded Ubuntu's `libpq5` and `postgresql-client-common`; existing packages
  were not removed. The PostgreSQL service was running at verification.

## Initial application dependencies

- React 19.3.1, React DOM 19.3.1, Vite 8.3.8, the React Vite plugin 6.3.0 and
  TypeScript 7.0.2 are pinned in the npm manifest and lockfile. The npm install
  was performed with lifecycle scripts disabled. React rendered a static
  element in Node, the Vite and TypeScript CLIs reported their versions, and a
  disposable React/TypeScript fixture built successfully with Vite. The build
  warned that its external temporary output directory would not be emptied;
  no existing directory was cleared. That fixture was a build-only check.
- The same npm lockfile was installed separately under the WSL user's cache
  directory with scripts disabled, and a disposable React/TypeScript fixture
  built successfully using Linux Node.js and Vite. It did not reuse Windows
  `node_modules` and did not verify a browser workflow.
- The actual frontend foundation now builds on Windows with `npm run build`.
  Playwright 1.65.0 verified the page in full Chromium at desktop and 320px
  widths, including its title, content, horizontal overflow and console errors.
  The local headless-shell cache lacked ICU data, so the Playwright configuration
  uses the full Chromium channel. Install that browser with
  `npx playwright install chromium --no-shell`; the Windows cache used for the
  check is `F:\DevCache\ms-playwright`. The Linux check above covered a fixture,
  not the actual frontend.
- The ASP.NET Core starter targets .NET 10 and references
  `Npgsql.EntityFrameworkCore.PostgreSQL` 10.0.3. Windows restore and build
  succeeded; a NuGet lockfile was generated. `global.json` selects SDK
  10.0.404 with patch roll-forward. An Ubuntu WSL build also
  succeeded with locked restore and separate Linux build artifacts. A transient
  WSL systemd service running as `atilio` served the starter's `Hello World!`
  response over localhost and was then stopped. An earlier transient attempt
  without an explicit working directory did not start listening; setting the
  working directory for the second attempt produced the successful result.
  This is a starter smoke test, not a deployment of business functionality.
- The backend now registers an EF Core PostgreSQL context without creating a
  schema. `/health/live` reports process liveness, while `/health/ready` checks
  the configured database connection. Automated integration tests cover
  liveness and missing or unreachable database configuration. A separate live
  HTTP check passed against the isolated test database using its restricted
  runtime role. Connectivity alone does not validate a schema or production
  readiness. The backend source also restored with its lockfile and built in
  WSL using separate Linux build artifacts. The test project's NuGet advisory
  check reported no known vulnerable packages at check time.
- The .NET SDKs were installed per user using Microsoft's installation scripts,
  not through an automatic update manager. Recheck supported versions and
  apply security updates before using them for releases.
- Initial npm and NuGet advisory checks reported no known vulnerabilities
  from their configured sources at check time. This does not establish
  production security or prevent later advisories.

Windows C: had approximately 21.53 GB free during dependency setup. The WSL
`df` figure describes the virtual filesystem, not free space on the physical
host drive.

## Later steps

- Reporting tools are not yet installed or selected. The original web
  manifest does not list Wijmo. The requested Wijmo option requires a licence
  review: [MESCIUS licensing](https://developer.mescius.com/wijmo/licensing)
  distinguishes developer, hostname, commercial and SaaS licences. Its
  [PDF viewer documentation](https://developer.mescius.com/wijmo/docs/Topics/Viewer/PDF-Viewer)
  describes a server-side PDF service, while the
  [report viewer documentation](https://developer.mescius.com/wijmo/docs/Topics/Viewer/Report-Viewer)
  describes separate report services. Confirm the exact products, licensing,
  .NET 10 compatibility and native Ubuntu support before selecting or
  deploying them. No licence or reporting service has been configured.
- Build the business frontend and backend after their requirements and controls
  are confirmed; the current files are foundations only.
- Grant and test only the table and sequence permissions the runtime roles need
  after the application schema exists; the roles currently have no table grants.
- Verify database scheduled-task behavior after an actual Windows logoff and
  logon or restart, and confirm startup and failure alerting requirements.
- Rehearse the completed enterprise deployment, backup, restore and operations
  using the Ubuntu server before any production deployment. The transient
  starter check is not a production deployment plan or a complete rehearsal.
