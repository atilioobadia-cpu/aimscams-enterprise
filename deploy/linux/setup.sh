#!/usr/bin/env bash
# Idempotent Ubuntu 24.04 host setup for AIMSCAMS Enterprise.
# Target: netcup VPS 1000 (4 vCPU, 8 GB RAM, 128 GB SSD), also usable for WSL rehearsal.
# Requires root and a populated /etc/aimscams-enterprise/env (mode 0600).
set -euo pipefail

script_dir=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
# shellcheck source=env-functions.sh
. "$script_dir/env-functions.sh"

ENV_FILE=${AIMSCAMS_ENV_FILE:-/etc/aimscams-enterprise/env}
APP_ROOT=/opt/aimscams-enterprise
DATA_HOME=/var/lib/aimscams
BACKUP_DIR=/var/backups/aimscams-enterprise
MIGRATOR_ENV=/etc/aimscams-enterprise/migrator.env

fail() { printf 'setup: %s\n' "$1" >&2; exit 1; }
umask 022
sql_quote() { printf '%s' "$1" | sed "s/'/''/g"; }
ident_quote() { printf '%s' "$1" | sed 's/"/""/g'; }

[ "$(id -u)" -eq 0 ] || fail "must run as root"
grep -q 'VERSION_ID="24.04"' /etc/os-release || fail "Ubuntu 24.04 is required"

[ -f "$ENV_FILE" ] || fail "missing $ENV_FILE (copy env.template, fill secrets, chmod 0600)"
[ "$(stat -c %a "$ENV_FILE")" = "600" ] || fail "$ENV_FILE must have mode 0600"
grep -q 'REPLACE_WITH_' "$ENV_FILE" && fail "$ENV_FILE still contains REPLACE_WITH_ placeholders"

connection=$(aimscams_read_env_value "$ENV_FILE" ConnectionStrings__Enterprise) || fail "ConnectionStrings__Enterprise not found"
aimscams_parse_connection "$connection"
for key in Host Port Database Username Password; do
    [ -n "${AIMS_CONN[$key]:-}" ] || fail "connection string is missing $key"
done
[ "${AIMS_CONN[Host]}" = "127.0.0.1" ] || fail "this setup expects PostgreSQL on 127.0.0.1"
[ "${AIMS_CONN[Port]}" = "5432" ] || fail "this setup expects PostgreSQL on port 5432"

export DEBIAN_FRONTEND=noninteractive
apt-get update -qq

# Ubuntu 24.04 ships PostgreSQL 16; PGDG provides 17. Skip registration if an
# existing PGDG source is already configured (WSL rehearsal uses a different key path).
if ! grep -Rqs 'apt.postgresql.org/pub/repos/apt' /etc/apt/sources.list.d /etc/apt/sources.list 2>/dev/null; then
    install -d -m 0755 /usr/share/keyrings
    curl -fsSL https://www.postgresql.org/media/keys/ACCC4CF8.asc |
        gpg --dearmor -o /usr/share/keyrings/pgdg.gpg
    printf '%s\n' 'deb [signed-by=/usr/share/keyrings/pgdg.gpg] https://apt.postgresql.org/pub/repos/apt noble-pgdg main' \
        > /etc/apt/sources.list.d/pgdg.list
    apt-get update -qq
fi

# Node.js 24 LTS (includes npm) from NodeSource; Ubuntu's apt nodejs 18 is EOL.
if ! grep -Rqs 'deb.nodesource.com/node_24.x' /etc/apt/sources.list.d 2>/dev/null; then
    curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key |
        gpg --dearmor -o /usr/share/keyrings/nodesource.gpg
    printf '%s\n' 'deb [signed-by=/usr/share/keyrings/nodesource.gpg] https://deb.nodesource.com/node_24.x nodistro main' \
        > /etc/apt/sources.list.d/nodesource.list
    apt-get update -qq
fi

# Verify LUKS encryption is available (recommended for production data at rest).
if command -v cryptsetup >/dev/null 2>&1 && lsblk -o FSTYPE 2>/dev/null | grep -q crypt; then
    echo "setup: LUKS encryption detected on a mounted volume."
else
    echo "setup: WARNING - No LUKS-encrypted volume detected. Data at rest is NOT encrypted."
    echo "setup: For production, configure LUKS full-disk encryption before deployment."
    echo "setup: See: https://help.ubuntu.com/community/EncryptedFilesystemHowto"
fi

apt-get install -y -qq nginx postgresql-17 aspnetcore-runtime-10.0 \
    nodejs certbot python3-certbot-nginx curl ca-certificates gnupg

if ! id -u aimscams >/dev/null 2>&1; then
    useradd --system --home-dir "$DATA_HOME" --shell /usr/sbin/nologin aimscams
fi

install -d -m 0750 -o aimscams -g aimscams "$DATA_HOME"
install -d -m 0700 -o aimscams -g aimscams "$DATA_HOME/.aspnet"
install -d -m 0700 -o aimscams -g aimscams "$DATA_HOME/.local/share/AIMSCAMS-Enterprise/backups"
install -d -m 0750 -o root -g root "$APP_ROOT/api" "$APP_ROOT/www"
install -d -m 0700 -o root -g root "$BACKUP_DIR"

install -m 0644 "$script_dir/postgresql-aimscams.conf" /etc/postgresql/17/main/conf.d/aimscams.conf

# Run PostgreSQL locally before creating roles and the database.
if [ -d /run/systemd/system ]; then
    systemctl enable --now postgresql
    systemctl reload postgresql || systemctl restart postgresql
else
    pg_ctlcluster 17 main start 2>/dev/null || true
fi

db_exists=$(sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname = '$(sql_quote "${AIMS_CONN[Database]}")'")
db_ident=$(ident_quote "${AIMS_CONN[Database]}")
db_user_ident=$(ident_quote "${AIMS_CONN[Username]}")
if [ "$db_exists" != "1" ]; then
    if [ ! -f "$MIGRATOR_ENV" ]; then
        migrator_pass=$(head -c 32 /dev/urandom | base64 -w0 | tr -d '/+=')
        umask 077
        printf 'ConnectionStrings__Enterprise=Host=127.0.0.1;Port=5432;Database=%s;Username=aimscams_migrator;Password=%s\n' \
            "${AIMS_CONN[Database]}" "$migrator_pass" > "$MIGRATOR_ENV"
    else
        migrator_conn=$(aimscams_read_env_value "$MIGRATOR_ENV" ConnectionStrings__Enterprise) || fail "invalid $MIGRATOR_ENV"
        aimscams_parse_connection "$migrator_conn"
        migrator_pass=${AIMS_CONN[Password]}
        aimscams_parse_connection "$connection"
    fi
else
    # Database exists; ensure a migrator credential file exists for later migrations.
    if [ ! -f "$MIGRATOR_ENV" ]; then
        fail "database ${AIMS_CONN[Database]} already exists but $MIGRATOR_ENV is missing; restore or recreate the migrator credential before reusing this setup"
    fi
fi

runtime_role_exists=$(sudo -u postgres psql -tAc "SELECT 1 FROM pg_roles WHERE rolname = 'aimscams_app'")
migrator_role_exists=$(sudo -u postgres psql -tAc "SELECT 1 FROM pg_roles WHERE rolname = 'aimscams_migrator'")
bootstrap_role_exists=$(sudo -u postgres psql -tAc "SELECT 1 FROM pg_roles WHERE rolname = 'aimscams_bootstrap_operator'")

if [ "$migrator_role_exists" != "1" ]; then
    [ -n "${migrator_pass:-}" ] || fail "missing migrator password"
    sudo -u postgres psql -v ON_ERROR_STOP=1 <<SQL
CREATE ROLE aimscams_migrator LOGIN PASSWORD '$(sql_quote "$migrator_pass")';
SQL
fi

# Least-privilege NOLOGIN role used only temporarily during first-administrator provisioning.
# Never grant this role to aimscams_app.
if [ "$bootstrap_role_exists" != "1" ]; then
    sudo -u postgres psql -v ON_ERROR_STOP=1 <<SQL
CREATE ROLE aimscams_bootstrap_operator NOLOGIN;
SQL
fi

if [ "$db_exists" != "1" ]; then
    sudo -u postgres psql -v ON_ERROR_STOP=1 <<SQL
CREATE DATABASE "$db_ident" OWNER aimscams_migrator;
SQL
fi

if [ "$runtime_role_exists" != "1" ]; then
    sudo -u postgres psql -v ON_ERROR_STOP=1 <<SQL
CREATE ROLE aimscams_app LOGIN PASSWORD '$(sql_quote "${AIMS_CONN[Password]}")';
SQL
fi

# Audit both newly created and pre-existing roles for least-privilege invariants.
role_audit_issues=$(sudo -u postgres psql -tAc "
SELECT string_agg(issue, '; ') FROM (
    SELECT 'aimscams_app has excessive attributes (SUPERUSER/CREATEDB/CREATEROLE/BYPASSRLS)' AS issue
      FROM pg_roles WHERE rolname = 'aimscams_app' AND (rolsuper OR rolcreatedb OR rolcreaterole OR rolbypassrls)
    UNION ALL
    SELECT 'aimscams_app must not be a member of aimscams_migrator'
      WHERE pg_has_role('aimscams_app', 'aimscams_migrator', 'MEMBER')
    UNION ALL
    SELECT 'aimscams_app must not be a member of aimscams_bootstrap_operator'
      WHERE pg_has_role('aimscams_app', 'aimscams_bootstrap_operator', 'MEMBER')
    UNION ALL
    SELECT 'aimscams_migrator has excessive attributes (SUPERUSER/CREATEDB/CREATEROLE/BYPASSRLS)'
      FROM pg_roles WHERE rolname = 'aimscams_migrator' AND (rolsuper OR rolcreatedb OR rolcreaterole OR rolbypassrls)
    UNION ALL
    SELECT 'aimscams_bootstrap_operator must remain NOLOGIN without excessive attributes'
      FROM pg_roles WHERE rolname = 'aimscams_bootstrap_operator' AND (rolcanlogin OR rolsuper OR rolcreatedb OR rolcreaterole OR rolbypassrls)
) t;")
if [ -n "$role_audit_issues" ]; then
    fail "database role privilege audit failed: $role_audit_issues"
fi

sudo -u postgres psql -v ON_ERROR_STOP=1 -d "${AIMS_CONN[Database]}" <<SQL
GRANT CONNECT ON DATABASE "$db_ident" TO "$db_user_ident";
GRANT USAGE ON SCHEMA public TO "$db_user_ident";
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO "$db_user_ident";
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO "$db_user_ident";
ALTER DEFAULT PRIVILEGES FOR ROLE aimscams_migrator IN SCHEMA public
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO "$db_user_ident";
ALTER DEFAULT PRIVILEGES FOR ROLE aimscams_migrator IN SCHEMA public
    GRANT USAGE, SELECT ON SEQUENCES TO "$db_user_ident";
SQL

install -m 0644 "$script_dir/aimscams-api.service" /etc/systemd/system/aimscams-api.service
install -m 0644 "$script_dir/aimscams-backup.service" /etc/systemd/system/aimscams-backup.service
install -m 0644 "$script_dir/aimscams-backup.timer" /etc/systemd/system/aimscams-backup.timer
install -m 0444 "$script_dir/env-functions.sh" /usr/local/sbin/env-functions.sh
install -m 0550 "$script_dir/backup.sh" /usr/local/sbin/aimscams-backup

# conf.d/*.conf is included on stock Ubuntu and in WSL rehearsal images.
install -m 0644 "$script_dir/nginx-site.conf" /etc/nginx/conf.d/aimscams-enterprise.conf
[ ! -e /etc/nginx/sites-enabled/aimscams-enterprise ] || rm -f /etc/nginx/sites-enabled/aimscams-enterprise
[ ! -f /etc/nginx/sites-enabled/default ] || rm -f /etc/nginx/sites-enabled/default
nginx -t

if [ -d /run/systemd/system ]; then
    systemctl daemon-reload
    systemctl enable --now aimscams-backup.timer
    systemctl reload nginx || systemctl restart nginx
fi

printf 'setup: Ubuntu 24.04 host configured for %s\n' "${AIMS_CONN[Database]}"
printf 'setup: migrator credentials stored in %s (mode 0600, root only)\n' "$MIGRATOR_ENV"
