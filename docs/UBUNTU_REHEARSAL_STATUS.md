# Ubuntu rehearsal status (2026-12-03)

## Current local deployment

The WSL rehearsal is running in the Ubuntu 24.04 distribution. It is isolated
from the Windows enterprise database and from any production system.

| Component | Address or location | Status |
|---|---|---|
| Browser frontend (Vite) | `http://127.0.0.1:5173/` | Serving the login page |
| ASP.NET Core API | `http://127.0.0.1:5043/` | Liveness returns 200 |
| PostgreSQL 17.12 | `127.0.0.1:55441` | Running; separate local development cluster |
| Database | `aimscams_enterprise_dev` | 36 EF migrations applied |

The frontend is served from `/home/atilio/aimscams-enterprise` in WSL and its
Vite proxy points to the WSL API on port 5043. The API connects as the restricted
`aimscams_app` role; migrations were applied separately as
`aimscams_migrator`. PostgreSQL listens on loopback only.

The sign-in page is visible in the browser, but this is not an authenticated
application session. `/health/ready` currently returns 503 because SMTP settings
are not configured in WSL. The API's development-only
`/health/email-configuration` endpoint confirms those SMTP settings are missing.
No administrator account was provisioned, and no default credentials were
created. Email OTP and protected application pages therefore are not ready to
use.

Local WSL development credentials and the OTP verifier key are stored outside
the repository at `~/.config/aimscams-enterprise/wsl-dev.json` with owner-only
permissions. Do not copy them into source control or use them for production.

## Verification

- Browser loaded the login form from `http://127.0.0.1:5173/`.
- The frontend's proxied `/api/auth/me` request reached the WSL API and returned
  401 while logged out (expected).
- `http://127.0.0.1:5043/health/live` returned 200.
- The database's runtime role successfully queried the migration history (36).
- `/health/ready` returned 503 because SMTP configuration is missing.
- Earlier WSL dependency checks passed for TypeScript typecheck and the .NET 10
  backend build. No sign-in or business workflow has been accepted by this
  deployment.

## Manual start commands after a WSL restart

The commands below assume the project files and private development credentials
remain in the paths above.

```sh
# Start the isolated PostgreSQL cluster.
pg_ctl -D "$HOME/aimscams-enterprise-pgdata" \
  -l "$HOME/aimscams-enterprise-postgres.log" \
  -o "-h 127.0.0.1 -p 55441 -k $HOME/aimscams-enterprise-pgsocket" \
  -w start

# Activate the project copy's Node.js 24 and start Vite.
export NVM_DIR=/home/unix/.nvm
. "$NVM_DIR/nvm.sh"
nvm use 24
cd "$HOME/aimscams-enterprise"
npm run dev -- --host 127.0.0.1 --port 5173
```

In a second WSL terminal, start the API with the private runtime database
password and OTP verifier key loaded from the owner-only file:

```sh
python3 "$HOME/.local/bin/aimscams-start-api.py"
```

The script binds the API to loopback port 5043. Do not copy its private
configuration into shell history or source control. SMTP configuration and an
authorized development administrator must be arranged before sign-in can be
exercised.

## Known acceptance and deployment limits

- This is a local rehearsal, not a public or production deployment.
- SMTP delivery and OTP login have not been configured or verified.
- No development administrator or sample financial data has been created.
- The repository's outstanding acceptance items remain tracked in
  `docs/replication/BLOCKERS_AND_DECISIONS.md` and the acceptance register.
- A healthy liveness endpoint does not imply the reporting, financial, or
  authentication workflows are production-ready.
