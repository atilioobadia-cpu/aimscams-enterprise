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
    sleep 3
    curl -fsS http://127.0.0.1:5043/health/live >/dev/null || fail "API liveness check failed"
    if curl -fsS http://127.0.0.1:5043/health/ready >/dev/null; then
        printf 'deploy: API is live and ready\n'
    else
        printf 'deploy: API is live but /health/ready is unhealthy (check SMTP and verifier key)\n' >&2
    fi
else
    printf 'deploy: artifacts and migrations updated; systemd is not active, start the API manually\n'
fi
