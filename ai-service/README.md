# BandUp AI service

Every AI call of BandUp goes through this service. It runs a call once per request ID, falls back to
another model when one fails, and records what each call cost in the `ai_cost` schema.

It runs on free **fake providers** by default, or on **Azure**: GPT-5.4 mini on Microsoft Foundry,
and Azure Speech for transcription with pronunciation scores and for speech. No feature uses Azure
yet: grading and the speaking WebSocket arrive with BAND-24.

Design, in Vietnamese: [service and ledger](../docs/superpowers/specs/2026-12-22-band-16-ai-service-design.md),
[Azure](../docs/superpowers/specs/2026-12-23-band-39-foundry-speech-design.md) with the current error
table, [ADR-005](../docs/adr/005-ai.md).

## Run

From the repository root, with `.env` filled from `.env.example`:

```sh
docker compose up -d --build --wait ai-service
```

It listens on `127.0.0.1:${AI_PORT:-8000}`. API description: `/docs`. Never route `/internal/*` to it
from a public proxy.

| Variable | Meaning |
|---|---|
| `AI_SERVICE_KEY` | Bearer key for `/internal/*`, at least 32 characters, different from `AUTH_SERVICE_KEY` |
| `AI_DATABASE_URL` | `postgresql+psycopg://…`, with the `ai_cost` schema created by `auth/provision.sql` |
| `AI_PROVIDER` | Required: `fake` or `azure`. Compose defaults to `fake` |

With `azure` these are required too, and the service refuses to start without them:

| Variable | Meaning |
|---|---|
| `AZURE_FOUNDRY_ENDPOINT` | `https://<resource>.openai.azure.com`, without a path |
| `AZURE_FOUNDRY_API_KEY`, `AZURE_SPEECH_KEY` | BandUp's own keys, not shared with other projects |
| `AZURE_SPEECH_REGION` | For example `southeastasia` |
| `AI_MONTHLY_ALERT_USD` | Alert when a UTC month's cost reaches this. It never blocks a call |
| `AI_ALERT_WEBHOOK_URL` | Discord webhook that receives the alert, once per month and threshold |

The Foundry deployment must be of type Global Standard and be named exactly `gpt-5.4-mini`.

## Check real Azure

```sh
uv run python tests/live.py
```

With the variables above and a migrated database, it makes one model call, one speech call and two
transcriptions, one of them silent. It compares each ledger row with the usage, and exits 1 on a
difference. It costs up to about 0.05 USD. Azure reports usage only for language models: compare the
printed seconds and characters with the metrics in the Azure portal.

## Develop

```sh
uv sync
uv run ruff check . && uv run ruff format --check . && uv run mypy && uv run pytest
sh tests/smoke.sh   # builds the image and calls it, free of charge
```

Tests start PostgreSQL 18 in Docker.

## Calling it from a job

- Send the same `requestId` on every retry of the same work. Use a new one to run it again on purpose.
- Retry on 401 and 503. Stop on 400, 409, 410 and 422.
- Set the client timeout above the deadline of the use case.
- Results are kept for 7 days, costs forever.

## Add a use case

1. Declare a `UseCase` in `routes.py`: feature name, deadline, and for each step the models to try in
   order, the timeout per call and the output limit.
2. Write its request and result models, and a `parse` function that raises `ValueError` when the
   output is unusable. Never fill in a missing score.
   For speech use `steps.transcribe` (PCM, 16 kHz, 16-bit, mono, at most 10 minutes) and
   `steps.synthesize`. Audio cannot be in a stored result, so keep it elsewhere if a retry needs it.
   The Speech SDK limits how fast it uploads: against a local server, 60 seconds of audio took about 40
   seconds. Set the step's timeout near the length of the audio.
3. Add its endpoint with `internal_router()`, and add it to `use_cases` in `main.py`. The service
   refuses to start if one of its models has no price.

## Add or change a price

Add a migration that inserts a row in `ai_cost.price` with a new `effective_from`. Never edit an
applied migration or an existing price: recorded calls point to the price they used.

- **Azure Speech from F0 to S0:** first add rows for `stt` (277.777778 per million seconds) and
  `tts-neural` (15 per million characters), then change the key. In the other order the ledger shows
  paid calls as free.
- **Another deployment type:** Data Zone costs 20% more than Global Standard in `southeastasia`.

## Resources

Idle after a few calls the container uses about 87 MiB (measured 2026-12-23 with the fake providers).
A transcription that hangs holds one worker thread for 10 seconds after its caller has gone.
