#!/bin/sh
# Run only against a disposable Compose project, never against the developer's DB.
set -eu
cd "$(dirname "$0")/../.."
random_value() { openssl rand -hex 32; }
CROSS_PROJECT=band13$(openssl rand -hex 6)
export PG_VOL="${CROSS_PROJECT}_pgdata" REDIS_VOL="${CROSS_PROJECT}_redisdata"
export AUTH_IMAGE_TAG="$CROSS_PROJECT"
PG_PASS=$(random_value)
AUTH_DB_PASSWORD=$(random_value)
SPRING_DB_PASSWORD=$(random_value)
AUTH_SERVICE_KEY=$(random_value)
TEST_AUTH_SECRET=$(random_value)
export PG_USER=bootstrap PG_DB=bandup POSTGRES_PORT=35432 BACKEND_PORT=38080 MAILPIT_PORT=38025
export REGISTRY=local FRONTEND_TAG=local BACKEND_TAG=local
export CROSS_PROJECT PG_PASS AUTH_DB_PASSWORD SPRING_DB_PASSWORD AUTH_SERVICE_KEY TEST_AUTH_SECRET
compose_test() {
  docker compose --env-file /dev/null -p "$CROSS_PROJECT" -f compose.yml -f auth/compose.test.yml "$@"
}
test -f backend/target/backend-0.0.1-SNAPSHOT.jar || { echo "Build backend first." >&2; exit 1; }
trap 'compose_test down -v; docker image rm "bandup-auth:$AUTH_IMAGE_TAG" >/dev/null 2>&1 || true' EXIT
compose_test config --quiet
compose_test build migrate
compose_test up --no-build -d proxy
compose_test exec -T postgres createdb -U bootstrap bandup_it
(
 cd auth
 TEST_DATABASE_URL="postgres://bootstrap:$PG_PASS@127.0.0.1:$POSTGRES_PORT/bandup_it" bun run test:integration
 bun tests/cross.ts
)
