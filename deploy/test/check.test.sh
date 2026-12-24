#!/usr/bin/env bash
# Runs check.sh against a valid fixture and against copies with one defect each.
set -euo pipefail

check="$(cd "$(dirname "$0")/.." && pwd)/check.sh"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
digest="sha256:$(printf '1%.0s' {1..64})"
fails=0

setup() {
  dir="$(mktemp -d -p "$work")"
  cat >"$dir/compose.prod.yaml" <<YAML
services:
  app:
    image: ghcr.io/example/app@$digest
    environment:
      AUTH_SERVICE_KEY: "\${AUTH_SERVICE_KEY:?Required}"
      GOOGLE_CLIENT_ID: "\${GOOGLE_CLIENT_ID:-}"
YAML
  cat >"$dir/secrets.prod.enc.env" <<'ENV'
#ENC[AES256_GCM,data:Zm9v,type:comment]
AUTH_SERVICE_KEY=ENC[AES256_GCM,data:YmFy,type:str]
GOOGLE_CLIENT_ID=
sops_mac=ENC[AES256_GCM,data:YmF6,type:str]
sops_version=3.13.3
ENV
}

expect() { # description, exit status, text the output must contain
  local status=0 out
  out="$(bash "$check" "$dir" 2>&1)" || status=$?
  if [[ $status -eq $2 && "$out" == *"$3"* && "$out" != *plain-value* ]]; then
    echo "  ok   $1"
  else
    echo "  FAIL $1 (exit $status)"
    echo "$out"
    fails=$((fails + 1))
  fi
}

setup
expect "accepts a valid stack" 0 ""

setup
sed -i 's/@sha256.*/:latest/' "$dir/compose.prod.yaml"
expect "rejects an image without a digest" 1 "digest"

setup
cat >>"$dir/compose.prod.yaml" <<'YAML'
  hidden:
    image: ghcr.io/example/hidden:latest
    profiles: [ai]
YAML
expect "checks services behind a profile" 1 "hidden: image has no digest"

setup
echo '    build: .' >>"$dir/compose.prod.yaml"
expect "rejects build" 1 "build"

setup
echo '    ports: ["8080:8080"]' >>"$dir/compose.prod.yaml"
expect "rejects published ports" 1 "ports"

setup
echo '    volumes: ["./file:/file:ro"]' >>"$dir/compose.prod.yaml"
expect "rejects bind mounts" 1 "bind"

setup
sed -i "s/GOOGLE_CLIENT_ID: .*/NEW_VAR: \"\${NEW_VAR:?Required}\"/" "$dir/compose.prod.yaml"
expect "names a variable missing from the secret file" 1 "NEW_VAR"

setup
sed -i 's/^AUTH_SERVICE_KEY=.*/AUTH_SERVICE_KEY=plain-value/' "$dir/secrets.prod.enc.env"
expect "rejects a plaintext secret without printing it" 1 "AUTH_SERVICE_KEY"

setup
echo '# plain-value' >>"$dir/secrets.prod.enc.env"
expect "rejects a plaintext comment without printing it" 1 "comment"

setup
echo '  export plain-value' >>"$dir/secrets.prod.enc.env"
expect "rejects a malformed line without printing it" 1 "line"

setup
sed -i '/^sops_/d' "$dir/secrets.prod.enc.env"
expect "rejects a file without SOPS metadata" 1 "SOPS"

setup
rm "$dir/secrets.prod.enc.env"
expect "rejects a missing secret file" 1 "secrets.prod.enc.env"

((fails == 0)) || exit 1
echo "all checks passed"
