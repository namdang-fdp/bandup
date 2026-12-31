#!/usr/bin/env bash
# The previous version keeps running on the schema of the next one, and comes back after a revert.
# So a migration only adds. What takes something away waits until no version uses it, and says why
# it may go in a comment of the file: -- breaking-ok: <reason>
# It reads words, not SQL: a stricter CHECK or a new UNIQUE passes here and needs your own look.
set -euo pipefail

cd "${1:-"$(dirname "$0")/../.."}"
fails=0
# From before this rule. Do not add to it.
old=" $(tr '\n' ' ' <<'LIST'
backend/src/main/resources/db/migration/analytics/V2__learner_progress.sql
backend/src/main/resources/db/migration/billing/V2__plans_quota_and_refunds.sql
backend/src/main/resources/db/migration/billing/V5__plans_always_sold.sql
backend/src/main/resources/db/migration/community/V3__posts.sql
backend/src/main/resources/db/migration/content/V7__test_flag.sql
backend/src/main/resources/db/migration/content/V8__ai_import.sql
backend/src/main/resources/db/migration/content/V9__ai_generation.sql
backend/src/main/resources/db/migration/engagement/V2__habit.sql
backend/src/main/resources/db/migration/practice/V11__mock_exam.sql
backend/src/main/resources/db/migration/practice/V4__writing_grading.sql
backend/src/main/resources/db/migration/practice/V5__listening.sql
backend/src/main/resources/db/migration/practice/V7__speaking_room.sql
backend/src/main/resources/db/migration/room/V2__rooms.sql
backend/src/main/resources/db/migration/room/V3__studying_together.sql
backend/src/main/resources/db/migration/vocabulary/V2__answer_details_and_cascading_deletes.sql
backend/src/main/resources/db/migration/vocabulary/V5__ideas.sql
backend/src/main/resources/db/migration/vocabulary/V8__idea_question_status.sql
LIST
)"

# Comments and line breaks away, one statement per line.
statements() {
  sed -E 's/--.*$//' "$1" | tr '\n' ' ' | sed -E 's/[[:space:]]+/ /g; s/;/\n/g'
}
breaking='(DROP (TABLE|SCHEMA|VIEW|MATERIALIZED VIEW|TYPE|FUNCTION|SEQUENCE|COLUMN)|RENAME |ALTER TABLE [^;]* DROP (IF EXISTS )?[a-z_"]+ *(,|$|CASCADE|RESTRICT)|ALTER (COLUMN )?[a-z_"]+ (SET DATA )?TYPE |SET NOT NULL|TRUNCATE )'

while IFS= read -r file; do
  [[ "$old" != *" $file "* ]] || continue
  found="$(statements "$file" | grep -iE "$breaking" || true)"
  # The previous version does not fill the new column.
  found+="$(statements "$file" | grep -ioE 'ADD COLUMN [^,;]*NOT NULL[^,;]*' | grep -viE 'DEFAULT|GENERATED' || true)"
  if [[ -n "$found" ]]; then
    grep -qE '^ *-- breaking-ok: .{10,}' "$file" && continue
    echo "  FAIL $file breaks the previous version, which still runs:"
    cut -c1-160 <<<"$found" | sed 's/^/       /'
    fails=$((fails + 1))
  fi
done < <(find auth/migrations ai-service/migrations backend/src/main/resources/db/{migration,platform} -name '*.sql' | sort)

[[ -z "${LIST_ONLY:-}" ]] || exit 0
((fails == 0)) || { echo "See \"Two versions, one database\" in AGENTS.md"; exit 1; }

# The rule itself, unless it is being tried on another directory already.
if [[ -z "${1:-}" ]]; then
  work="$(mktemp -d)"
  trap 'rm -rf "$work"' EXIT
  mkdir -p "$work"/{auth,ai-service}/migrations "$work"/backend/src/main/resources/db/{migration/room,platform}
  try() { # expected status, SQL
    printf '%s\n' "$2" >"$work/backend/src/main/resources/db/migration/room/V9__x.sql"
    local status=0
    bash "$0" "$work" >/dev/null || status=$?
    [[ $status -eq $1 ]] && echo "  ok   $1: ${2//$'\n'/ }" || { echo "  FAIL wanted $1, got $status: $2"; exit 1; }
  }
  try 1 'ALTER TABLE room.room DROP COLUMN name;'
  try 1 'ALTER TABLE room.room
  ADD COLUMN a text,
  drop name;'
  try 1 'ALTER TABLE room.room RENAME TO hall;'
  try 1 'DROP TABLE IF EXISTS room.room;'
  try 1 'ALTER TABLE room.room ALTER COLUMN name TYPE int;'
  try 1 'ALTER TABLE room.room ALTER COLUMN name SET NOT NULL;'
  try 1 'ALTER TABLE room.room ADD COLUMN a text NOT NULL;'
  try 0 "ALTER TABLE room.room ADD COLUMN a text NOT NULL DEFAULT 'x';"
  try 0 'ALTER TABLE room.room ADD COLUMN a text, DROP CONSTRAINT ck_room_a, ALTER COLUMN b DROP NOT NULL;'
  try 0 'DROP INDEX room.ix_a; -- DROP TABLE room.room'
  try 0 '-- breaking-ok: nothing has read it since run-322
ALTER TABLE room.room DROP COLUMN name;'
fi
echo "all migrations only add"
