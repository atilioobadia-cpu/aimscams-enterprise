#!/bin/sh
# Source this file in an Ubuntu shell to use the enterprise-specific tools.

if [ ! -x "$HOME/.local/share/aimscams-dotnet/dotnet" ] ||
   [ ! -x "$HOME/.local/share/aimscams-node24/bin/node" ] ||
   [ ! -x /usr/lib/postgresql/17/bin/psql ]; then
  printf '%s\n' 'Enterprise .NET, Node.js or PostgreSQL 17 tools are missing.' >&2
  return 1
fi

if [ ! -d /mnt/f/DevCache/npm ]; then
  printf '%s\n' 'The configured npm cache at /mnt/f/DevCache/npm is unavailable.' >&2
  return 1
fi

DOTNET_ROOT="$HOME/.local/share/aimscams-dotnet"
PATH="$HOME/.local/share/aimscams-node24/bin:$DOTNET_ROOT:/usr/lib/postgresql/17/bin:$PATH"
npm_config_cache=/mnt/f/DevCache/npm
export DOTNET_ROOT PATH npm_config_cache
