#!/bin/sh
# Run the tests that need a real database (the star ledger) against a throwaway LOCAL database.
# Usage: sh scripts/qa/db-tests.sh
set -eu
APP="$(cd "$(dirname "$0")/../.." && pwd)"
LOCAL="postgres://fairhaul:fairhaul@localhost:5432"
psql "$LOCAL/postgres" -q -c "DROP DATABASE IF EXISTS fairhaul_test" -c "CREATE DATABASE fairhaul_test OWNER fairhaul"
cd "$APP"
DATABASE_URL="$LOCAL/fairhaul_test" node scripts/migrate.mjs 2>&1 | grep -E "migrations applied|Couldn't" || true
DATABASE_URL="$LOCAL/fairhaul_test" FAIRHAUL_DB_TESTS=1 npx vitest run src/lib/star-program.db.test.ts "$@"
