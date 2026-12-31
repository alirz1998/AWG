#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
DB_NAME="${QUESTIONNAIRE_TEST_DB:-awg_questionnaire_test}"
PSQL=(sudo -u postgres psql -v ON_ERROR_STOP=1)

"${PSQL[@]}" -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${DB_NAME}' AND pid <> pg_backend_pid();" >/dev/null || true
"${PSQL[@]}" -c "DROP DATABASE IF EXISTS ${DB_NAME};"
"${PSQL[@]}" -c "CREATE DATABASE ${DB_NAME};"

run_sql() {
  sudo -u postgres psql -v ON_ERROR_STOP=1 -d "${DB_NAME}" "$@"
}

run_sql -f "${ROOT}/scripts/questionnaire-db/standin.sql"
run_sql -f "${ROOT}/supabase/migrations/questionnaire_submit_lock.sql"
run_sql -f "${ROOT}/supabase/migrations/questionnaire_submit_lock.sql"
run_sql -f "${ROOT}/scripts/questionnaire-db/assert.sql"

# Nach Freigabe und erneutem Absenden darf ein zweites Migrationslaufen die Sperre nicht aufheben
# und die gespeicherte Antwort nicht zurücksetzen.
run_sql -c "delete from public.questionnaire_submissions where project_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';"
run_sql -f "${ROOT}/supabase/migrations/questionnaire_submit_lock.sql"
UNLOCKED="$(run_sql -tAc "select count(*) from public.questionnaire_submissions where project_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'")"
ANSWER="$(run_sql -tAc "select answer from public.questionnaire_responses where project_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' and question_key = 'fokus_angebot'")"
if [ "${UNLOCKED}" != "0" ]; then
  echo "repeat migration re-locked an unlocked questionnaire: ${UNLOCKED}"
  exit 1
fi
if [ "${ANSWER}" != '{"choice":"nach-freigabe","zusatz":""}' ]; then
  echo "repeat migration changed an existing answer: ${ANSWER}"
  exit 1
fi

echo "questionnaire db tests passed"
