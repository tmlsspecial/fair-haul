#!/bin/sh
# Remove test (non-demo) drivers, their statements and any carriers they created. LOCAL database only.
set -eu
URL="${LOCAL_DATABASE_URL:-postgres://fairhaul:fairhaul@localhost:5432/fairhaul}"
case "$URL" in *@localhost:*|*@127.0.0.1:*) ;; *) echo "refusing: not a local database" >&2; exit 1 ;; esac
psql "$URL" -q -v ON_ERROR_STOP=1 <<SQL
DELETE FROM drivers WHERE is_demo = false;
DELETE FROM settings WHERE key IN ('stars_program', 'stars_store');  -- the star program starts every run switched off
DELETE FROM otp_codes;
DELETE FROM carriers WHERE is_demo = false AND id NOT IN (SELECT carrier_id FROM statements WHERE carrier_id IS NOT NULL);
SELECT (SELECT count(*) FROM drivers) AS drivers, (SELECT count(*) FROM carriers) AS carriers, (SELECT count(*) FROM statements) AS statements;
SQL
