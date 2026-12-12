#!/bin/sh
set -eu

script_dir=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
. "$script_dir/activate-wsl.sh"

printf 'Node.js: '
node --version
printf 'npm: '
npm --version
printf 'npm cache: '
npm config get cache
printf '.NET SDK: '
dotnet --version
printf 'PostgreSQL client: '
psql --version
