#!/usr/bin/env bash
# Repeatable local proof: empty Postgres + Supabase stubs, then LIVE SQL, then isolation.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
DB="${AWG_LIVE_SETUP_DB:-awg_live_setup}"
PSQL=(sudo -u postgres psql -v ON_ERROR_STOP=1)

echo "Using local Postgres database: ${DB}"
echo "This is NOT the hosted Supabase stack (Docker/Supabase CLI unavailable here)."
echo "auth, storage and vault are stubbed in scripts/live-setup/stub-supabase.sql."

sudo -u postgres psql -v ON_ERROR_STOP=1 -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${DB}' AND pid <> pg_backend_pid();" >/dev/null
sudo -u postgres dropdb --if-exists "${DB}"
sudo -u postgres createdb "${DB}"

"${PSQL[@]}" -d "${DB}" -f "${ROOT}/scripts/live-setup/stub-supabase.sql"
"${PSQL[@]}" -d "${DB}" -f "${ROOT}/supabase/live/setup.sql"
"${PSQL[@]}" -d "${DB}" -f "${ROOT}/supabase/live/verify.sql"

# Isolation helpers must be writable while the session acts as authenticated.
"${PSQL[@]}" -d "${DB}" <<'SQL'
grant execute on function auth.uid() to authenticated, anon, service_role;
SQL

"${PSQL[@]}" -d "${DB}" -f "${ROOT}/scripts/live-setup/isolation.sql"

echo "LIVE setup SQL and isolation tests finished."
