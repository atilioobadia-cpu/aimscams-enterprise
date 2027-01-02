#!/usr/bin/env bash
# Daily PostgreSQL backup for AIMSCAMS Enterprise on Ubuntu 24.04.
# Reads the runtime connection string from /etc/aimscams-enterprise/env
# without printing or exposing the password in command-line arguments.
set -euo pipefail

script_dir=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
# shellcheck source=env-functions.sh
. "$script_dir/env-functions.sh"

ENV_FILE=${AIMSCAMS_ENV_FILE:-/etc/aimscams-enterprise/env}
BACKUP_DIR=${AIMSCAMS_BACKUP_DIR:-/var/backups/aimscams-enterprise}
RETENTION_DAYS=${AIMSCAMS_BACKUP_RETENTION_DAYS:-30}
STATUS_LOG=/var/lib/aimscams/.local/share/AIMSCAMS-Enterprise/backup.log

log_status() {
    install -d -m 0755 "$(dirname "$STATUS_LOG")"
    printf '%s %s\n' "$(date -Iseconds)" "$1" >> "$STATUS_LOG"
    chmod 0644 "$STATUS_LOG"
}

fail() {
    printf '%s\n' "backup: $1" >&2
    log_status "[ERROR] $1"
    exit 1
}

[ "$(id -u)" -eq 0 ] || fail "must run as root"
[ -r "$ENV_FILE" ] || fail "missing or unreadable $ENV_FILE"

connection=$(aimscams_read_env_value "$ENV_FILE" ConnectionStrings__Enterprise) || fail "ConnectionStrings__Enterprise not found"
aimscams_parse_connection "$connection"
declare -A db=()
for key in Host Port Database Username Password; do
    db["$key"]=${AIMS_CONN[$key]:-}
    [ -n "${db[$key]}" ] || fail "connection string is missing $key"
done

install -d -m 0700 "$BACKUP_DIR"
stamp=$(date +%Y%m%dT%H%M%S)
prefix=${AIMSCAMS_BACKUP_PREFIX:-${db[Database]}}
target="$BACKUP_DIR/${prefix}_${stamp}.dump"
tmpdir=$(mktemp -d)
trap 'rm -rf "$tmpdir"' EXIT
pgpass="$tmpdir/.pgpass"
umask 077
printf '%s:%s:%s:%s:%s\n' "${db[Host]}" "${db[Port]}" "${db[Database]}" "${db[Username]}" "${db[Password]}" > "$pgpass"
chmod 0600 "$pgpass"

if PGPASSFILE="$pgpass" pg_dump \
    --host="${db[Host]}" \
    --port="${db[Port]}" \
    --username="${db[Username]}" \
    --dbname="${db[Database]}" \
    --format=custom \
    --file="$target"; then
    if ! pg_restore --list "$target" >/dev/null; then
        rm -f "$target"
        fail "backup archive failed verification"
    fi

    # Encrypt the verified backup with GPG (symmetric, AES-256).
    # Passphrase is read from Backup__EncryptionPassphrase in the env file.
    # If not set, the backup remains unencrypted (backward compatible).
    encryption_passphrase=$(aimscams_read_env_value "$ENV_FILE" Backup__EncryptionPassphrase 2>/dev/null || true)
    if [ -n "$encryption_passphrase" ] && ! printf '%s' "$encryption_passphrase" | grep -q 'REPLACE_WITH_'; then
        encrypted_target="${target}.gpg"
        if printf '%s' "$encryption_passphrase" | gpg --batch --yes --passphrase-fd 0 \
            --symmetric --cipher-algo AES256 --output "$encrypted_target" "$target"; then
            # Verify the encrypted file can be decrypted
            if printf '%s' "$encryption_passphrase" | gpg --batch --quiet --passphrase-fd 0 \
                --decrypt "$encrypted_target" >/dev/null 2>&1; then
                rm -f "$target"
                target="$encrypted_target"
                log_status "[INFO] backup archive encrypted and verified: $(basename "$target")"
            else
                rm -f "$encrypted_target"
                fail "encrypted backup verification failed"
            fi
        else
            rm -f "$encrypted_target"
            fail "backup encryption failed"
        fi
    elif [ "${AIMSCAMS_REQUIRE_ENCRYPTED_BACKUP:-0}" = "1" ]; then
        rm -f "$target"
        fail "Backup__EncryptionPassphrase is required when AIMSCAMS_REQUIRE_ENCRYPTED_BACKUP=1"
    else
        printf 'backup: WARNING - Backup__EncryptionPassphrase is empty; backup archive %s is UNENCRYPTED!\n' "$target" >&2
        log_status "[WARN] backup archive is unencrypted (Backup__EncryptionPassphrase is empty): $(basename "$target")"
    fi

    find "$BACKUP_DIR" -maxdepth 1 -type f -name '*.dump' -mtime "+$RETENTION_DAYS" -delete
    find "$BACKUP_DIR" -maxdepth 1 -type f -name '*.dump.gpg' -mtime "+$RETENTION_DAYS" -delete
    log_status "[INFO] backup archive verified: $(basename "$target")"
    printf 'backup: verified %s\n' "$target"
else
    rm -f "$target"
    fail "pg_dump failed"
fi
