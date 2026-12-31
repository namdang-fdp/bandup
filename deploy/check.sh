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

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

# Without a profile, Compose leaves the services behind one out of the output.
config() { docker compose --project-name check --profile '*' --env-file "$work/env" -f "$1" config --format json; }

variables() { grep -vE '^[[:space:]]*#' "$1" | grep -oE '\$\{[A-Z_][A-Z0-9_]*' | cut -c3- | sort -u; }

check_stack() { # compose file
  local name problem
  : >"$work/env"
  while IFS= read -r name; do
    grep -q "^$name=" "$secrets" || error "$1 uses $name, which is not in $secrets"
    echo "$name=x" >>"$work/env"
  done < <(variables "$1")
  config "$1" >"$work/project"
  while IFS= read -r problem; do
    error "$problem"
  done < <(jq -r '.services | to_entries[] | .key as $name | .value |
    (select((.image // "") | test("@sha256:[0-9a-f]{64}$") | not) | "\($name): image has no digest"),
    (.environment // {} | to_entries[] | select(.key | endswith("_IMAGE")) |
      select((.value // "") | test("@sha256:[0-9a-f]{64}$") | not) | "\($name): \(.key) has no digest"),
    (select(.build) | "\($name): build is not allowed"),
    (select(.ports) | "\($name): published ports are not allowed"),
    # The deploy tool starts containers, so it has the Docker socket, which is as good as root.
    (select(any(.volumes[]?; .type == "bind" and
      ($name != "bandup-deployer" or .source != "/var/run/docker.sock" or .target != .source))) |
      "\($name): bind mounts are not allowed")' "$work/project")
}

check_stack "$compose"

# Until cutover.sh has put it in the place of compose.prod.yaml, both exist.
deployer=compose.deployer.yaml
[[ -f "$deployer" ]] && check_stack "$deployer" || deployer="$compose"

side=../deployer/compose.side.yaml
if [[ -f "$side" ]] && grep -q '^  bandup-deployer:' "$deployer"; then
  jq -r '.services["bandup-deployer"].environment | keys[]' "$work/project" >"$work/given"
  # deploy.sh sets RELEASE itself.
  while IFS= read -r name; do
    error "$side uses $name, which bandup-deployer in $deployer does not pass on"
  done < <(variables "$side" | grep -vx RELEASE | grep -vxFf "$work/given" || true)
  if [[ "$deployer" != "$compose" ]]; then
    # A setting that only one of the two files has, or that differs, would be lost or surprise.
    # An empty one is the same as none.
    settings() { # compose file, side
      config "$1" | jq -r --arg side "$2" '.services | to_entries[] | (.key | sub("bandup-\($side)"; "")) as $name |
        "\($name) scale \(.value.scale // .value.deploy.replicas // 1)",
        (.value.environment // {} | to_entries[] | select(.key != "BANDUP_SIDE" and .key != "AI_SIDE" and .value != "") |
        "\($name) \(.key) \(.value | sub("(__SIDE__|{side})-"; "") | @json)")' | sort
    }
    jq -r '.services["bandup-deployer"].environment | to_entries[] | "\(.key)=\(.value)"' "$work/project" >"$work/env"
    settings "$compose" "" >"$work/before"
    settings "$side" "__SIDE__-" >"$work/after"
    while IFS= read -r line; do
      error "Not the same in $compose and $side: $line"
    done < <(comm -3 "$work/before" "$work/after" | tr -d '\t' | cut -d' ' -f1,2 | sort -u)
  fi
fi

exit "$status"
