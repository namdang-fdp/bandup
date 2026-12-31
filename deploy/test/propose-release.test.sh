#!/usr/bin/env bash
# Tests propose-release.sh against throwaway repositories, a fake `gh` and a fake `docker`.
set -euo pipefail

script="$(cd "$(dirname "$0")/.." && pwd)/propose-release.sh"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_SYSTEM=/dev/null
export GIT_AUTHOR_NAME=test GIT_AUTHOR_EMAIL=test@example.invalid
export GIT_COMMITTER_NAME=test GIT_COMMITTER_EMAIL=test@example.invalid
unset GITHUB_STEP_SUMMARY

file=deploy/compose.prod.yaml
branch=automation/release
image=ghcr.io/namdang-fdp/bandup
zeros="$(printf '0%.0s' {1..64})"
fails=0

mkdir -p "$work/bin"
cat >"$work/bin/gh" <<'FAKE'
#!/usr/bin/env bash
# Stand-in for `gh api`: one pull request, stored as files in $FAKE.
set -euo pipefail
[[ "$1" == api ]] || exit 2
shift
method=GET path="" body=""
while (($#)); do
  case "$1" in
    -X) method="$2"; shift 2 ;;
    --jq) shift 2 ;;
    -f | -F)
      [[ "$2" == body=@* ]] && body="${2#body=@}"
      [[ "$method" == GET ]] && method=POST
      shift 2
      ;;
    *) path="$1"; shift ;;
  esac
done
case "$method $path" in
  "GET "*pulls\?*) if [[ -f "$FAKE/open" ]]; then echo 7; fi ;;
  "POST "*pulls) echo create >>"$FAKE/calls"; touch "$FAKE/open"; cp "$body" "$FAKE/body"; echo url ;;
  "PATCH "*pulls/7) echo update >>"$FAKE/calls"; cp "$body" "$FAKE/body"; echo url ;;
  *) echo "unexpected gh call: $method $path" >&2; exit 2 ;;
esac
FAKE
cat >"$work/bin/docker" <<'FAKE'
#!/usr/bin/env bash
# Stand-in for `docker buildx imagetools inspect <image>:<tag> --format ...`.
[[ "$1 $2 $3" == "buildx imagetools inspect" ]] || exit 2
component="${4##*/bandup-}"
component="${component%%:*}"
[[ "$4" == *":sha-$EXPECTED_SHA" ]] || { echo "unexpected tag: $4" >&2; exit 2; }
cat "$FAKE/digest-$component" 2>/dev/null || { echo "not found" >&2; exit 1; }
FAKE
chmod +x "$work/bin/gh" "$work/bin/docker"
export PATH="$work/bin:$PATH"

digest() { # component number, release number
  printf 'sha256:%d%063d' "$1" "$2"
}

commit() { # message -> sets $sha
  git -C "$repo" add -A
  git -C "$repo" commit -q --allow-empty -m "$1"
  git -C "$repo" push -q origin HEAD:main
  sha="$(git -C "$repo" rev-parse HEAD)"
}

setup() {
  local dir
  dir="$(mktemp -d -p "$work")"
  export FAKE="$dir/fake"
  mkdir "$FAKE"
  : >"$FAKE/calls"
  bare="$dir/remote.git"
  repo="$dir/repo"
  git init -q --bare -b main "$bare"
  git init -q -b main "$repo"
  git -C "$repo" remote add origin "$bare"
  mkdir -p "$repo/deploy" "$repo/auth/migrations" "$repo/ai-service/migrations"
  cat >"$repo/$file" <<YAML
# release: run-0 sha-${zeros:0:40}
services:
  bandup-migrate:
    image: $image-auth@sha256:$zeros
  bandup-auth:
    image: $image-auth@sha256:$zeros
  bandup-backend:
    image: $image-backend@sha256:$zeros
  bandup-frontend:
    image: $image-frontend@sha256:$zeros
  bandup-ai-migrate:
    image: $image-ai@sha256:$zeros
  bandup-ai:
    image: $image-ai@sha256:$zeros
YAML
  echo one >"$repo/auth/migrations/001_core.sql"
  commit c1; c1="$sha"
  commit c2; c2="$sha"
  commit c3; c3="$sha"
}

digests() { # release number
  digest 1 "$1" >"$FAKE/digest-auth"
  digest 2 "$1" >"$FAKE/digest-backend"
  digest 3 "$1" >"$FAKE/digest-frontend"
  digest 4 "$1" >"$FAKE/digest-ai"
}

release() { # source sha, run number -> sets $status and $out
  status=0
  out="$(cd "$repo" && EXPECTED_SHA="$1" SOURCE_SHA="$1" RUN_NUMBER="$2" \
    RUN_URL="https://example.invalid/run/$2" REPO=namdang-fdp/bandup bash "$script" 2>&1)" || status=$?
}

check() { # description, command...
  local what="$1"
  shift
  if "$@"; then echo "  ok   $what"; else
    echo "  FAIL $what"
    fails=$((fails + 1))
  fi
}
remote() { git -C "$bare" "$@"; }
proposed() { remote show "$branch:$file" 2>/dev/null || true; }
tip() { remote rev-parse --verify -q "refs/heads/$branch" || echo none; }
calls() { tr '\n' ' ' <"$FAKE/calls"; }
body() { cat "$FAKE/body" 2>/dev/null || true; }
succeeded() { [[ $status -eq 0 ]] || { echo "$out"; return 1; }; }
failed() { [[ $status -ne 0 && "$out" == *"::error::"* ]] || { echo "$out"; return 1; }; }
has() { grep -qF -- "$2" <<<"$1"; }
lacks() { ! has "$1" "$2"; }
merge_proposal() {
  git -C "$repo" pull -q --no-rebase --no-edit origin "$branch"
  git -C "$repo" push -q origin HEAD:main ":refs/heads/$branch"
  rm "$FAKE/open"
}

echo "first release"
setup
digests 11
release "$c1" 11
check "succeeds" succeeded
check "pins auth twice" test "$(proposed | grep -cF "$image-auth@$(digest 1 11)")" = 2
check "pins the backend" has "$(proposed)" "$image-backend@$(digest 2 11)"
check "pins the frontend" has "$(proposed)" "$image-frontend@$(digest 3 11)"
check "pins the AI service twice" test "$(proposed | grep -cF "$image-ai@$(digest 4 11)")" = 2
check "leaves no placeholder" lacks "$(proposed)" "$zeros"
check "records the release" has "$(proposed)" "# release: run-11 sha-$c1"
check "changes one file" test "$(remote diff --name-only main "$branch" 2>/dev/null)" = "$file"
check "leaves main alone" has "$(remote show "main:$file")" "run-0"
check "opens one pull request" test "$(calls)" = "create "
check "names the commit" has "$(body)" "$c1"
check "links the workflow run" has "$(body)" "https://example.invalid/run/11"
check "leaves no worktree" test "$(git -C "$repo" worktree list | wc -l)" = 1
check "says that every service changes" has "$(body)" "Services that change: **auth, backend, frontend, ai**"
((fails == 0)) || exit 1

echo "same release again"
before="$(tip)"
release "$c1" 11
check "succeeds" succeeded
check "does not push" test "$(tip)" = "$before"

echo "second release while the pull request is open"
digests 12
release "$c2" 12
check "succeeds" succeeded
check "moves the proposal" has "$(proposed)" "$(digest 2 12)"
check "keeps one commit on top of main" test "$(remote rev-list --count "main..$branch")" = 1
check "updates the pull request" test "$(calls)" = "create update update "

echo "older releases"
before="$(tip)"
digests 11
release "$c1" 11
check "older run succeeds" succeeded
check "older run pushes nothing" test "$(tip)" = "$before"
release "$c1" 13
check "older commit under a newer run succeeds" succeeded
check "older commit pushes nothing" test "$(tip)" = "$before"

echo "after a merge"
merge_proposal
release "$c1" 14
check "older commit succeeds" succeeded
check "older commit opens nothing" test ! -f "$FAKE/open"
digests 12
release "$c2" 12
check "released commit succeeds" succeeded
check "released commit opens nothing" test ! -f "$FAKE/open"
digests 15
release "$c3" 15
check "next commit is proposed" has "$(proposed)" "$(digest 1 15)"
check "says nothing about migrations" lacks "$(body)" "cannot be rolled back"

echo "release that changes only the frontend"
merge_proposal
digest 3 16 >"$FAKE/digest-frontend"
commit frontend
release "$sha" 16
check "succeeds" succeeded
check "names it" has "$(body)" "Services that change: **frontend**. The others keep running."
check "marks it" has "$(body)" "| \`$image-frontend\` | **yes** | \`$(digest 3 16)\` |"
check "marks the others" has "$(body)" "| \`$image-backend\` | no | \`$(digest 2 15)\` |"
check "changes one digest" test "$(remote diff main "$branch" -- "$file" | grep -c '^+ .*image:')" = 1
merge_proposal
commit nothing
release "$sha" 17
check "says when nothing changes" has "$(body)" "Services that change: **none**"

echo "release with an auth migration"
echo two >"$repo/auth/migrations/004_x.sql"
commit migration
digests 18
release "$sha" 18
check "succeeds" succeeded
check "says what a revert does" has "$(body)" "keeps the new schema"
check "names the file" has "$(body)" "auth/migrations/004_x.sql"

echo "release with an AI migration"
merge_proposal
echo one >"$repo/ai-service/migrations/004_x.sql"
commit ai-migration
digests 19
release "$sha" 19
check "succeeds" succeeded
check "names the file" has "$(body)" "ai-service/migrations/004_x.sql"

echo "release with the avatar service"
setup
digests 11
release "$c1" 11
check "succeeds without it" succeeded
check "says that it is not there" has "$out" "$image-avatar is not in"
check "does not add it" lacks "$(proposed)" "$image-avatar"
setup
printf '  bandup-avatar:\n    image: %s\n' "$image-avatar@sha256:$zeros" >>"$repo/$file"
commit avatar
digests 11
release "$sha" 11
check "fails while it is not published" failed
digest 5 11 >"$FAKE/digest-avatar"
release "$sha" 11
check "succeeds" succeeded
check "pins it" has "$(proposed)" "$image-avatar@$(digest 5 11)"

echo "release through the deploy tool"
setup
cat >"$repo/$file" <<YAML
# release: run-0 sha-$(printf '0%.0s' {1..40})
services:
  bandup-deployer:
    image: $image-deployer@sha256:$zeros
    environment:
      AUTH_IMAGE: $image-auth@sha256:$zeros
      BACKEND_IMAGE: $image-backend@sha256:$zeros
      FRONTEND_IMAGE: $image-frontend@sha256:$zeros
      AI_IMAGE: $image-ai@sha256:$zeros
      AVATAR_IMAGE: $image-avatar@sha256:$zeros
YAML
commit deployer
digests 11
digest 5 11 >"$FAKE/digest-avatar"
digest 6 11 >"$FAKE/digest-deployer"
release "$sha" 11
check "succeeds" succeeded
check "says that everything starts again" has "$(cat "$FAKE"/* 2>/dev/null)" "All of them start again"
check "pins the tool" has "$(proposed)" "    image: $image-deployer@$(digest 6 11)"
check "pins what it starts" has "$(proposed)" "      BACKEND_IMAGE: $image-backend@$(digest 2 11)"
check "leaves no placeholder" lacks "$(proposed)" "$zeros"

echo "missing image"
setup
digests 11
rm "$FAKE/digest-frontend"
release "$c1" 11
check "fails" failed
check "creates no branch" test "$(tip)" = none
check "opens nothing" test -z "$(calls)"

echo "invalid digest"
setup
digests 11
echo latest >"$FAKE/digest-backend"
release "$c1" 11
check "fails" failed
check "creates no branch" test "$(tip)" = none

echo "unexpected image lines on main"
setup
sed -i '/bandup-backend@/d' "$repo/$file"
commit broken
digests 11
release "$sha" 11
check "fails" failed
check "creates no branch" test "$(tip)" = none

((fails == 0)) || { echo "$fails check(s) failed"; exit 1; }
echo "all checks passed"
