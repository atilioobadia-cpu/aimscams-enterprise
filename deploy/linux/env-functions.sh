#!/usr/bin/env bash
# Shared parser for systemd EnvironmentFile values (semicolons are literal).
# Do not source files with untrusted content; /etc/aimscams-enterprise/env must
# remain root-owned with mode 0600.

aimscams_read_env_value() {
    local env_file=$1 key=$2 line value
    while IFS= read -r line || [ -n "$line" ]; do
        case "$line" in ''|\#*|\;*) continue ;; esac
        if [ "${line%%=*}" = "$key" ]; then
            value=${line#*=}
            case "$value" in
                \"*\") value=${value#\"}; value=${value%\"} ;;
                \'*\') value=${value#\'}; value=${value%\'} ;;
            esac
            printf '%s' "$value"
            return 0
        fi
    done < "$env_file"
    return 1
}

# Populates global associative array AIMS_CONN from a PostgreSQL connection string.
aimscams_parse_connection() {
    local connection=$1 part
    local -a parts=()
    declare -gA AIMS_CONN=()
    IFS=';' read -ra parts <<< "$connection"
    for part in "${parts[@]}"; do
        [ -n "$part" ] || continue
        AIMS_CONN["${part%%=*}"]=${part#*=}
    done
}
