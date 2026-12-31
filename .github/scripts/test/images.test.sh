#!/usr/bin/env bash
# Tests images.sh against throwaway repositories and a fake `docker`.
set -euo pipefail

script="$(cd "$(dirname "$0")/.." && pwd)/images.sh"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
fails=0

export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_SYSTEM=/dev/null
export GIT_AUTHOR_NAME=test GIT_AUTHOR_EMAIL=test@example.invalid
export GIT_COMMITTER_NAME=test GIT_COMMITTER_EMAIL=test@example.invalid

mkdir -p "$work/bin"
cat >"$work/bin/docker" <<'FAKE'
#!/usr/bin/env bash
# Stand-in for `docker buildx imagetools`: a registry with one file per tag, which holds the digest.
[[ "$1 $2" == "buildx imagetools" ]] || exit 2
[[ ! -f "$FAKE/down" ]] || { echo "connection refused" >&2; exit 1; }
file() { echo "$FAKE/tags/${1##*/}"; }
case "$3" in
  inspect) cat "$(file "$4")" 2>/dev/null || { echo "$4: not found" >&2; exit 1; } ;;
  create)
    [[ "$4 $5" == "--prefer-index=false --tag" ]] || exit 2
    [[ ! -f "$FAKE/readonly" ]] || { echo "denied" >&2; exit 1; }
    echo "$6" >>"$FAKE/created"
    if [[ -f "$FAKE/wraps" ]]; then printf 'sha256:%064d\n' 99 >"$(file "$6")"; else echo "${7##*@}" >"$(file "$6")"; fi
    ;;
  *) exit 2 ;;
esac
FAKE
chmod +x "$work/bin/docker"
export PATH="$work/bin:$PATH"

digest() { printf 'sha256:%064d' "$1"; }
commit() { # file to change, or nothing -> sets $sha
  if [[ -n "${1:-}" ]]; then
    mkdir -p "$repo/$(dirname "$1")"
    echo "$RANDOM$RANDOM" >>"$repo/$1"
  fi
  git -C "$repo" add -A
  git -C "$repo" commit -q --allow-empty -m "${1:-empty}"
  sha="$(git -C "$repo" rev-parse HEAD)"
}
publish() { # component, digest number: the image of HEAD
  digest "$2" >"$FAKE/tags/bandup-$1:sha-$(git -C "$repo" rev-parse HEAD)"
}
setup() { # one commit with every directory, whose images are published
  local dir component number=1
  dir="$(mktemp -d -p "$work")"
  export FAKE="$dir/fake"
  mkdir -p "$FAKE/tags"
  repo="$dir/repo"
  git init -q -b main "$repo"
  for component in auth backend frontend ai-service avatar-service deployer; do
    mkdir "$repo/$component"
    echo 1 >"$repo/$component/code"
  done
  commit
  for component in auth backend frontend ai avatar deployer; do
    publish "$component" "$number"
    number=$((number + 1))
  done
}
reuse() { # component -> sets $status and $out
  status=0
  out="$(cd "$repo" && bash "$script" reuse "$1" 2>"$work/err")" || status=$?
}
check() { # description, command...
  local what="$1"
  shift
  if "$@"; then echo "  ok   $what"; else
    echo "  FAIL $what (exit $status, $out)"
    cat "$work/err"
    fails=$((fails + 1))
  fi
}
kept() { [[ $status -eq 0 && "$out" == "digest=$(digest "$1")" ]]; }
built() { [[ $status -eq 0 && "$out" == "digest=" ]]; }
tag() { cat "$FAKE/tags/bandup-$1:sha-$sha" 2>/dev/null || echo none; }

echo "only the frontend changed"
setup
commit frontend/code
reuse frontend
check "builds the frontend" built
check "does not tag it" test "$(tag frontend)" = none
number=1
for component in auth backend frontend ai avatar deployer; do
  if [[ "$component" != frontend ]]; then
    reuse "$component"
    check "keeps $component" kept "$number"
    check "tags $component with the new commit" test "$(tag "$component")" = "$(digest "$number")"
  fi
  number=$((number + 1))
done

echo "the last run failed before it published"
setup
commit backend/code
commit frontend/code
reuse backend
check "still builds the change of that run" built
reuse auth
check "keeps what neither changed" kept 1

echo "commits that change only documents in between"
setup
commit docs/a.md
commit docs/b.md
commit frontend/code
reuse backend
check "looks further back" kept 2

echo "the last image is newer than the change"
setup
commit backend/code
publish backend 12
commit docs/a.md
reuse backend
check "keeps the last image" kept 12

echo "a merge"
setup
git -C "$repo" checkout -q -b topic
commit backend/code
publish backend 13 # Must not count: this commit was never the tip of main.
git -C "$repo" checkout -q main
commit docs/a.md
git -C "$repo" merge -q --no-ff -m merge topic
sha="$(git -C "$repo" rev-parse HEAD)"
reuse backend
check "compares with main, not with the branch" built

echo "a similar name"
setup
commit backend-legacy/code
commit ai-service-notes/code
reuse backend
check "keeps the backend" kept 2
reuse ai
check "keeps the AI service" kept 4

echo "no image at all"
setup
rm "$FAKE"/tags/bandup-avatar:*
reuse avatar
check "builds it" built

echo "the same commit again"
setup
reuse backend
check "keeps its image" kept 2
check "tags nothing" test ! -f "$FAKE/created"

echo "a registry with trouble"
setup
commit docs/a.md
touch "$FAKE/down"
reuse backend
check "builds when it does not answer" built
rm "$FAKE/down"
touch "$FAKE/readonly"
reuse backend
check "builds when it refuses the tag" built
rm "$FAKE/readonly"
touch "$FAKE/wraps"
reuse backend
check "builds when the digest comes out different" built

echo "pull requests"
changed() { # paths -> sets $status and $out
  status=0
  : >"$work/paths"
  (($# == 0)) || printf '%s\0' "$@" >"$work/paths"
  out="$(bash "$script" changed "$work/paths" 2>"$work/err")" || status=$?
}
changed
check "nothing for no change" test "$out" = '[]'
changed docs/a.md backend-legacy/pom.xml bruno/a.bru compose.yml deploy/README.md
check "nothing outside of the directories" test "$out" = '[]'
changed "backend/a b.java" backend/c.java ai-service/x.py
check "the images that changed, once each" test "$out" = '["backend","ai"]'
changed .github/workflows/ci.yml
check "all of them when CI itself changes" test "$out" = '["auth","backend","frontend","ai","avatar","deployer"]'
changed .github/scripts/images.sh
check "all of them when this script changes" test "$out" = '["auth","backend","frontend","ai","avatar","deployer"]'

echo "wrong use"
setup
reuse nothing
check "rejects an unknown image" test "$status" -ne 0

((fails == 0)) || { echo "$fails check(s) failed"; exit 1; }
echo "all checks passed"
