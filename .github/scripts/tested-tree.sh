#!/usr/bin/env bash
# Finds out whether exactly these files have already passed CI in a pull request.
#
#   tested-tree.sh name <areas>   the name of the artifact that a passed run leaves behind
#   tested-tree.sh find <areas>   prints true or false
#
# A pull request is tested on its merge commit. If main has not moved since, merging gives the
# same tree. <areas> are the parts of CI that ran for the change, such as "auth-backend": a run
# that tested fewer of them proves nothing about the others.
#
# Environment for find: REPO (owner/name) and GH_TOKEN with actions: read (read by gh).
# find never fails. Any doubt means false, and then every test runs.
set -euo pipefail

workflow=.github/workflows/ci.yml

name() { echo "tested-$(git rev-parse 'HEAD^{tree}')-$1"; }

note() { echo "::notice::$*" >&2; }

find_run() { # name -> prints the run that left it
  local runs run
  # Anybody can open a pull request from a fork and name an artifact as they like.
  runs="$(gh api "repos/$REPO/actions/artifacts?name=$1&per_page=100" |
    jq -r '.artifacts[] | select(.expired == false) | .workflow_run
      | select(.repository_id != null and .repository_id == .head_repository_id) | .id')" || return 1
  for run in $runs; do
    if gh api "repos/$REPO/actions/runs/$run" | jq -e --arg repo "$REPO" --arg workflow "$workflow" '
      .path == $workflow and .event == "pull_request" and .status == "completed" and .conclusion == "success"
        and .repository.full_name == $repo and .head_repository.full_name == $repo' >/dev/null; then
      echo "$run"
      return
    fi
  done
}

[[ $# -eq 2 && "$2" =~ ^[a-z-]+$ ]] || { echo "usage: tested-tree.sh name|find <areas>" >&2; exit 2; }
case "$1" in
  name) name "$2" ;;
  find)
    if ! run="$(find_run "$(name "$2")")"; then
      note "The GitHub API did not answer as expected, so every test runs."
      echo false
    elif [[ -z "$run" ]]; then
      note "No passed pull request had exactly these files, so every test runs."
      echo false
    else
      note "Run $run already tested exactly these files: https://github.com/$REPO/actions/runs/$run"
      echo true
    fi
    ;;
  *) echo "unknown command: $1" >&2; exit 2 ;;
esac
