# Production deployment

Merging a release pull request is the only way to deploy. doco-cd on the server watches `main` and applies this directory. Nobody deploys over SSH.

## Release

1. Merge a code pull request into `main`.
2. CI runs its checks and gives all five images in GHCR the tag `sha-<commit>`. It builds only the images whose directory has changed, see [what CI does not repeat](#what-ci-does-not-repeat).
3. The release bot opens or updates one pull request from `automation/release`. It changes only the digests in `compose.prod.yaml`, and its text names the services that change.
4. Review it and merge it. doco-cd picks it up at its next poll and starts migrate, auth, backend and frontend in that order. The AI service starts on its own and blocks nothing. A service that keeps its digest keeps running.

Changes to docs or to this directory build no images. The bot rewrites its branch on every release, so do not commit to it.

## What CI does not repeat

**Tests of the backend** run on four machines. `test-parts.sh` gives each about the same amount of work, and CI fails unless the four together hold every test class exactly once. A new class needs no entry anywhere. If one part takes much longer than the others, save the logs of the four `backend` jobs and refresh the times: `bash .github/scripts/test-parts.sh times <log>... > .github/scripts/test-times.txt`.

**Tests that passed in the pull request** do not run again on `main` if the files are exactly the same, that is, if `main` did not move between the last run and the merge. The run of the pull request leaves an artifact named after its tree. The job `changes` on `main` looks for it, and says in a notice which run it trusts or why it tests again. Only a run of this workflow that passed in this repository counts, never one from a fork. If GitHub does not answer, every test runs. The scans, the check of this directory and the images are never skipped.

**Images** whose directory is the same as in the last commit of `main` with an image keep that image. It only gets the new tag, so the digest and the label `org.opencontainers.image.revision` stay as they are. The summary of the run says `built` or `not changed` for each. Two things follow:

- A newer base image reaches a service only with the next change in its directory.
- To build one again without a change of code, change a comment in its `Dockerfile`.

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

`bandup-ai` runs the real providers. Browsers reach one route of it, the WebSocket `/ws/speaking`. Everything else is for containers on the shared network, and `/internal/*` needs `AI_SERVICE_KEY` in both directions.

**Before its first start on a new server,** create its role and schema once as the database administrator, see [the role of the AI service](#the-role-of-the-ai-service).

**Keys it needs for speech.** It does not start without them, and `check.sh` says which are missing.

1. In AWS, make an IAM user without console access, with one inline policy that allows only `transcribe:TranscribeAudio` on `*`. Its access key is `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`. The region stands in `compose.prod.yaml`.
2. In Azure, make a second Speech resource of tier S0 with a budget alert of 10 USD. It is `AZURE_SPEECH_KEY_S0` and `AZURE_SPEECH_REGION_S0`. `AZURE_SPEECH_KEY` stays the free one: the ledger counts what it does as free.
3. Try both services that hear clips with `ai-service/tests/live_transcribers.py`.

**The voice of better speaking answers** is Stephen. `SPEAKING_READ_ALOUD: "false"` on `bandup-backend` turns it off, and everything else of the speaking result works without it. To set it up:

1. Add `polly:SynthesizeSpeech` on `*` to the inline policy of the IAM user above.
2. Listen to the voices: `ai-service/tests/live_polly.py` writes one sample for each. All eight cost about 0.04 USD.
3. In `compose.prod.yaml`, give `bandup-ai` `AWS_POLLY_REGION` and `AWS_POLLY_VOICE`, such as `ap-south-1` and `Joanna`. `/privacy` says Mumbai, so change that text before you use another region.
4. Set `SPEAKING_READ_ALOUD` of `bandup-backend` to `"true"`.

Amazon Polly costs 16 USD per million characters, about 0.04 USD for a long answer of three minutes. Each answer is read once, when somebody first wants to hear it. Another voice only counts for answers that nobody has heard yet.

**Switch it off.** Set `scale: 0` on `bandup-ai`. Hiding it behind a Compose profile leaves the container running.

**After a release with an AI migration,** read the log of `bandup-ai-migrate`. A failure there stops nothing, on purpose.

**Learners use it** through `AI_SERVICE_URL` and `AI_SERVICE_KEY` of `bandup-backend`. The two turn on everything at once: grading, feedback on ideas, shadowing, sentence practice, transcript drafts and the speaking room. Merging a change to them takes effect in about a minute, so before turning it on:

1. The AI text on `/privacy` is live.
2. Add up the length of the published recordings. Each one is prepared once on Amazon Transcribe, for about 0.42 USD per hour of sound. It takes nothing from the hours of Azure Speech that learners use.
3. The feedback on ideas was measured with the real model. It was on 25 December 2026: five of five answers were usable, in 4 to 10 seconds and for about 0.006 USD each. Run `ai-service/tests/live_ideas.py` again after a change of its prompt or model.

Groq hears a clip when Amazon Transcribe fails. Check that Zero Data Retention is on in the Groq console, under Data Controls. `/privacy` names both.

**Turn it off for learners.** Remove `AI_SERVICE_URL` from `bandup-backend`. The site keeps working: grading and the scoring of spoken sentences disappear, and the ideas page says that there is no feedback now.

## Switches, monitoring and alerts

The first release with them needs two schemas. **Before you merge its release pull request,** create them as the database administrator, or the new backend does not start:

```sql
CREATE SCHEMA control AUTHORIZATION bandup_app;
REVOKE ALL ON SCHEMA control FROM public;
CREATE SCHEMA monitor AUTHORIZATION bandup_app;
REVOKE ALL ON SCHEMA monitor FROM public;
```

If you were too late, run them and start the backend again. Nothing is lost.

`bandup-auth` now needs `BACKEND_URL`, and `AI_MONTHLY_ALERT_USD` and `AI_ALERT_WEBHOOK_URL` moved from `bandup-ai` to `bandup-backend`. `compose.prod.yaml` has both changes and must go live together with the new images. The budget in the environment is only the first one: after that `/admin/features` decides.

**Administrators only manage.** From this release an account with ADMIN opens `/admin` and has no learner pages. Its old results stay in the database. Use a second account to learn.

**Watch the backend from outside.** It sends every alert itself, so it cannot tell you that it is down. Let a free uptime service call `https://<site>/api/v1/sign-up` every few minutes and expect 200.

**Read the logs in Dozzle.** Search for the `req` code of an error on `/admin/system` to see the same call in every service.

## Tom

Talking with Tom has its own module and schema. **Before you merge the release pull request that brings it,** create the schema as the database administrator, or the new backend does not start:

```sql
CREATE SCHEMA town AUTHORIZATION bandup_app;
REVOKE ALL ON SCHEMA town FROM public;
```

If you were too late, run them and start the backend again. Nothing is lost.

The switch `TOM` on `/admin/features` is off after the release. Before you turn it on:

1. The new text on `/privacy` is live. Learners speak to Amazon Transcribe and, when that fails, to Groq.
2. Zero Data Retention is on in the Groq console, under Data Controls.
3. Run `ai-service/tests/live_tom.py` with the real keys. It says how fast and how well Tom answers. The goal is half of the lines under 4 seconds.

`TOM_DAY_USD` on the same page is the most he may cost per day, 1 USD at first.

## Packages from scripts

Scripts send content to `/api/v1/intake` with a token, and AIs connect to `/api/v1/mcp` with the same token. The first release with it needs two steps on the server.

**Before you merge its release pull request,** create the schema as the database administrator. The role of the app may not create one, so without it the migration stops with `permission denied` and the new backend does not start:

```sql
CREATE SCHEMA intake AUTHORIZATION bandup_app;
REVOKE ALL ON SCHEMA intake FROM public;
```

If you were too late, run them and start the backend again. Nothing is lost.

**Let large packages through nginx.** A bulk token may send 10 MB in one request, so give `location /api/v1/intake/` and `location = /api/v1/mcp` a `client_max_body_size 11m;` and leave the rest of the site as it is. Below that nginx answers 413 before BandUp sees the package. Cloudflare allows 100 MB.

**After the release, try the address for AIs once.** Besides the body size above, `/api/v1/mcp` needs nothing new in nginx: every call is one short POST with a JSON answer. Cloudflare may still challenge a client that is not a browser. `curl -i -X POST https://<site>/api/v1/mcp` must answer 401 with JSON from BandUp. If it shows a Cloudflare page instead, let that path skip bot checks.

**Decks that are shared already stay shared.** The migration keeps a copy of each one as it is on that day, as if a reviewer had approved it. From then on every change needs a review, also yours. Look at the library once after the release.

Solving packages again with AI needs no new setting. It stops at 1 USD a day, inside the 2 USD for imports and generated tests: `bandup.content.ai-budget` in `application.yml`.

## Speaking room

It goes live for every account with the release that contains it: there is no switch of its own. These steps are done once by the owner. None of them is needed for the rest of the site.

| Step | Until it is done |
|---|---|
| 1. Route `/ws/speaking` in the proxy | The room says that it cannot connect, and no use is taken |
| 2. Share an examiner | Learners talk with Bu, the mascot, instead of a face |
| 3. The role of the AI service | It can still read the tables of the whole site |
| 4. The avatar service | Nobody can create an examiner. Steps 2 and 4 belong together |

**1. Proxy.** In the server block of the site in `core_nginx`, before the general `location /`:

```nginx
location = /ws/speaking {
    proxy_pass http://bandup-ai:8000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    # The browser sends a ping every 20 seconds.
    proxy_read_timeout 90s;
    proxy_send_timeout 90s;
}
```

`bandup-ai` starts after nginx on a fresh server, so use the resolver that the other BandUp routes use. Keep `/internal/` answering 404. Cloudflare Tunnel passes WebSockets without a setting.

Check it: this must answer 403, because it comes from another origin.

```sh
curl -s -o /dev/null -w '%{http_code}\n' -H 'Connection: Upgrade' -H 'Upgrade: websocket' \
  -H 'Sec-WebSocket-Version: 13' -H 'Sec-WebSocket-Key: AAAAAAAAAAAAAAAAAAAAAA==' \
  -H 'Origin: https://example.org' https://<the site>/ws/speaking
```

**2. Examiners.** Sign in with an account that has `content:publish`, open `/speaking/examiners`, upload a GLB export of Avaturn (type T2) or a VRM file of RoleCue, and choose "Share with everybody" in its menu. Share only a face whose owner agreed.

<a id="the-role-of-the-ai-service"></a>**3. The role of the AI service.** As the database administrator, in the database `bandup`:

```sql
CREATE ROLE bandup_ai LOGIN;
\password bandup_ai
-- This database lets nobody connect by default.
GRANT CONNECT ON DATABASE bandup TO bandup_ai;
-- Only until the new address is live: the service still signs in as bandup_app.
GRANT bandup_ai TO bandup_app;
CREATE SCHEMA IF NOT EXISTS ai_cost;
ALTER SCHEMA ai_cost OWNER TO bandup_ai;
SELECT format('ALTER TABLE ai_cost.%I OWNER TO bandup_ai', tablename) FROM pg_tables WHERE schemaname = 'ai_cost' \gexec
REVOKE ALL ON SCHEMA ai_cost FROM public;
```

Then put the new role and password into `AI_DATABASE_URL` with `sops edit` and merge that change. Once `bandup-ai` runs with it, take the temporary grant back: `REVOKE bandup_ai FROM bandup_app;`.

**4. The avatar service.** Its first image exists after the first release of this code. Copy the digest from the summary of that CI run, add the service below to `compose.prod.yaml`, and add `AVATAR_SERVICE_URL: http://bandup-avatar:8000` to `bandup-backend`. From then on the release bot keeps the digest up to date.

```yaml
  # Blender, for learners who create an examiner. Internal only.
  bandup-avatar:
    image: ghcr.io/namdang-fdp/bandup-avatar@sha256:<digest>
    environment:
      AI_SERVICE_KEY: "${AI_SERVICE_KEY:?Required}"
      AI_MEDIA_ORIGIN: http://minio:9000
    networks: [infrastructure]
    external_links: ["core_minio:minio"]
    read_only: true
    tmpfs: ["/tmp:size=256m"]
    cap_drop: [ALL]
    security_opt: ["no-new-privileges:true"]
    mem_limit: 1g
    cpus: 1
    restart: unless-stopped
```

It needs 2.2 GB of disk. It uses 40 MB while it waits, 510 MB for about six seconds to convert a face and 725 MB for about 15 seconds to take its picture, one at a time. Avaturn's terms for a paid service are not confirmed yet: ask them before you advertise this feature.

**What it costs.** Five rooms can be open at once. The sixth learner waits in a queue and is called when a room is free. When only the free key is left, there is one room. The first uses the free key of Azure Speech (F0), the others the paid one (S0). The admin pages hold the limits: `SPEECH_HOURS` for the free key, `SPEECH_PAID_USD` for the paid one, and `SPEECH_PAID_SHADOWING_USD`, where shadowing stops so that the rooms can go on. `SPEECH_PAID_FREE_USD` stops new sessions of the free plan and leaves the rest to those who pay. Limits that are already in the database stay as they are: a changed default only reaches new machines. To open more rooms, raise `SPEAKING_ROOMS` on **both** `bandup-backend` and `bandup-ai` in `compose.prod.yaml`, and `mem_limit` of `bandup-ai` by about 15 MB for each (measured: 114 MB at rest, 131 with one room, 179 with six). Every session is in the ledger like all other AI calls.

**Recordings**, also those of questions that were said again, are deleted after 30 days by a job of the backend. They are not in any backup.

## Study rooms

Two switches on `bandup-backend`, both `"true"` since 26 December 2026: `ROOM_ENABLED` for the rooms and `ROOM_VIDEO_ENABLED` for calls inside them. While rooms are off, the menu entry is gone and the API refuses. The socket stays open to anybody who is signed in, because other features use it, but it tells nothing about rooms. Merging a change to a switch takes effect in about a minute.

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
2. Keep `JAVA_TOOL_OPTIONS: -XX:MaxRAMPercentage=45` and `MALLOC_ARENA_MAX: "2"` on the backend. Under the old limit of 768 MB, 200 people in rooms took it to 746 MB without them and to 631 MB with them. The limit is 1.5 GB since 29 December 2026, because normal use had filled 768 MB after six days. 45% of that is a heap of 691 MB, and Java has used up to about 350 MB outside the heap. The test with 200 people was not repeated with the new limit.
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

The scripts that only CI uses are in `../.github/scripts/`.

Run the script tests with `for t in deploy/test/*.test.sh .github/scripts/test/*.test.sh; do bash "$t"; done`.
