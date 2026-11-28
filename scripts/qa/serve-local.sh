#!/bin/sh
# Start the built app twice on this machine: demo data on :3100, an empty (launch-day) database on :3101.
# LOCAL only. Needs a local Postgres with the fairhaul role, `npm run build` and `npm run seed` first.
# Usage: sh scripts/qa/serve-local.sh [fresh]   ("fresh" also wipes test drivers and recreates the empty database)
set -eu
HERE="$(cd "$(dirname "$0")" && pwd)"
APP="$(cd "$HERE/../.." && pwd)"
LOCAL="postgres://fairhaul:fairhaul@localhost:5432"
if [ "${1:-}" = "fresh" ]; then
  sh "$HERE/reset-local.sh" >/dev/null
  psql "$LOCAL/postgres" -q -c "DROP DATABASE IF EXISTS fairhaul_empty" -c "CREATE DATABASE fairhaul_empty OWNER fairhaul"
  (cd "$APP" && DATABASE_URL="$LOCAL/fairhaul_empty" node scripts/migrate.mjs >/dev/null 2>&1 || true)
fi
pkill -f "next start" 2>/dev/null || true
pkill -f "next-server" 2>/dev/null || true
sleep 1
cd "$APP"
(nohup npx next start -p 3100 > /tmp/fh-seeded.log 2>&1 &)
(DATABASE_URL="$LOCAL/fairhaul_empty" nohup npx next start -p 3101 > /tmp/fh-empty.log 2>&1 &)
for p in 3100 3101; do
  i=0
  until curl -s -o /dev/null -w "%{http_code}" "http://localhost:$p/api/health" 2>/dev/null | grep -q 200; do
    i=$((i + 1)); [ "$i" -gt 40 ] && { echo "port $p did not start"; exit 1; }; sleep 1
  done
  echo "port $p up"
done
