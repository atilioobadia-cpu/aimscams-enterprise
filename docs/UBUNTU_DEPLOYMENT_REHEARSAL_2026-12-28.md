# Ubuntu 24.04 deployment compatibility check (2026-12-28)

Target: netcup VPS 1000 G12.5 (4 vCPU, 8 GB RAM, 128 GB SSD, Ubuntu 24.04 LTS).
Rehearsal: WSL 2 Ubuntu 24.04 with systemd, isolated database `aimscams_rehearsal` on `127.0.0.1:5432`. No production data, domain, SMTP credentials, or VPS access were used.

## Verdict

The application is compatible with Ubuntu 24.04 and the netcup VPS 1000. Two Linux-specific build blockers were found and resolved in the repository; the full host stack was then deployed and verified in WSL Ubuntu 24.04.

## Compatibility findings

| Area | Finding | Resolution |
|---|---|---|
| Frontend build | `package.json` pinned `@rollup/rollup-win32-x64-msvc@^5.0.4`, causing `npm ci` to fail on Linux with `EBADPLATFORM` | Removed the Windows-only direct dependency; `npm ci` and `npm run build` pass on both Windows and Ubuntu 24.04 (Rollup installs the native Linux binary as an optional dependency) |
| .NET SDK | `global.json` pins SDK `10.0.404` with `rollForward: latestPatch`; Ubuntu 24.04 apt provides `dotnet-sdk-10.0` `10.0.116` | Install .NET SDK 10.0.404+ from the Microsoft Ubuntu 24.04 feed when publishing on the VPS, or publish on a compatible host and install only `aspnetcore-runtime-10.0` on the VPS |
| Windows-only code | `DataProtection:KeyRingPath` and DPAPI are guarded by `OperatingSystem.IsWindows()` and are not configured on Linux; all other file paths use `LocalApplicationData` (`$HOME/.local/share`) | Systemd sets a persistent `HOME=/var/lib/aimscams`; no Windows-only code executes on Linux |
| Cookie security | Production uses `CookieSecurePolicy.Always` | Terminate TLS with Certbot before allowing sign-in; HTTP-only cannot keep a session |
| Proxy headers | `Security:TrustedProxies` and `RateLimiting:TrustedProxies` are read by IP-binding and rate-limit middleware | Set both to `127.0.0.1` and `::1` behind local Nginx |
| PostgreSQL | Stock Ubuntu 24.04 ships PostgreSQL 16; PGDG provides 17 | `setup.sh` registers PGDG if absent and skips if already configured (avoids `Signed-By` conflicts); tuned `postgresql-aimscams.conf` for 8 GB RAM |
| Nginx | WSL image includes other `listen 80` server blocks and may not include `sites-enabled` | Install site in `/etc/nginx/conf.d/aimscams-enterprise.conf`, remove default site, keep `/health/` loopback-only |
| Fresh-server prerequisites | `deploy.sh` needs Node.js/npm and the README needs Certbot; Ubuntu 24.04 apt ships EOL Node 18 | `setup.sh` installs Node.js 24 LTS with npm from NodeSource, plus `certbot` and `python3-certbot-nginx` |
| In-app backup | `BackupService.cs` defaults to Windows `pg_dump.exe` path, port 55440, and dev database | `env.template` sets Linux `Backup__*` keys; `setup.sh` creates the in-app backup directory; daily systemd timer remains the primary backup |
| Migrations on existing data | EF migrations can alter a populated database | `deploy.sh` creates a verified `pre-migration_*.dump` on every run and requires `AIMSCAMS_CONFIRM_MIGRATE=1` when migrations are already applied |

## Rehearsal evidence (WSL Ubuntu 24.04, systemd active)

- `npm ci` + `npm run build` in Ubuntu: PASS (Node 24.22.3).
- `dotnet publish` in Ubuntu: PASS (SDK 10.0.404).
- `sudo bash deploy/linux/setup.sh`: PASS; created `aimscams_migrator`, `aimscams_app`, database `aimscams_rehearsal`, grants, systemd units, backup timer, PostgreSQL tuning, Nginx site.
- `sudo bash deploy/linux/deploy.sh`: PASS; EF migrations applied (including `AddFixedAssetRegister`, `AddFinancialTransactionChannel`, `AddCashBankAccountChannel`), API published to `/opt/aimscams-enterprise/api`, frontend to `/opt/aimscams-enterprise/www`.
- `http://127.0.0.1:5043/health/live`: `200 Healthy`.
- `http://127.0.0.1:5043/health/ready`: `200 Healthy` with rehearsal-only syntactically valid SMTP and generated 32-byte verifier key.
- `http://127.0.0.1/` and built JS/CSS assets: `200`.
- `http://127.0.0.1/api/auth/me`: `401` (expected unauthenticated response through Nginx proxy).
- `http://127.0.0.1/health/live` via Nginx: `200` on loopback.
- `/usr/local/sbin/aimscams-backup`: verified custom-format `pg_dump` archive in `/var/backups/aimscams-enterprise`.
- `/etc/aimscams-enterprise/env` and `migrator.env`: mode `0600`, root owned; no credentials in repository, logs, or shell history.

## Deployment pack

Files added under `deploy/linux/`: `README.md`, `env.template`, `setup.sh`, `deploy.sh`, `backup.sh`, `env-functions.sh`, `aimscams-api.service`, `aimscams-backup.service`, `aimscams-backup.timer`, `nginx-site.conf`, `postgresql-aimscams.conf`.

## Still required before production

- Provision netcup VPS 1000 with Ubuntu 24.04 and SSH key; choose data center (fixed after order).
- Domain DNS and Certbot TLS (`sudo certbot --nginx -d <domain>`).
- Real SMTP provider, sender identity, SPF/DKIM, and valid 32-byte base64 `EmailChallenge:VerifierKey`.
- Decide whether to publish on the VPS with Microsoft-feed .NET SDK 10.0.404+ or upload prebuilt artifacts.
- Provision the first administrator and approved configuration deliberately; migrations create schema only.
- Off-VPS encrypted backup copy and restore rehearsal.
