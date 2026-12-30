#!/usr/bin/env bash
# Run once by the owner, on a new branch from main: from the single stack to two sides.
# compose.prod.yaml then starts the same images as before, but through the deploy tool.
# Changes files only. README.md has the steps on the server that come first.
set -euo pipefail

cd "$(dirname "$0")"
image=ghcr.io/namdang-fdp/bandup

die() { echo "$*" >&2; exit 1; }

[[ -f compose.deployer.yaml ]] || die "This was done already: compose.deployer.yaml is gone"
release="$(grep -m1 '^# release: ' compose.prod.yaml)"
sha="${release##*sha-}"
updated="$(cat compose.deployer.yaml)"
updated="${updated/"$(grep -m1 '^# release: ' compose.deployer.yaml)"/$release}"
for component in auth backend frontend ai avatar; do
  digest="$(grep -m1 -oE "$image-$component@sha256:[0-9a-f]{64}" compose.prod.yaml)" || die "$component has no digest in compose.prod.yaml"
  updated="$(sed -E "s#$image-$component@sha256:[0-9a-f]{64}#$digest#" <<<"$updated")"
done
digest="$(docker buildx imagetools inspect "$image-deployer:sha-$sha" --format '{{.Manifest.Digest}}')" ||
  die "The release in compose.prod.yaml is older than the deploy tool. Merge the next release first."
updated="$(sed -E "s#$image-deployer@sha256:[0-9a-f]{64}#$image-deployer@$digest#" <<<"$updated")"

printf '%s\n' "$updated" >compose.prod.yaml
rm compose.deployer.yaml
# The tool stops the old services itself, after the switch. And it may have to wait for a speaking
# session: beyond the timeout doco-cd kills it and starts over.
sed -i -E 's/^timeout: .*/timeout: 55m\n# deploy.sh stops what is not in the file any more, after the switch.\nremove_orphans: false/; s/^# Each retry recreates the whole stack, and/# Each retry runs the deploy tool again, and/' ../.doco-cd.yaml
bash check.sh
git --no-pager diff --stat -- . ../.doco-cd.yaml
echo "Read the diff, commit it and open a pull request. Merging it is the first switch."
