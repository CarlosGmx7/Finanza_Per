#!/usr/bin/env bash
# Runs the DB tests against a throwaway Postgres 16 cluster.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PGBIN=/usr/lib/postgresql/16/bin
PORT=54329
TMP="$(mktemp -d /tmp/finanza-pg.XXXXXX)"
chmod 755 "$TMP"
chown postgres "$TMP"
DATA="$TMP/data"

cleanup() {
  runuser -u postgres -- "$PGBIN/pg_ctl" -D "$DATA" -m immediate stop >/dev/null 2>&1 || true
  rm -rf "$TMP"
}
trap cleanup EXIT

runuser -u postgres -- "$PGBIN/initdb" -D "$DATA" -A trust -U postgres >/dev/null
runuser -u postgres -- "$PGBIN/pg_ctl" -D "$DATA" -w -l "$TMP/pg.log" \
  -o "-p $PORT -c listen_addresses=localhost -c unix_socket_directories=$TMP" start >/dev/null

export DATABASE_URL="postgres://postgres@localhost:$PORT/postgres"
PSQL=("$PGBIN/psql" "$DATABASE_URL" -v ON_ERROR_STOP=1 -q)
"${PSQL[@]}" -f "$ROOT/tests/db/auth-stub.sql"
for f in "$ROOT"/supabase/migrations/*.sql; do "${PSQL[@]}" -f "$f"; done

cd "$ROOT"
npx vitest run --config vitest.db.config.mts
