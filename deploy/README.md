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

Scripts send content to `/api/v1/intake` with a token, and AIs connect to `/api/v1/mcp` with the same token. The first release with it needs two steps on the server.

**Before you merge its release pull request,** create the schema as the database administrator. The role of the app may not create one, so without it the migration stops with `permission denied` and the new backend does not start:

```sql
CREATE SCHEMA intake AUTHORIZATION bandup_app;
REVOKE ALL ON SCHEMA intake FROM public;
```

If you were too late, run them and start the backend again. Nothing is lost.

**Let large packages through nginx.** A bulk token may send 10 MB in one request, so give `location /api/v1/intake/` a `client_max_body_size 11m;` and leave the rest of the site as it is. Below that nginx answers 413 before BandUp sees the package. Cloudflare allows 100 MB.

**After the release, try the address for AIs once.** `/api/v1/mcp` needs nothing new in nginx: every call is one short POST with a JSON answer, and it does not need the larger body size. Cloudflare may still challenge a client that is not a browser. `curl -i -X POST https://<site>/api/v1/mcp` must answer 401 with JSON from BandUp. If it shows a Cloudflare page instead, let that path skip bot checks.

**Decks that are shared already stay shared.** The migration keeps a copy of each one as it is on that day, as if a reviewer had approved it. From then on every change needs a review, also yours. Look at the library once after the release.

Solving packages again with AI needs no new setting. It stops at 1 USD a day, inside the 2 USD for imports and generated tests: `bandup.content.ai-budget` in `application.yml`.

## Study rooms

Two switches on `bandup-backend`, both `"true"` since 26 December 2026: `ROOM_ENABLED` for the rooms and `ROOM_VIDEO_ENABLED` for calls inside them. While rooms are off, the menu entry is gone and the API and the socket refuse. Merging a change to a switch takes effect in about a minute.

**Let the socket through first.** The Nginx of dorriss-server already does: its BandUp server passes `Upgrade` on for every path. On another server, add the blocks below. Rooms keep one WebSocket open at `/api/v1/socket`, and the Nginx on the server is not part of this repository. In its `http` block:

```nginx
map $http_upgrade $connection_upgrade {
    default upgrade;
    ''      close;
}
```

In the `server` block of the site. Use the target that the location for `/api/` uses there:

```nginx
location = /api/v1/socket {
    proxy_pass http://bandup-backend:8080;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection $connection_upgrade;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 90s;
}
```

The server sends something every 25 seconds, so 90 seconds are enough. Cloudflare passes WebSockets on when *Network > WebSockets* is on for the zone, which is the default. Check with `nginx -t`, then reload.

**Turn rooms on.**

1. The study room text on `/privacy` is live.
2. Give the backend room in its 768 MB. With 200 people in rooms and today's settings it reached 746 MB, and the kernel stops it at 768. Set `JAVA_TOOL_OPTIONS: -XX:MaxRAMPercentage=45` and add `MALLOC_ARENA_MAX: "2"`: the same test then stayed at 631 MB with the same speed. Imports and test generation were not measured with the smaller heap, so watch `docker stats` after the release.
3. Set `ROOM_ENABLED: "true"` and merge.
4. Open a room in two browsers. The other person has to turn up within a second, and the clock has to start on both. If a room says that it is reconnecting, the socket does not get through Nginx.

**Turn calls on.** They send picture and sound through [Cloudflare Realtime](https://developers.cloudflare.com/realtime/sfu/), which costs money beyond 1,000 GB a month.

1. Read the [prices](https://developers.cloudflare.com/realtime/sfu/platform/pricing/) again. The numbers in [ADR-014](../docs/adr/014-study-rooms.md) are from 26 December 2026.
2. In the Cloudflare dashboard create a Realtime SFU app, and a TURN key for networks that block UDP.
3. Put `CLOUDFLARE_SFU_APP_ID`, `CLOUDFLARE_SFU_APP_TOKEN`, `CLOUDFLARE_TURN_KEY_ID` and `CLOUDFLARE_TURN_TOKEN` into the secrets file, and uncomment the same lines in `compose.prod.yaml`.
4. Optional: a token that only reads account analytics, as `CLOUDFLARE_ANALYTICS_ACCOUNT_ID` and `CLOUDFLARE_ANALYTICS_TOKEN`. BandUp then uses the larger one of its estimate and what Cloudflare counted.
5. Set `ROOM_VIDEO_ENABLED: "true"` and merge. Call from two real devices, one of them on mobile data.
6. Compare the traffic on `/admin/rooms` with the Cloudflare dashboard after the first day.

**Caps.** From 900 GB in a month every room only hears each other, from 980 GB on there are no calls until the next month. `ROOM_VIDEO_CAP_GB` and `ROOM_AUDIO_CAP_GB` change them. Set `ROOM_VIDEO_ENABLED: "false"` to stop calls at once: the rooms keep working.

**Only one backend.** Who is in a room is kept in memory. A second backend needs a shared channel first, see ADR-014.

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
