#!/usr/bin/env bash
# Opens or updates the pull request that pins newly published images in
# compose.prod.yaml. Never merges: merging that pull request is the release.
#
# Run from a full-history checkout. Environment:
#   SOURCE_SHA  commit the images were built from
#   RUN_NUMBER  publishing workflow run number
#   RUN_URL     publishing workflow run
#   REPO        owner/name
#   GH_TOKEN    token for git push and the pull request API (read by gh)
set -euo pipefail

file=deploy/compose.prod.yaml
branch=automation/release
image=ghcr.io/namdang-fdp/bandup
components=(auth backend frontend ai avatar deployer)
# Not in production from the start. Their first digests are added by hand, see README.md.
optional=" avatar deployer "

die() {
  echo "::error::$*"
  exit 1
}

# Ends the run successfully without proposing anything.
skip() {
  echo "::notice::$*"
  exit 0
}

# Skips if the given compose content already holds a newer release. The run number
# catches a re-run of an old workflow. The commit catches old code under a new number.
# Sets released_sha, empty for the initial placeholder.
skip_if_stale() {
  local content="$1" where="$2" line
  line="$(grep -E '^# release: ' <<<"$content" || true)"
  [[ "$line" =~ ^'# release: run-'([0-9]+)' sha-'([0-9a-f]{40})$ ]] || die "$where: no valid release line in $file"
  local run="${BASH_REMATCH[1]}"
  released_sha="${BASH_REMATCH[2]}"
  if [[ "$released_sha" =~ ^0+$ ]]; then
    released_sha=""
    return
  fi
  ((RUN_NUMBER >= run)) || skip "$where already has run-$run, newer than run-$RUN_NUMBER"
  git merge-base --is-ancestor "$released_sha" "$SOURCE_SHA" ||
    skip "$where already has commit $released_sha, which $SOURCE_SHA does not contain"
}

[[ "${SOURCE_SHA:-}" =~ ^[0-9a-f]{40}$ ]] || die "invalid source commit"
[[ "${RUN_NUMBER:-}" =~ ^[1-9][0-9]*$ ]] || die "invalid run number"

git fetch -q origin main
main_sha="$(git rev-parse FETCH_HEAD)"
git merge-base --is-ancestor "$SOURCE_SHA" "$main_sha" || die "$SOURCE_SHA is not on main"

remote_tip="$(git ls-remote --heads origin "refs/heads/$branch" | cut -f1)"
proposed=""
if [[ -n "$remote_tip" ]]; then
  git fetch -q origin "refs/heads/$branch"
  proposed="$(git show "FETCH_HEAD:$file")"
  skip_if_stale "$proposed" "$branch"
fi
main_content="$(git show "$main_sha:$file")"
skip_if_stale "$main_content" main

# Every digest is known and every line is found before anything is pushed.
updated="$(sed -E "s/^# release: .*/# release: run-$RUN_NUMBER sha-$SOURCE_SHA/" <<<"$main_content")"
digests=""
changed=""
for component in "${components[@]}"; do
  name="$image-$component"
  # The deploy tool starts the others, and gets them as AUTH_IMAGE and so on.
  pinned="(image|[A-Z]+_IMAGE): $name@sha256:[0-9a-f]{64}\$"
  if [[ "$optional" == *" $component "* ]] && ! grep -qE "$pinned" <<<"$updated"; then
    echo "::notice::$name is not in $file yet"
    continue
  fi
  digest="$(docker buildx imagetools inspect "$name:sha-$SOURCE_SHA" --format '{{.Manifest.Digest}}')" ||
    die "$name:sha-$SOURCE_SHA is not published"
  [[ "$digest" =~ ^sha256:[0-9a-f]{64}$ ]] || die "invalid digest for $name"
  grep -qE "$pinned" <<<"$updated" || die "main: no pinned $name in $file"
  # An image whose code did not change keeps its digest, so its container keeps running.
  replaced=no
  if grep -E "$pinned" <<<"$main_content" | grep -vF "$name@$digest" >/dev/null; then
    replaced="**yes**"
    changed+="${changed:+, }$component"
  fi
  updated="$(sed -E "s#$pinned#\1: $name@$digest#" <<<"$updated")"
  digests+="| \`$name\` | $replaced | \`$digest\` |"$'\n'
done

[[ "$updated" != "$main_content" ]] || skip "main already pins this release"

title="chore(deploy): release run-$RUN_NUMBER"
work="$(mktemp -d)"
trap 'git worktree remove --force "$work/tree" 2>/dev/null || true; rm -rf "$work"' EXIT

if [[ "$updated" != "$proposed" ]]; then
  # Always rebuilt from main, so the branch is one commit that touches one file.
  git worktree add -q --detach "$work/tree" "$main_sha"
  printf '%s\n' "$updated" >"$work/tree/$file"
  git -C "$work/tree" commit -q -m "$title" -m "Source: $SOURCE_SHA" -- "$file"
  # Fails instead of overwriting if the branch moved since it was inspected.
  git -C "$work/tree" push -q --force-with-lease="refs/heads/$branch:$remote_tip" origin "HEAD:refs/heads/$branch"
fi

migrations=""
if [[ -n "$released_sha" ]]; then
  migrations="$(git diff --name-only "$released_sha" "$SOURCE_SHA" -- auth/migrations backend/src/main/resources/db/migration ai-service/migrations)"
fi

{
  echo "Merging this deploys to production. doco-cd picks up \`main\` at its next poll."
  echo
  echo "Source: $SOURCE_SHA, published by $RUN_URL"
  echo
  if grep -qE "image: $image-deployer@" <<<"$updated"; then
    echo "Services that change: **${changed:-none}**. All of them start again, on the side that does not serve."
  else
    echo "Services that change: **${changed:-none}**. The others keep running."
  fi
  echo
  echo "| Image | Changes | Digest |"
  echo "|---|---|---|"
  echo "$digests"
  if [[ -n "$migrations" ]]; then
    echo "**Database migrations in this release. Back up the database before merging.**"
    echo
    sed 's/.*/- `&`/' <<<"$migrations"
    echo
  fi
  if [[ -n "$migrations" ]]; then
    echo "Reverting this keeps the new schema and runs the previous images on it. That works as long as the migrations only add, see AGENTS.md."
    echo
  fi
  echo "The \`$branch\` branch is rewritten on every release. Do not commit to it."
} >"$work/body"

number="$(gh api "repos/$REPO/pulls?state=open&base=main&head=${REPO%/*}:$branch" --jq '.[0].number // empty')"
if [[ -n "$number" ]]; then
  url="$(gh api -X PATCH "repos/$REPO/pulls/$number" -f title="$title" -F body=@"$work/body" --jq .html_url)"
else
  url="$(gh api "repos/$REPO/pulls" -f title="$title" -f head="$branch" -f base=main -F body=@"$work/body" --jq .html_url)"
fi
echo "Release proposal: $url"
[[ -z "${GITHUB_STEP_SUMMARY:-}" ]] || echo "Release proposal: $url" >>"$GITHUB_STEP_SUMMARY"
