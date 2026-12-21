#!/bin/sh
# Applies pending Prisma migrations (API container only) and then execs the CMD.
set -e

if [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
  echo "[entrypoint] Running database migrations..."
  npx prisma migrate deploy
fi

exec "$@"
