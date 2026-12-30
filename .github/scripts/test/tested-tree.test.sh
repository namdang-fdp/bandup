#!/usr/bin/env bash
# Tests tested-tree.sh against a throwaway repository and a fake `gh`.
set -euo pipefail

script="$(cd "$(dirname "$0")/.." && pwd)/tested-tree.sh"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
fails=0

export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_SYSTEM=/dev/null
export GIT_AUTHOR_NAME=test GIT_AUTHOR_EMAIL=test@example.invalid
export GIT_COMMITTER_NAME=test GIT_COMMITTER_EMAIL=test@example.invalid
export REPO=owner/name FAKE="$work/fake"

mkdir -p "$work/bin"
cat >"$work/bin/gh" <<'FAKE'
#!/usr/bin/env bash
# Stand-in for `gh api <path>`. Artifacts are filtered by name, as GitHub does.
[[ "$1" == api && $# -eq 2 ]] || exit 2
[[ ! -f "$FAKE/down" ]] || { echo "HTTP 503" >&2; exit 1; }
case "$2" in
  "repos/owner/name/actions/artifacts?name="*)
    name="${2#*name=}"
    jq --arg name "${name%%&*}" '.artifacts |= map(select(.name == $name))' "$FAKE/artifacts"
    ;;
  "repos/owner/name/actions/runs/"*) cat "$FAKE/run-${2##*/}" 2>/dev/null || { echo "HTTP 404" >&2; exit 1; } ;;
  *) echo "unexpected gh call: $*" >&2; exit 2 ;;
esac
FAKE
chmod +x "$work/bin/gh"
export PATH="$work/bin:$PATH"

repo="$work/repo"
git init -q -b main "$repo"
echo one >"$repo/file"
git -C "$repo" add -A
git -C "$repo" commit -q -m one
tree="$(git -C "$repo" rev-parse 'HEAD^{tree}')"

setup() {
  rm -rf "$FAKE"
  mkdir "$FAKE"
  echo '{"artifacts":[]}' >"$FAKE/artifacts"
}
artifact() { # run id, name, head repository id, expired
  jq --argjson run "$1" --arg name "$2" --argjson head "$3" --argjson expired "$4" \
    '.artifacts += [{name: $name, expired: $expired, workflow_run: {id: $run, repository_id: 1, head_repository_id: $head}}]' \
    "$FAKE/artifacts" >"$FAKE/new"
  mv "$FAKE/new" "$FAKE/artifacts"
}
run_of() { # run id, changes to a run that can be trusted, as jq
  jq -n '{path: ".github/workflows/ci.yml", event: "pull_request", status: "completed", conclusion: "success",
    repository: {full_name: "owner/name"}, head_repository: {full_name: "owner/name"}}' | jq "$2" >"$FAKE/run-$1"
}
expect() { # description, true or false, areas
  local out status=0
  out="$(cd "$repo" && bash "$script" find "${3:-backend}" 2>"$work/err")" || status=$?
  if [[ $status -eq 0 && "$out" == "$2" ]]; then echo "  ok   $1"; else
    echo "  FAIL $1 (exit $status, $out)"
    cat "$work/err"
    fails=$((fails + 1))
  fi
}

echo "the name"
setup
name="$(cd "$repo" && bash "$script" name auth-backend)"
if [[ "$name" == "tested-$tree-auth-backend" ]]; then echo "  ok   holds the tree and the areas"; else
  echo "  FAIL $name"
  fails=$((fails + 1))
fi

echo "trusted"
artifact 11 "tested-$tree-backend" 1 false
run_of 11 .
expect "finds the run" true
git -C "$repo" commit -q --allow-empty -m "same files, another commit"
expect "goes by the files, not by the commit" true

echo "not trusted"
expect "a run that tested other areas" false auth-backend
setup
expect "no artifact" false
artifact 12 "tested-0000000000000000000000000000000000000000-backend" 1 false
run_of 12 .
expect "an artifact of another tree" false
setup
artifact 13 "tested-$tree-backend" 2 false
run_of 13 .
expect "an artifact from a fork" false
setup
artifact 13 "tested-$tree-backend" 1 false
run_of 13 '.head_repository.full_name = "stranger/name"'
expect "a run from a fork" false
run_of 13 '.head_repository = null'
expect "a run from a fork that is gone" false
run_of 13 '.path = ".github/workflows/other.yml"'
expect "another workflow" false
run_of 13 '.event = "push"'
expect "a run on a branch" false
run_of 13 '.conclusion = "failure"'
expect "a failed run" false
run_of 13 '.conclusion = "cancelled"'
expect "a cancelled run" false
run_of 13 '.status = "in_progress" | .conclusion = null'
expect "a run that has not ended" false
setup
artifact 14 "tested-$tree-backend" 1 true
run_of 14 .
expect "an expired artifact" false

echo "several artifacts"
setup
artifact 15 "tested-$tree-backend" 2 false
artifact 16 "tested-$tree-backend" 1 false
artifact 17 "tested-$tree-backend" 1 false
run_of 15 .
run_of 16 '.conclusion = "failure"'
run_of 17 .
expect "takes the one that can be trusted" true

echo "errors of the API"
touch "$FAKE/down"
expect "no answer" false
rm "$FAKE/down" "$FAKE/run-17"
expect "no answer about the run" false
echo '{"message":"Bad credentials"}' >"$FAKE/artifacts"
expect "an answer of another shape" false
echo '<html>' >"$FAKE/artifacts"
expect "an answer that is not JSON" false

((fails == 0)) || { echo "$fails check(s) failed"; exit 1; }
echo "all checks passed"
