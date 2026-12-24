#!/usr/bin/env bash
# Checks the production stack without decrypting anything. Prints names, never values.
set -euo pipefail

cd "${1:-"$(dirname "$0")"}"
compose=compose.prod.yaml
secrets=secrets.prod.enc.env
status=0

error() {
  echo "::error::$*"
  status=1
}

[[ -f "$secrets" ]] || { error "$secrets is missing"; exit 1; }

grep -q '^sops_mac=ENC\[' "$secrets" || error "$secrets has no SOPS metadata"
number=0
while IFS= read -r line || [[ -n "$line" ]]; do
  number=$((number + 1))
  if [[ "$line" == '#'* ]]; then
    [[ "$line" == '#ENC['* ]] || error "$secrets: plaintext comment on line $number"
  elif [[ "$line" =~ ^([A-Za-z_][A-Za-z0-9_]*)=(.*)$ ]]; then
    key="${BASH_REMATCH[1]}" value="${BASH_REMATCH[2]}"
    [[ "$key" == sops_* || -z "$value" || "$value" == 'ENC['* ]] || error "$secrets: $key is not encrypted"
  elif [[ -n "$line" ]]; then
    error "$secrets: malformed line $number"
  fi
done <"$secrets"

env="$(mktemp)"
trap 'rm -f "$env"' EXIT
while IFS= read -r name; do
  grep -q "^$name=" "$secrets" || error "$compose uses $name, which is not in $secrets"
  echo "$name=x" >>"$env"
done < <(grep -vE '^[[:space:]]*#' "$compose" | grep -oE '\$\{[A-Z_][A-Z0-9_]*' | cut -c3- | sort -u)

# Without a profile, Compose leaves the services behind one out of the output.
project="$(docker compose --project-name check --profile '*' --env-file "$env" -f "$compose" config --format json)"
while IFS= read -r problem; do
  error "$problem"
done < <(jq -r '.services | to_entries[] | .key as $name | .value |
  (select((.image // "") | test("@sha256:[0-9a-f]{64}$") | not) | "\($name): image has no digest"),
  (select(.build) | "\($name): build is not allowed"),
  (select(.ports) | "\($name): published ports are not allowed"),
  (select(any(.volumes[]?; .type == "bind")) | "\($name): bind mounts are not allowed")' <<<"$project")

exit "$status"
