#!/usr/bin/env bash
# Decides which images have to be built.
#
#   images.sh changed <file>      JSON list of the images to try in a pull request. <file> holds
#                                 the changed paths, each followed by a NUL byte.
#   images.sh reuse <component>   run on main. Gives the last image the tag of HEAD if nothing in
#                                 its directory has changed, and prints "digest=<digest>".
#                                 Prints "digest=" if the image has to be built.
set -euo pipefail

image=ghcr.io/namdang-fdp/bandup
components=(auth backend frontend ai avatar deployer)
# Tags are looked up one by one. Further back than this, building is quicker than looking.
max_commits=100

directory() {
  case "$1" in
    ai | avatar) echo "$1-service" ;;
    auth | backend | frontend | deployer) echo "$1" ;;
    *) echo "unknown image: $1" >&2; exit 2 ;;
  esac
}

changed() { # file
  local component file list=()
  for component in "${components[@]}"; do
    while IFS= read -r -d '' file; do
      case "$file" in
        # These decide how every image is built.
        "$(directory "$component")"/* | .github/workflows/ci.yml | .github/scripts/*)
          list+=("$component")
          break
          ;;
      esac
    done <"$1"
  done
  jq -cn '$ARGS.positional' --args "${list[@]}"
}

digest_of() { # reference -> prints its digest, fails if there is none
  local digest
  digest="$(docker buildx imagetools inspect "$1" --format '{{.Manifest.Digest}}' 2>/dev/null)" || return 1
  [[ "$digest" =~ ^sha256:[0-9a-f]{64}$ ]] && echo "$digest"
}

# Compares with the last commit that has an image, not with the last commit: if a run failed
# before it published, its changes are still waiting to be built.
reuse() { # component -> prints the digest, or nothing
  local name="$image-$1" dir head commit digest=""
  dir="$(directory "$1")"
  head="$(git rev-parse HEAD)"
  while IFS= read -r commit; do
    if digest="$(digest_of "$name:sha-$commit")"; then break; fi
  done < <(git rev-list --first-parent -n "$max_commits" HEAD)
  if [[ -z "$digest" ]]; then
    echo "::notice::$1: no image found, so it is built" >&2
    return
  fi
  if ! git diff --quiet "$commit" HEAD -- "$dir"; then
    echo "::notice::$1: changed since $commit, so it is built" >&2
    return
  fi
  if [[ "$commit" != "$head" ]]; then
    # Without --prefer-index=false a single manifest is wrapped, which changes its digest.
    if ! docker buildx imagetools create --prefer-index=false --tag "$name:sha-$head" "$name@$digest" >&2 ||
      [[ "$(digest_of "$name:sha-$head")" != "$digest" ]]; then
      echo "::warning::$1: could not reuse the image of $commit, so it is built" >&2
      return
    fi
  fi
  echo "::notice::$1: not changed since $commit, so its image stays" >&2
  echo "$digest"
}

[[ $# -eq 2 ]] || { echo "usage: images.sh changed <file> | reuse <component>" >&2; exit 2; }
case "$1" in
  changed) changed "$2" ;;
  reuse)
    directory "$2" >/dev/null
    digest="$(reuse "$2")"
    echo "digest=$digest"
    ;;
  *) echo "unknown command: $1" >&2; exit 2 ;;
esac
