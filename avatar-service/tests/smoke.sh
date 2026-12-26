#!/bin/sh
# Builds the image and converts a mannequin in it, as locked down as in production.
# Set IMAGE to test an image that is built already.
set -eu
cd "$(dirname "$0")/.."
if [ -z "${IMAGE:-}" ]; then
  IMAGE=bandup-avatar:smoke
  docker build -q -t "$IMAGE" .
fi
KEY=$(openssl rand -hex 32)
NAME=avatar-smoke-$(openssl rand -hex 6)
trap 'docker rm -f "$NAME" >/dev/null 2>&1 || true' EXIT
export AI_SERVICE_KEY="$KEY"
docker run -d --name "$NAME" --network none --read-only --tmpfs /tmp:size=256m --memory 1g --memory-swap 1g \
  --cap-drop ALL --security-opt no-new-privileges \
  -e AI_SERVICE_KEY -e AI_MEDIA_ORIGIN=http://127.0.0.1:9000 -v "$PWD/tests:/tests:ro" "$IMAGE" >/dev/null
docker exec "$NAME" python /tests/smoke.py
docker stats --no-stream --format 'memory afterwards: {{.MemUsage}}' "$NAME"
