#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
DB_NAME="${ONBOARDING_TEST_DB:-awg_onboarding_test}"
PSQL=(sudo -u postgres psql -v ON_ERROR_STOP=1)

"${PSQL[@]}" -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${DB_NAME}' AND pid <> pg_backend_pid();" >/dev/null || true
"${PSQL[@]}" -c "DROP DATABASE IF EXISTS ${DB_NAME};"
"${PSQL[@]}" -c "CREATE DATABASE ${DB_NAME};"

run_sql() {
  sudo -u postgres psql -v ON_ERROR_STOP=1 -d "${DB_NAME}" "$@"
}

run_sql -f "${ROOT}/scripts/onboarding-db/standin.sql"
run_sql -f "${ROOT}/supabase/migrations/customer_and_team_onboarding.sql"
run_sql -f "${ROOT}/supabase/migrations/customer_and_team_onboarding.sql"
run_sql -f "${ROOT}/scripts/onboarding-db/assert.sql"

# Zwei gleichzeitige Erst-Logins derselben Firma dürfen die Nummer nicht verdoppeln
# und den Login nicht blockieren.
sudo -u postgres psql -v ON_ERROR_STOP=1 -d "${DB_NAME}" <<'SQL' &
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', false);
select public.assign_company_kundennummer('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
SQL
sudo -u postgres psql -v ON_ERROR_STOP=1 -d "${DB_NAME}" <<'SQL' &
set role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', false);
select public.assign_company_kundennummer('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
SQL
wait

COUNT="$(sudo -u postgres psql -d "${DB_NAME}" -tAc "select count(distinct kundennummer) from public.companies where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' and kundennummer ~ '^\\d{8}$'")"
if [ "${COUNT}" != "1" ]; then
  echo "concurrent assign failed: ${COUNT}"
  exit 1
fi

echo "onboarding db tests passed"
