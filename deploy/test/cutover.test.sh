#!/usr/bin/env bash
# Runs cutover.sh on a copy, with a fake `docker buildx`.
set -euo pipefail

root="$(cd "$(dirname "$0")/../.." && pwd)"
[[ -f "$root/deploy/compose.deployer.yaml" ]] || { echo "done already"; exit 0; }
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/bin" "$work/repo"
cp -r "$root/deploy" "$root/deployer" "$root/.doco-cd.yaml" "$work/repo/"
git -C "$work/repo" init -q
digest="sha256:$(printf '7%.0s' {1..64})"
printf '#!/usr/bin/env bash\n[[ "$1" == buildx ]] || PATH="%s" exec docker "$@"\n[[ -z "${MISSING:-}" ]] || exit 1\necho %s\n' "$PATH" "$digest" >"$work/bin/docker"
chmod +x "$work/bin/docker"
export PATH="$work/bin:$PATH"
cd "$work/repo/deploy"

fail() { echo "  FAIL $1"; exit 1; }
before="$(sha256sum compose.prod.yaml)"
MISSING=1 bash cutover.sh >/dev/null 2>&1 && fail "goes on without an image of the tool"
[[ "$(sha256sum compose.prod.yaml)" == "$before" ]] || fail "changes a file although it failed"
echo "  ok   needs a release that has the tool"

cp compose.prod.yaml "$work/old"
bash cutover.sh >/dev/null || fail "does not run"
for name in auth backend frontend ai avatar; do
  line="$(grep -m1 -oE "bandup-$name@sha256:[0-9a-f]{64}" "$work/old")"
  grep -q "_IMAGE: ghcr.io/namdang-fdp/$line" compose.prod.yaml || fail "$name is not the image from before"
done
grep -q "image: ghcr.io/namdang-fdp/bandup-deployer@$digest" compose.prod.yaml || fail "the tool has no digest"
[[ "$(head -1 "$work/old")" == "$(head -1 compose.prod.yaml)" ]] || fail "the release line changed"
grep -q '^remove_orphans: false' ../.doco-cd.yaml && grep -q '^timeout: 55m' ../.doco-cd.yaml || fail "doco-cd is not told"
echo "  ok   starts the same images through the tool"
bash cutover.sh >/dev/null 2>&1 && fail "runs twice"
echo "  ok   runs only once"
