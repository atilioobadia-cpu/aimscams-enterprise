#!/usr/bin/env bash
# Build, publish, migrate and restart AIMSCAMS Enterprise on Ubuntu 24.04.
# Usage: deploy.sh [SOURCE_DIR]   (default: /opt/aimscams-enterprise/source)
set -euo pipefail

script_dir=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
# shellcheck source=env-functions.sh
. "$script_dir/env-functions.sh"

SOURCE_DIR=${1:-/opt/aimscams-enterprise/source}
ENV_FILE=${AIMSCAMS_ENV_FILE:-/etc/aimscams-enterprise/env}
MIGRATOR_ENV=/etc/aimscams-enterprise/migrator.env
APP_ROOT=/opt/aimscams-enterprise

fail() { printf 'deploy: %s\n' "$1" >&2; exit 1; }
umask 022

[ "$(id -u)" -eq 0 ] || fail "must run as root"
[ -f "$ENV_FILE" ] || fail "missing $ENV_FILE"
[ -f "$MIGRATOR_ENV" ] || fail "missing $MIGRATOR_ENV (run setup.sh first)"
[ -d "$SOURCE_DIR" ] || fail "missing source directory $SOURCE_DIR"
command -v dotnet >/dev/null 2>&1 || fail "dotnet is not installed"
command -v node >/dev/null 2>&1 || fail "node is not installed"
command -v npm >/dev/null 2>&1 || fail "npm is not installed"

cd "$SOURCE_DIR"
# global.json requires SDK 10.0.404+ (rollForward: latestPatch).
# Ubuntu 24.04 apt ships 10.0.116, which cannot build this repo.
(cd "$SOURCE_DIR" && dotnet --version >/dev/null 2>&1) || \
    fail "compatible .NET SDK not found; install 10.0.404+ from the Microsoft Ubuntu 24.04 feed, or publish backend artifacts on a compatible host and skip dotnet publish"
npm ci
npm run build

staging="$APP_ROOT/api.next"
rm -rf "$staging"
dotnet publish backend/Aimscams.Enterprise.Api.csproj --configuration Release --output "$staging" --nologo
chmod -R a+rX "$staging"

migrator_conn=$(aimscams_read_env_value "$MIGRATOR_ENV" ConnectionStrings__Enterprise) || fail "invalid $MIGRATOR_ENV"
aimscams_parse_connection "$migrator_conn"
for key in Host Port Database Username Password; do
    [ -n "${AIMS_CONN[$key]:-}" ] || fail "migrator connection string is missing $key"
done

# Always take a verified snapshot before applying migrations.
backup_tmp=$(mktemp -d)
trap 'rm -rf "$backup_tmp"' EXIT
umask 077
printf '%s:%s:%s:%s:%s\n' \
    "${AIMS_CONN[Host]}" "${AIMS_CONN[Port]}" "${AIMS_CONN[Database]}" \
    "${AIMS_CONN[Username]}" "${AIMS_CONN[Password]}" > "$backup_tmp/.pgpass"
chmod 0600 "$backup_tmp/.pgpass"
umask 022
install -d -m 0700 /var/backups/aimscams-enterprise
snapshot="/var/backups/aimscams-enterprise/pre-migration_$(date +%Y%m%dT%H%M%S).dump"
if ! PGPASSFILE="$backup_tmp/.pgpass" pg_dump \
    --host="${AIMS_CONN[Host]}" --port="${AIMS_CONN[Port]}" \
    --username="${AIMS_CONN[Username]}" --dbname="${AIMS_CONN[Database]}" \
    --format=custom --file="$snapshot"; then
    rm -f "$snapshot"
    fail "pre-migration backup failed; refusing to run migrations"
fi
chmod 0600 "$snapshot"
pg_restore --list "$snapshot" >/dev/null || fail "pre-migration backup verification failed"

encryption_passphrase=$(aimscams_read_env_value "$ENV_FILE" Backup__EncryptionPassphrase 2>/dev/null || true)
if [ -n "$encryption_passphrase" ] && ! printf '%s' "$encryption_passphrase" | grep -q 'REPLACE_WITH_'; then
    encrypted_snapshot="${snapshot}.gpg"
    if printf '%s' "$encryption_passphrase" | gpg --batch --yes --passphrase-fd 0 \
        --symmetric --cipher-algo AES256 --output "$encrypted_snapshot" "$snapshot"; then
        if printf '%s' "$encryption_passphrase" | gpg --batch --quiet --passphrase-fd 0 \
            --decrypt "$encrypted_snapshot" >/dev/null 2>&1; then
            rm -f "$snapshot"
            chmod 0600 "$encrypted_snapshot"
            snapshot="$encrypted_snapshot"
            printf 'deploy: encrypted and verified pre-migration backup %s\n' "$snapshot"
        else
            rm -f "$encrypted_snapshot"
            fail "encrypted pre-migration backup verification failed; refusing to run migrations"
        fi
    else
        rm -f "$encrypted_snapshot"
        fail "pre-migration backup encryption failed; refusing to run migrations"
    fi
elif [ "${AIMSCAMS_REQUIRE_ENCRYPTED_BACKUP:-0}" = "1" ]; then
    rm -f "$snapshot"
    fail "Backup__EncryptionPassphrase is required when AIMSCAMS_REQUIRE_ENCRYPTED_BACKUP=1"
else
    printf 'deploy: WARNING - Backup__EncryptionPassphrase is empty; pre-migration backup %s is UNENCRYPTED!\n' "$snapshot" >&2
fi
printf 'deploy: verified pre-migration backup %s\n' "$snapshot"

migration_table_exists=$(PGPASSFILE="$backup_tmp/.pgpass" psql -w \
    --host="${AIMS_CONN[Host]}" --port="${AIMS_CONN[Port]}" \
    --username="${AIMS_CONN[Username]}" --dbname="${AIMS_CONN[Database]}" \
    -tAc "SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = '__EFMigrationsHistory');")
if [ "$migration_table_exists" = "t" ]; then
    migration_count=$(PGPASSFILE="$backup_tmp/.pgpass" psql -w \
        --host="${AIMS_CONN[Host]}" --port="${AIMS_CONN[Port]}" \
        --username="${AIMS_CONN[Username]}" --dbname="${AIMS_CONN[Database]}" \
        -tAc 'SELECT count(*) FROM "__EFMigrationsHistory"')
else
    migration_count=0
fi
if [ "$migration_count" != "0" ] && [ "${AIMSCAMS_CONFIRM_MIGRATE:-}" != "1" ]; then
    fail "database already has $migration_count applied migrations; review pending migrations and the backup, then re-run with AIMSCAMS_CONFIRM_MIGRATE=1"
fi

env -u ASPNETCORE_ENVIRONMENT \
    DOTNET_ENVIRONMENT=Production \
    ConnectionStrings__Enterprise="$migrator_conn" \
    dotnet "$staging/Aimscams.Enterprise.Api.dll" --migrate

[ ! -d "$APP_ROOT/api.prev" ] || rm -rf "$APP_ROOT/api.prev"
[ ! -d "$APP_ROOT/api" ] || mv "$APP_ROOT/api" "$APP_ROOT/api.prev"
mv "$staging" "$APP_ROOT/api"

rm -rf "$APP_ROOT/www"
install -d -m 0755 "$APP_ROOT/www"
cp -a "$SOURCE_DIR/dist/." "$APP_ROOT/www/"
chmod -R a+rX "$APP_ROOT/www"

if [ -d /run/systemd/system ]; then
    systemctl restart aimscams-api
    for attempt in $(seq 1 15); do
        if curl -fsS http://127.0.0.1:5043/health/live >/dev/null 2>&1; then
            break
        fi
        if [ "$attempt" = "15" ]; then
            fail "API liveness check failed after 30s; inspect journalctl -u aimscams-api"
        fi
        sleep 2
    done
    if curl -fsS http://127.0.0.1:5043/health/ready >/dev/null; then
        printf 'deploy: API is live and ready\n'
    else
        printf 'deploy: API is live but /health/ready is unhealthy (check SMTP and verifier key)\n' >&2
    fi
else
    printf 'deploy: artifacts and migrations updated; systemd is not active, start the API manually\n'
fi
