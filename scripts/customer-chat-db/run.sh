#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
DB_NAME="${CHAT_TEST_DB:-awg_chat_test}"
PSQL=(sudo -u postgres psql -v ON_ERROR_STOP=1)

"${PSQL[@]}" -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${DB_NAME}' AND pid <> pg_backend_pid();" >/dev/null || true
"${PSQL[@]}" -c "DROP DATABASE IF EXISTS ${DB_NAME};"
"${PSQL[@]}" -c "CREATE DATABASE ${DB_NAME};"

run_sql() {
  sudo -u postgres psql -v ON_ERROR_STOP=1 -d "${DB_NAME}" "$@"
}

run_sql -f "${ROOT}/scripts/onboarding-db/standin.sql"
run_sql -f "${ROOT}/supabase/migrations/customer_chat.sql"
run_sql -f "${ROOT}/supabase/migrations/customer_chat.sql"
run_sql -f "${ROOT}/supabase/migrations/chat_hide_conversations.sql"
run_sql -f "${ROOT}/supabase/migrations/chat_hide_conversations.sql"
run_sql -f "${ROOT}/scripts/customer-chat-db/seed.sql"
run_sql -f "${ROOT}/scripts/customer-chat-db/assert.sql"

echo "customer chat db tests passed"
