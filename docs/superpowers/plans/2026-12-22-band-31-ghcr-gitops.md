# BAND-31 GHCR Images and GitOps Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.
>
> **Gate:** the owner chose the LiftPing model, public GHCR images and no local rehearsal (2026-12-22). The owner approved the spec, inline execution.

**Goal:** Green `main` publishes three images to GHCR and a bot opens the digest pull request; merging it is what deploys through doco-cd.

**Architecture:** `ci.yml` gains a build-only job for pull requests, a publish job and a propose job for `main`. `deploy/` holds the production Compose stack pinned by digest and its SOPS file. The proposal script is adapted from LiftPing's `propose-deployment.sh` for three images in the same repository.

**Tech Stack:** GitHub Actions, Docker Buildx, Compose, doco-cd, SOPS 3.13 with age, Bash.

**Spec:** `docs/superpowers/specs/2026-12-22-band-31-ghcr-gitops-design.md`

## Global Constraints

- Branch `feature/band-31-ghcr-gitops`, one PR, atomic English commits ending with the Co-Authored-By line. Push only to `origin` when the owner asks. Never merge.
- Do not touch the VPS, DNS, Cloudflare or doco-cd's live configuration.
- The repo is public: no server IP, SSH user, Docker network name, email or secret in files, commits or the PR.
- Images: `ghcr.io/namdang-fdp/bandup-{auth,backend,frontend}`, `linux/amd64`, tag `sha-<40 hex>`, never `latest`.
- Only the `publish` job has `packages: write`. No job's `GITHUB_TOKEN` has `contents: write`, and no job has an age key. The bot key is readable only in environment `release`.
- Job names already in `ci.yml` stay unchanged. `checks` stays the required check.
- Actions pinned by SHA: `docker/setup-buildx-action@bb05f3f5519dd87d3ba754cc423b652a5edd6d2c # v4.2.0`, `docker/login-action@dbcb813823bdd20940b903addbd779551569679f # v4.6.0`, `docker/build-push-action@53b7df96c91f9c12dcc8a07bcb9ccacbed38856a # v7.3.0`, `actions/create-github-app-token@f418cff399f7aef4c2f0ad47e25ca7a6abbdd6fc # v3.4.0`.

## Review Focus

1. A release that crosses an auth migration cannot be rolled back: the PR must say so (Task 3).
2. Re-running an old workflow must not propose older code over a newer release (Task 3).
3. One of three images missing from the registry must stop the proposal before anything is pushed (Task 3).
4. A secret file saved in plaintext must fail CI without printing its values (Task 1).
5. A new `${VAR}` in Compose that nobody added to the secret file must fail CI, not the deployment (Task 1).

---

### Task 1: Production stack and its checks

**Files:**
- Create: `.doco-cd.yaml`, `deploy/compose.prod.yaml`, `deploy/check.sh`, `deploy/test/check.test.sh`

**Interfaces:**
- Produces: `deploy/check.sh [dir]`, default its own directory, exit 0 or 1, prints file and variable names only. Services `bandup-migrate`, `bandup-auth`, `bandup-backend`, `bandup-frontend`. A line `# release: run-<N> sha-<40 hex>` at the top of `compose.prod.yaml`, initially `run-0` and 40 zeros.

- [x] **Step 1: Write `check.test.sh`.** Each case copies a valid fixture to a temp directory, breaks one thing and runs `check.sh` on it:
  - valid fixture → 0
  - image with a tag instead of a digest → 1; a `build:` key → 1; a `ports:` key → 1; a bind mount → 1
  - `${NEW_VAR:?}` missing from the secret file → 1, output contains `NEW_VAR`
  - secret file holding `AUTH_SERVICE_KEY=plain-value` → 1, output does **not** contain `plain-value`
  - secret file absent → 1
- [x] **Step 2: Run it.** `bash deploy/test/check.test.sh`. Expected: FAIL, `check.sh` is missing.
- [x] **Step 3: Write `check.sh`.** Build a dummy env from the variables Compose references, render with `docker compose --env-file <dummy> config --format json`, and assert on that JSON with `jq`. Every secret value must start with `ENC[`, except keys starting with `sops_`; blank values and comments are allowed.
- [x] **Step 4: Write `.doco-cd.yaml`:** `name: bandup-prod`, `reference: main`, `working_dir: deploy`, `compose_files: [compose.prod.yaml]`, `env_files: [secrets.prod.enc.env]`, `timeout: 5m`, `retry: {limit: 2, delay: 1m}`, `prune_images: false`.
- [x] **Step 5: Write `compose.prod.yaml`.**
  - Images use 64 zeros as digest. `bandup-migrate` uses the auth image with `["bun", "dist/migrate.js"]`, `restart: "no"` and the healthcheck disabled. The others use `restart: unless-stopped` and their image healthcheck.
  - `bandup-auth` waits for migrate `service_completed_successfully`; backend waits for auth `service_healthy`; frontend waits for backend `service_healthy`.
  - Auth env: `APP_URL`, `AUTH_SERVICE_KEY`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_DATABASE_URL`, `EMAIL_FROM`, `RESEND_API_KEY`, and `{GOOGLE,GITHUB,FACEBOOK}_CLIENT_{ID,SECRET}` with empty defaults. Migrate gets only `BETTER_AUTH_DATABASE_URL`.
  - Backend env: `BANDUP_DB_URL`, `BANDUP_DB_USER`, `BANDUP_DB_PASSWORD`, `AUTH_SERVICE_KEY`, `APP_URL`, `INITIAL_ADMIN_EMAIL` (empty default), `STORAGE_ENDPOINT`, `STORAGE_PUBLIC_URL`, `STORAGE_ACCESS_KEY`, `STORAGE_SECRET_KEY`; fixed `AUTH_UPSTREAM_URL: http://bandup-auth:3001` and `JAVA_TOOL_OPTIONS: -XX:MaxRAMPercentage=60`.
  - Frontend: no environment; it reads none since BAND-38.
  - Required variables use `${NAME:?Required}`. `mem_limit`: auth and migrate 256m, frontend 256m, backend 768m.
  - One external network, `name: ${INFRA_NETWORK:?Required}`.
- [x] **Step 6: Run the checks.** `bash deploy/test/check.test.sh`, `bash deploy/check.sh` and the `trivy-policy` command from `ci.yml`. Expected: all cases pass, no Trivy findings; `check.sh` on the real directory passes once Task 4, done before Task 2, adds the secret file.
- [x] **Step 7: Commit.** `feat(deploy): add the production stack pinned by digest (BAND-31)`

### Task 2: Build on pull requests, publish from main

**Files:**
- Modify: `backend/Dockerfile`, `.github/workflows/ci.yml`

**Interfaces:**
- Consumes: `deploy/check.sh`, `deploy/test/*.test.sh`.
- Produces: `sha-<commit>` tags for all three images. Task 3 reads the digests back by tag.

- [x] **Step 1: Reproduce the broken clean build.** `docker buildx create --name band31-cold`, then `docker buildx build --builder band31-cold --no-cache ./backend`. Expected: FAIL with `Failed to validate Maven distribution SHA-256`. The JDK image has no `unzip`, so `mvnw` fetches the `.tar.gz` while the pinned checksum is for the `.zip`.
- [x] **Step 2: Fix `backend/Dockerfile`.** Install `unzip` in the `build` stage. Add `ARG MVNW_REPOURL=`; when it is set, both Maven commands also use a generated settings file outside `/root/.m2` that mirrors `central` to that URL. The `images` and `publish` jobs pass the workflow's `MVNW_REPOURL`.
- [x] **Step 3: Build clean again**, without and with the build argument, on two separate empty builders in parallel. Expected: both succeed (the trial took 173 s), and the second log downloads nothing from `repo.maven.apache.org`. Remove both builders. Commit: `fix(backend): build the image from a clean cache (BAND-31)`
- [x] **Step 4: Add output `app` to `changes`:** `true` when `frontend`, `auth` or `backend` is true. `deploy/*`, `.doco-cd.yaml` and `docs/*` match no case, so they leave it `false`.
- [x] **Step 5: Add job `deploy-config`** (always runs): `bash deploy/check.sh`, then every `deploy/test/*.test.sh`.
- [x] **Step 6: Add job `images`** (`pull_request` and `app == 'true'`): matrix of the three components, `push: false`, `cache-from: type=gha,scope=<component>`, no login.
- [x] **Step 7: Add both jobs to `checks`.** `deploy-config` must be `success`. `images` must be `success` when the event is `pull_request` and `app` is true, otherwise `skipped`.
- [x] **Step 8: Add job `publish`:** `needs: [changes, checks]`, `if: github.event_name == 'push' && github.ref == 'refs/heads/main' && needs.changes.outputs.app == 'true'`, permissions `contents: read` and `packages: write`, same matrix, `push: true`, GHCR login with `GITHUB_TOKEN`, `cache-to: type=gha,mode=max,scope=<component>`, OCI labels `source` and `revision`. Write image and digest to the summary.
- [x] **Step 9: Check it.** Run `actionlint` through its container. Run the `paths` script against three real ranges: a docs-only merge, a frontend merge and a temporary commit touching only `deploy/compose.prod.yaml`. Expected `app`: `false`, `true`, `false`.
- [x] **Step 10: Commit.** `ci: build images on pull requests and publish them from main (BAND-31)`

### Task 3: Release bot

**Files:**
- Create: `deploy/propose-release.sh`, `deploy/test/propose-release.test.sh`
- Modify: `.github/workflows/ci.yml`

**Interfaces:**
- Consumes: the `# release:` line and image lines from Task 1, tags from Task 2, secrets `RELEASE_BOT_CLIENT_ID` and `RELEASE_BOT_PRIVATE_KEY` in environment `release`.
- Produces: `propose-release.sh` with env `SOURCE_SHA`, `RUN_NUMBER`, `RUN_URL`, `REPO`, `GH_TOKEN`, run in a full-history checkout. Branch `automation/release`, PR title `chore(deploy): release run-<N>`.

- [x] **Step 1: Write `propose-release.test.sh`.** Reuse the structure of LiftPing's `propose-deployment.test.sh`: throwaway repositories, a fake `gh`, plus a fake `docker` that returns digests. Cases:
  - first release: only `deploy/compose.prod.yaml` changes, all four image lines carry the right digest, the `# release:` line is updated, `main` is untouched, one PR is created
  - second release with the PR open: still one commit on top of `main`, the PR is updated
  - same release again: no push
  - older run number, and an older commit under a newer run number: exit 0, nothing pushed
  - one image missing, or a digest that is not `sha256:` plus 64 hex: exit 1, no branch
  - the range adds `auth/migrations/004_x.sql`: PR body contains `cannot be rolled back`
  - the current release is the 40-zero placeholder: treated as the first release, no ancestry check
- [x] **Step 2: Run it.** `bash deploy/test/propose-release.test.sh`. Expected: FAIL, script missing.
- [x] **Step 3: Write `propose-release.sh`,** adapted from LiftPing's script. Read all three digests with `docker buildx imagetools inspect <image>:sha-<commit> --format '{{.Manifest.Digest}}'` before changing anything. Build the branch from `origin/main` in a temporary `git worktree` and push with `--force-with-lease`. It never merges. The PR body lists the commit, digests, workflow run, and changed files under `auth/migrations` and `backend/src/main/resources/db/migration`.
- [x] **Step 4: Run the test again.** Expected: PASS.
- [x] **Step 5: Add job `propose`:** `needs: publish`, `environment: release`, permissions `contents: read` and `packages: read`, a concurrency group `release` without cancellation. Check out with full history, log in to GHCR, create an App token limited to this repository with `contents` and `pull-requests` write, then run the script. When the App secrets are missing, end with a notice instead of a failure, so publishing works before the App exists.
- [x] **Step 6: Run `actionlint`** through its container. Expected: no findings.
- [x] **Step 7: Commit.** `ci: let the release bot propose digest updates (BAND-31)`

### Task 4: Encrypted production secrets

**Files:**
- Create: `deploy/.sops.yaml`, `deploy/secrets.prod.enc.env`

- [x] **Step 1: Write `.sops.yaml`** with one rule, `path_regex: secrets\.prod\.enc\.env$`, and the two public recipients the owner approved (the ones doco-cd already uses).
- [x] **Step 2: Create the file without writing plaintext to disk.** Pipe dotenv text into `sops encrypt --input-type dotenv --output-type dotenv --filename-override secrets.prod.enc.env`. Generate `AUTH_SERVICE_KEY`, `BETTER_AUTH_SECRET`, `STORAGE_SECRET_KEY` and the DB password with `openssl rand -hex 32`. Set `APP_URL=https://bandup.dorriss.com`. Values only the owner or BAND-32 knows get the text `CHANGE_ME`. Never copy values from a local `.env`.
- [x] **Step 3: Check it.** `bash deploy/check.sh` exits 0 without the notice. `gitleaks git --redact --log-opts=origin/main..HEAD` finds nothing after the commit. The `trivy-policy` command from `ci.yml` reports no findings.
- [x] **Step 4: Commit.** `feat(deploy): add SOPS-encrypted production settings (BAND-31)`

### Task 5: Documentation

**Files:**
- Create: `deploy/README.md`
- Modify: `docs/adr/009-delivery.md`, `docs/adr/README.md`, `docs/architecture/target.md`

- [x] **Step 1: Write `deploy/README.md`** in English: how to release, roll back (with the auth migration limit), and edit secrets with `sops edit`.
- [x] **Step 2: Update ADR-009 D2** to Accepted (BAND-31, 2026-12-22): `deploy/` in this repo, root `.doco-cd.yaml`, digest PR opened by the release bot and merged by the owner, secrets readable by the owner and doco-cd. Keep D6 Proposed. Update its row in the ADR index.
- [x] **Step 3: Update `target.md`:** stage 3 order becomes BAND-31 → 32 → 30, with the owner's reason (audit identity on a running deployment).
- [x] **Step 4: Check** that every relative link and referenced path in the changed docs exists.
- [x] **Step 5: Commit.** `docs: record the GitOps layout and the new delivery order (BAND-31)`

## After the owner merges

These cannot be proven in the PR, because pull requests must not push images:

- [ ] The owner creates the GitHub App and the `release` environment, limited to `main`.
- [ ] `publish` pushes three images, and the owner sets each package to public.
- [ ] An anonymous `docker pull` by digest works.
- [ ] The bot opens the first release PR with passing checks; merging it builds no image.

Running the pinned digests, rollback, skipped redeploys and memory use are verified on the VPS in BAND-32.
