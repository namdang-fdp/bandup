# BandUp AI service

Every AI call of BandUp goes through this service. It runs a call once per request ID, falls back to
another model when one fails, and records what each call cost in the `ai_cost` schema.

Only a **fake provider** exists today: it echoes its input and costs nothing. Microsoft Foundry and
Azure Speech arrive with BAND-39, the speaking WebSocket with BAND-24.

Design: [spec](../docs/superpowers/specs/2026-12-22-band-16-ai-service-design.md) (Vietnamese, with
the full error table), [ADR-005](../docs/adr/005-ai.md).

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
| `AI_PROVIDER` | Required. Only `fake` for now |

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
3. Add its endpoint with `internal_router()`, and add it to `use_cases` in `main.py`. The service
   refuses to start if one of its models has no price.

## Add or change a price

Add a migration that inserts a row in `ai_cost.price` with a new `effective_from`. Never edit an
applied migration or an existing price: recorded calls point to the price they used.

## Resources

Idle after a few calls the container uses about 80 MiB (measured 2026-12-22 with the fake provider).
