# Production deployment

Merging a release pull request is the only way to deploy. doco-cd on the server watches `main` and applies this directory. Nobody deploys over SSH.

## Release

1. Merge a code pull request into `main`.
2. CI runs its checks, builds the three images and pushes them to GHCR with the tag `sha-<commit>`.
3. The release bot opens or updates one pull request from `automation/release`. It changes only the digests in `compose.prod.yaml`.
4. Review it and merge it. doco-cd picks it up at its next poll and starts migrate, auth, backend and frontend in that order.

Changes to docs or to this directory build no images. The bot rewrites its branch on every release, so do not commit to it.

## Roll back

Revert the release pull request and merge the revert. doco-cd deploys the previous digests.

**A release with an auth migration cannot be rolled back this way.** The older auth image refuses to start on a database with a migration it does not know. Fix forward, or restore the database. The release pull request says when this applies, so back up the database before merging it.

## Change a setting or secret

```sh
cd deploy
sops edit secrets.prod.enc.env
bash check.sh
```

This needs an age private key that matches `.sops.yaml`. Commit the file and open a pull request. Merging it redeploys the stack. The repository is public: encrypted values stay in its history forever, so if a private key leaks, replace every secret encrypted with it.

## Set up the release bot

1. Create the GitHub environment `release` and allow only the branch `main`. Do this first: GitHub creates a missing environment without any branch rule.
2. Create a GitHub App with write access to contents and pull requests, no webhook, and install it on this repository only.
3. Store `RELEASE_BOT_CLIENT_ID` and `RELEASE_BOT_PRIVATE_KEY` as secrets of that environment, not of the repository.

Until then CI still publishes images, but opens no release pull request. After the first publication, set the three GHCR packages to public.

## Files

| File | Purpose |
|---|---|
| `../.doco-cd.yaml` | Points doco-cd here. It must stay in the repository root. |
| `compose.prod.yaml` | The production stack, pinned by digest |
| `secrets.prod.enc.env` | Settings and secrets, encrypted with SOPS |
| `check.sh` | CI rules for this directory. It decrypts nothing. |
| `propose-release.sh` | Run by CI to open the release pull request |

Run the script tests with `for t in deploy/test/*.test.sh; do bash "$t"; done`.
