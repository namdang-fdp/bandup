# Production deployment

Merging a release pull request is the only way to deploy. doco-cd on the server watches `main` and applies this directory. Nobody deploys over SSH.

## Release

1. Merge a code pull request into `main`.
2. CI runs its checks, builds the four images and pushes them to GHCR with the tag `sha-<commit>`.
3. The release bot opens or updates one pull request from `automation/release`. It changes only the digests in `compose.prod.yaml`.
4. Review it and merge it. doco-cd picks it up at its next poll and starts migrate, auth, backend and frontend in that order. The AI service starts on its own and blocks nothing.

Changes to docs or to this directory build no images. The bot rewrites its branch on every release, so do not commit to it.

## Roll back

Revert the release pull request and merge the revert. doco-cd deploys the previous digests.

**A release with an auth migration cannot be rolled back this way.** The older auth image refuses to start on a database with a migration it does not know. Fix forward, or restore the database. The release pull request says when this applies, so back up the database before merging it.

After a revert across an AI migration, `bandup-ai-migrate` fails and the previous AI service runs on the newer `ai_cost` schema. The other services are not affected.

## Change a setting or secret

```sh
cd deploy
sops edit secrets.prod.enc.env
bash check.sh
```

This needs an age private key that matches `.sops.yaml`. Commit the file and open a pull request. Merging it redeploys the stack. The repository is public: encrypted values stay in its history forever, so if a private key leaks, replace every secret encrypted with it.

## AI service

`bandup-ai` runs the real providers and has no public route. Only containers on the shared network reach it, and `/internal/*` needs `AI_SERVICE_KEY`.

**Before its first start on a new server,** create the schema once as the database administrator: `CREATE SCHEMA ai_cost AUTHORIZATION bandup_app; REVOKE ALL ON SCHEMA ai_cost FROM public;`

**Switch it off.** Set `scale: 0` on `bandup-ai`. Hiding it behind a Compose profile leaves the container running.

**After a release with an AI migration,** read the log of `bandup-ai-migrate`. A failure there stops nothing, on purpose.

**Learners use it** through `AI_SERVICE_URL` and `AI_SERVICE_KEY` of `bandup-backend`. The two turn on everything at once: grading, feedback on ideas, shadowing, sentence practice and transcript drafts. Merging a change to them takes effect in about a minute, so before turning it on:

1. The AI text on `/privacy` is live.
2. Add up the length of the published recordings. Each one is prepared once, with as many seconds of Azure Speech as it is long. The free tier has 5 hours a month and takes one call at a time, so scoring a spoken sentence answers "busy" meanwhile.
3. The feedback on ideas was measured with the real model. It was on 25 December 2026: five of five answers were usable, in 4 to 10 seconds and for about 0.006 USD each. Run `ai-service/tests/live_ideas.py` again after a change of its prompt or model.

No feature sends anything to Groq yet. Before one does, add Groq to `/privacy` and check that Zero Data Retention is on there.

**Turn it off for learners.** Remove `AI_SERVICE_URL` from `bandup-backend`. The site keeps working: grading and the scoring of spoken sentences disappear, and the ideas page says that there is no feedback now.

## Packages from scripts

Scripts send tests to `/api/v1/intake` with a token. The first release with it needs two steps on the server.

**Before you merge its release pull request,** create the schema as the database administrator. The role of the app may not create one, so without it the migration stops with `permission denied` and the new backend does not start:

```sql
CREATE SCHEMA intake AUTHORIZATION bandup_app;
REVOKE ALL ON SCHEMA intake FROM public;
```

If you were too late, run them and start the backend again. Nothing is lost.

**Let large packages through nginx.** A bulk token may send 10 MB in one request, so give `location /api/v1/intake/` a `client_max_body_size 11m;` and leave the rest of the site as it is. Below that nginx answers 413 before BandUp sees the package. Cloudflare allows 100 MB.

Solving packages again with AI needs no new setting. It stops at 1 USD a day, inside the 2 USD for imports and generated tests: `bandup.content.ai-budget` in `application.yml`.

## Set up the release bot

1. Create the GitHub environment `release` and allow only the branch `main`. Do this first: GitHub creates a missing environment without any branch rule.
2. Create a GitHub App with write access to contents and pull requests, no webhook, and install it on this repository only.
3. Store `RELEASE_BOT_CLIENT_ID` and `RELEASE_BOT_PRIVATE_KEY` as secrets of that environment, not of the repository.

Until then CI still publishes images, but opens no release pull request. After the first publication, set the GHCR packages to public.

## Files

| File | Purpose |
|---|---|
| `../.doco-cd.yaml` | Points doco-cd here. It must stay in the repository root. |
| `compose.prod.yaml` | The production stack, pinned by digest |
| `secrets.prod.enc.env` | Settings and secrets, encrypted with SOPS |
| `check.sh` | CI rules for this directory. It decrypts nothing. |
| `propose-release.sh` | Run by CI to open the release pull request |

Run the script tests with `for t in deploy/test/*.test.sh; do bash "$t"; done`.
