#!/bin/sh
# Builds the image and calls it in a disposable Compose project. Uses the fake provider: no AI bill.
set -eu
cd "$(dirname "$0")/../.."
random_value() { openssl rand -hex 32; }
PROJECT=band16$(openssl rand -hex 6)
export PG_VOL="${PROJECT}_pgdata" AI_IMAGE_TAG="$PROJECT"
PG_PASS=$(random_value)
APP_DB_PASSWORD=$(random_value)
AI_SERVICE_KEY=$(random_value)
export PG_PASS APP_DB_PASSWORD AI_SERVICE_KEY
export AI_PROVIDER=fake
export PG_USER=bootstrap PG_DB=bandup
export REGISTRY=local FRONTEND_TAG=local BACKEND_TAG=local
PORTS=$(python3 -c 'import socket
s = [socket.create_server(("127.0.0.1", 0)) for _ in range(2)]
print(*(x.getsockname()[1] for x in s))')
read -r POSTGRES_PORT AI_PORT <<EOF
$PORTS
EOF
export POSTGRES_PORT AI_PORT
compose_test() {
  docker compose --env-file /dev/null -p "$PROJECT" -f compose.yml "$@"
}
trap 'compose_test down -v >/dev/null 2>&1; docker image rm "bandup-ai:$AI_IMAGE_TAG" >/dev/null 2>&1 || true' EXIT
compose_test config --quiet
compose_test build ai-migrate
compose_test up --no-build --wait ai-service || { compose_test logs ai-migrate ai-service; exit 1; }
python3 ai-service/tests/smoke.py
docker stats --no-stream --format 'memory: {{.MemUsage}}' "$(compose_test ps -q ai-service)"
