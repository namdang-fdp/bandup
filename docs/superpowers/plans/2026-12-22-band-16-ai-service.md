# BAND-16 AI Service, Provider Layer and Cost Ledger Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Gate:** pending owner approval of Q1–Q9 in the spec. This plan assumes every proposed answer. Other answers change: Q2 → Task 3; Q3 → drop Task 5; Q4 → Task 3 Step 5; Q5 → Task 4 Step 5; Q6 → Task 2; Q7 → drop Task 7 Step 3; Q9 → Task 2 Step 7, the Compose URL in Task 6 and the ADR-010 edit in Task 7.

**Goal:** One Python service runs every AI call once per request ID, records what each call cost, and falls back between providers, proven with a fake provider.

**Architecture:** FastAPI routes validate and authenticate, then hand typed use cases to `OperationRunner`. The runner claims an operation in PostgreSQL, records each attempt with a worst-case cost before calling a provider, and stores the result for replay. The WebSocket shell only authenticates.

**Tech Stack:** Python 3.14, uv 0.14.0, FastAPI 0.168.4, uvicorn 0.58.0, SQLAlchemy 2.1.10 (async, psycopg 3.3.10), PostgreSQL 18, pytest, Testcontainers.

**Spec:** `docs/superpowers/specs/2026-12-22-band-16-ai-service-design.md`

## Global Constraints

- Branch `feature/band-16-ai-service`, one PR, atomic English commits ending with the Co-Authored-By line. Push only to `origin` when the owner asks. Never merge.
- Runtime dependencies only: `fastapi`, `uvicorn`, `websockets`, `sqlalchemy[asyncio]`, `psycopg[binary]`. Dev only: `pytest`, `pytest-asyncio`, `testcontainers`, `httpx2`, `ruff`, `mypy`.
- JSON is camelCase in the envelope `{success:true,data}` or `{success:false,error:{code,message,details?}}`.
- Never log or return input text, results, tickets, keys or provider error bodies. Log request ID, step, attempt, model, status and duration.
- `.sql` files are multi-line with uppercase keywords, one column per line, like `backend/src/main/resources/db/migration/billing/V1__baseline.sql`.
- `AI_PROVIDER` has no default; `fake` is the only accepted value in this task.
- `proxy` and `backend` never depend on `ai-service`; no compose variable uses `:?`.
- Commands run from `ai-service/` unless stated otherwise. Before each commit: `uv run ruff check . && uv run ruff format --check . && uv run mypy && uv run pytest`.

## Review Focus

1. The caller disconnects mid-call: the operation still finishes, and the retry gets the stored result without a second provider call (Task 4).
2. Vietnamese text: the worst-case cost counts UTF-8 bytes, not characters (Task 3).
3. The same input with JSON keys in another order, or an uppercase UUID, is the same request, not `REQUEST_ID_REUSED` (Task 4).
4. A run that lost its lease finishes late: it must not overwrite the newer run (Task 2).
5. A binary or non-JSON first WebSocket frame closes with 4000, not a server error (Task 5).

---

### Task 1: Service skeleton, configuration and health

**Files:**
- Create: `ai-service/pyproject.toml`, `uv.lock`, `src/bandup_ai/__init__.py`, `config.py`, `api.py`, `main.py`
- Test: `ai-service/tests/test_config.py`, `tests/test_api.py`

**Interfaces:**
- Produces:
  - `config.Settings`: frozen Pydantic model with `service_key: SecretStr`, `database_url: SecretStr`, `provider: Literal["fake"]`, `app_url: str`; `Settings.from_env(env: Mapping[str, str]) -> Settings` reads `AI_SERVICE_KEY`, `AI_DATABASE_URL`, `AI_PROVIDER`, `APP_URL`.
  - `api.ApiError(status: int, code: str, message: str, details: dict | None = None, retry_after: int | None = None)`, an exception rendered as the error envelope.
  - `api.internal_router: APIRouter`, prefix `/internal/v1`, whose dependency checks the bearer key.
  - `main.create_app(settings: Settings) -> FastAPI`, and `main.app() -> FastAPI` as the uvicorn factory.

- [ ] **Step 1: Create the package.** `requires-python = ">=3.14"`, `uv_build` backend, mypy `strict = true` over `src` and `tests`, ruff rules `E,F,I,B,UP,S` (ignore `S101` in tests), pytest `asyncio_mode = "auto"`. Run `uv sync`. Expected: success and a `uv.lock`.
- [ ] **Step 2: Write failing tests.**
  - `test_config.py`: `from_env` raises when any variable is missing, when the key has 31 characters, and when `AI_PROVIDER` is `foundry`; `repr(settings)` contains neither the key nor the database URL.
  - `test_api.py`, with a throwaway `POST /internal/v1/probe` taking `{text: str, n: int}`: no header, `Bearer wrong` and `Basic x` each return 401 with `error.code == "UNAUTHENTICATED"`; the right key returns 200; body `{"text": ["SECRET ESSAY"], "n": 1}` returns 400 `INVALID_REQUEST` and `"SECRET ESSAY"` is in neither the response nor `caplog.text`; an unhandled `RuntimeError("SECRET ESSAY")` returns 500 `INTERNAL_ERROR` without it in either; `GET /healthz` returns 200 with no key.
- [ ] **Step 3: Run `uv run pytest`.** Expected: FAIL, modules missing.
- [ ] **Step 4: Implement.** Compare keys as bytes with `hmac.compare_digest`. Override FastAPI's `RequestValidationError` handler and return only `[{"field": "<dotted loc>", "type": "<error type>"}]` in `details`. Catch unhandled exceptions in a middleware that logs the exception type and stack locations without the message; Starlette's own 500 handler re-raises and uvicorn would log the text.
- [ ] **Step 5: Run `uv run pytest`.** Expected: PASS.
- [ ] **Step 6: Commit** `feat(ai): add the FastAPI service skeleton with service authentication (BAND-16)`.

### Task 2: Ledger schema, migration and queries

**Files:**
- Create: `ai-service/migrations/001_ledger.sql`, `src/bandup_ai/migrate.py`, `src/bandup_ai/ledger.py`
- Modify: `auth/provision.sql` (add `'ai_cost'` to the schema array and to the comment above it)
- Test: `ai-service/tests/conftest.py`, `tests/test_migrate.py`, `tests/test_ledger.py`

**Interfaces:**
- Consumes: `Settings`.
- Produces:
  - `migrate.migrate(url: str, directory: Path) -> list[str]`: names applied now; `python -m bandup_ai.migrate` runs it from `AI_DATABASE_URL`.
  - Entities `Price`, `Operation`, `Attempt`.
  - `@dataclass Claim(request_id: UUID, lease_until: datetime)`, `@dataclass Replay(status: str, failure_reason: str | None, result: dict | None)`.
  - `Ledger(engine: AsyncEngine)` with async methods:
    - `prices(targets: Iterable[str]) -> dict[str, Price]`: newest `effective_from <= now()` per `"provider:model"`; raises `LookupError` naming a missing target.
    - `claim(request_id: UUID, user_id: UUID, feature: str, fingerprint: str, lease: timedelta) -> Claim | Replay`: raises `FingerprintMismatch` or `InProgress(retry_after: int)`.
    - `start_attempt(claim: Claim, step: str, price: Price, max_cost: Decimal) -> int`: raises `AttemptsExhausted` at 6 non-`FAILED` attempts and `LeaseLost` when the lease changed.
    - `finish_attempt(claim, step: str, attempt: int, status: str, *, cost: Decimal | None, input_quantity: int | None = None, output_quantity: int | None = None, error_code: str | None = None) -> None`
    - `finish(claim, status: str, *, result: dict | None = None, failure_reason: str | None = None) -> None`: raises `LeaseLost`.
    - `totals(start: datetime, end: datetime) -> list[CostRow]`, `CostRow(feature, provider, model, currency, calls, cost, unconfirmed_cost)`.
    - `purge_results(before: datetime) -> int`, `ping() -> None`.
  - `conftest.py` fixtures: `engine` (Postgres 18, role and schemas from the real `auth/provision.sql`, migrated as `bandup_app`; tables truncated except `price` between tests) and `ledger`. `provision.sql` uses `\getenv` and `\gexec`, so run it with `psql` inside the container with `APP_DB_PASSWORD` in its environment.

- [ ] **Step 1: Write `001_ledger.sql`.** Constraint names follow the backend baselines (`pk_`, `fk_`, `uq_`, `ck_`, `ix_`).
  - `ai_cost.price`: `id uuid`, `provider text`, `model text`, `unit text` in `TOKEN|SECOND|CHARACTER`, `input_per_million numeric(14,6)`, `output_per_million numeric(14,6)`, `currency text` = `USD`, `effective_from timestamptz`; unique `(provider, model, effective_from)`; prices `>= 0`.
  - `ai_cost.operation`: `request_id uuid` PK, `user_id uuid`, `feature text`, `fingerprint text`, `status text` in `RUNNING|RETRYABLE|SUCCEEDED|FAILED`, `failure_reason text` in `REJECTED|ATTEMPTS_EXHAUSTED`, `result jsonb`, `lease_until timestamptz`, `created_at`, `finished_at timestamptz`. Checks: `lease_until` is set exactly when `RUNNING`; `failure_reason` is set exactly when `FAILED`; `result` only when `SUCCEEDED`. Partial index on `finished_at WHERE result IS NOT NULL`.
  - `ai_cost.attempt`: PK `(request_id, step, attempt)`, FK to both tables, `status text` in `STARTED|SUCCEEDED|INVALID_OUTPUT|FAILED|UNKNOWN`, `max_cost numeric(14,8)` not null, `cost numeric(14,8)`, `input_quantity bigint`, `output_quantity bigint`, `error_code text`, `started_at`, `finished_at timestamptz`. Checks: non-negative numbers; `cost = 0` when `FAILED`; `cost IS NULL` when `STARTED` or `UNKNOWN`. Indexes on `price_id` and `started_at`.
  - Seed two `TOKEN` prices: `fake:primary` at 1.000000 in / 2.000000 out, `fake:fallback` at 3.000000 / 4.000000, effective `2026-01-01T00:00:00Z`.
- [ ] **Step 2: Write failing `test_migrate.py`.** First run returns `["001_ledger.sql"]`, second returns `[]`; two concurrent runs both succeed and history has one row; a changed byte in an applied file raises an error naming the file; an applied name missing from the directory raises.
- [ ] **Step 3: Write failing `test_ledger.py`.**
  - `test_two_claims_race`: `asyncio.gather` of two identical claims gives one `Claim` and one `InProgress`.
  - `test_changed_fingerprint_is_refused`, for a running and a finished operation.
  - `test_expired_lease_is_taken_over`: claim with a lease of −1 second, start one attempt, claim again: the attempt is `UNKNOWN` with `cost IS NULL`.
  - `test_resume_closes_stuck_attempts`: start an attempt, `finish(claim, "RETRYABLE")` without finishing it, claim again: the attempt is `UNKNOWN`.
  - `test_late_run_cannot_overwrite`: after that takeover, `start_attempt` and `finish` with the first claim raise `LeaseLost`, and `finish_attempt` leaves the `UNKNOWN` row unchanged.
  - `test_free_failures_do_not_use_up_attempts`: ten `FAILED` attempts, then six `UNKNOWN`; the next `start_attempt` raises `AttemptsExhausted`.
  - `test_totals_count_unknown_cost_at_the_maximum`: costs 0.5 confirmed, `UNKNOWN` with max 2, `FAILED` 0 give `calls=3`, `cost=Decimal("2.5")`, `unconfirmed_cost=2`; an attempt exactly at `end` is excluded.
  - `test_purge_keeps_costs`: an 8-day-old result becomes null, a 6-day-old stays, totals do not change.
  - `test_missing_price`: `prices(["fake:none"])` raises `LookupError` naming it.
- [ ] **Step 4: Run them.** Expected: FAIL, modules missing.
- [ ] **Step 5: Implement `migrate.py`** with psycopg in one transaction: `pg_advisory_xact_lock(160016)`, table `ai_cost.migration_history(name, checksum, applied_at)`, SHA-256 checksums, files in name order. It mirrors `auth/src/db.ts`. On failure the command prints one line without the URL and exits 1.
- [ ] **Step 6: Implement `ledger.py`.** `claim`: insert with `ON CONFLICT DO NOTHING`, then `SELECT ... FOR UPDATE` and apply the spec's request ID table, using the database clock; every resumed claim turns leftover `STARTED` attempts into `UNKNOWN`. `start_attempt` locks the operation row, checks the lease, then numbers the attempt per step. `finish_attempt` updates only rows still `STARTED`. Use an engine with `pool_pre_ping=True` and a 5-second connect timeout.
- [ ] **Step 7: Add `ai_cost` to `auth/provision.sql`** and run `uv run pytest`. Expected: PASS. Then from `backend/` run `sh mvnw test -Dtest=BaselineSchemaTest`. Expected: PASS (it asserts Flyway creates no `ai_cost` table).
- [ ] **Step 8: Commit** as `feat(ai): add the ai_cost schema and its migration command (BAND-16)` and `feat(ai): record operations, attempts and costs in the ledger (BAND-16)`.

### Task 3: Providers and the operation runner

**Files:**
- Create: `ai-service/src/bandup_ai/providers.py`, `src/bandup_ai/operations.py`
- Test: `ai-service/tests/test_operations.py`

**Interfaces:**
- Consumes: `Ledger` and its exceptions from Task 2, `ApiError` from Task 1.
- Produces:
  - `providers.LlmRequest(system: str, user: str, max_output_tokens: int)`, `LlmReply(text: str, input_tokens: int | None, output_tokens: int | None)`, `class LlmProvider(Protocol)`: `async def complete(self, model: str, request: LlmRequest) -> LlmReply`.
  - Errors, each with a short `code: str` and no provider body: `ProviderUnavailable` (no charge, try the next model), `ProviderUnclear` (charge unknown, try the next model), `ProviderRejected` (no charge, stop). Any other exception from a provider counts as `ProviderUnclear`.
  - `providers.FakeLlm(script: dict[str, list[LlmReply | Exception | float]] | None = None)`: each call pops the model's next item; a float sleeps that many seconds first; without a script it echoes `user` with token counts equal to word counts. `calls: list[str]` records models.
  - `operations.Route(targets: tuple[str, ...], attempt_timeout: float, max_output_tokens: int)`.
  - `operations.UseCase(feature: str, deadline: float, routes: dict[str, Route], run: Callable[[Steps, I], Awaitable[O]])`.
  - `Steps.llm(step: str, system: str, user: str, parse: Callable[[str], T]) -> T`; `parse` raises `ValueError` for unusable output. `Steps.last_target: str` is the model that answered.
  - `OperationRunner(ledger, providers: dict[str, LlmProvider], prices: dict[str, Price])` with `async run(use_case, request_id: UUID, user_id: UUID, payload: BaseModel) -> dict`, returning `{"provider", "model", "result"}` in camelCase, the exact value stored in `operation.result`.
  - `operations.worst_case(price: Price, request: LlmRequest) -> Decimal`, `actual(price, reply) -> Decimal | None`.

- [ ] **Step 1: Write failing tests** against real Postgres and `FakeLlm`, with a two-target use case (`fake:primary`, `fake:fallback`).
  - `test_worst_case_counts_bytes`: system `""`, user `"tiếng Việt"` (14 UTF-8 bytes), 10 output tokens, primary price: `Decimal("0.000034")`.
  - `test_fallback_records_both_calls`: `ProviderUnavailable`, then a reply: result comes from `fallback`; rows are `FAILED` cost 0 and `SUCCEEDED` with its real cost.
  - `test_timeout_is_charged_at_the_maximum`: primary sleeps past a 0.05 s timeout; its row is `UNKNOWN`, `cost` null; fallback answers.
  - `test_replay_does_not_call_again`: two runs, `calls == ["primary"]`, equal results.
  - `test_missing_usage_keeps_cost_open`: a reply without token counts is `SUCCEEDED` with `cost` null.
  - `test_invalid_output_is_never_a_result`: `parse` always fails: runs 1 and 2 raise 503 `AI_UNAVAILABLE`, run 3 makes calls 5 and 6 and raises 422 `AI_FAILED` with reason `ATTEMPTS_EXHAUSTED`; run 4 raises the same with no new call.
  - `test_rejection_stops`: `ProviderRejected` raises 422 reason `REJECTED`; fallback is not called; a second run makes no call.
  - `test_deadline_ends_the_run`: the deadline passes during the first call: 503, operation `RETRYABLE`, attempt `UNKNOWN`.
  - `test_ledger_down_before_the_call`: `start_attempt` raises SQLAlchemy `OperationalError`: 503 `LEDGER_UNAVAILABLE`, `calls == []`.
  - `test_ledger_down_after_the_call`: `finish_attempt` always raises it: 503 after 3 tries, the row is still `STARTED`, and `totals` counts its maximum.
  - `test_expired_result`: result purged: 410 `RESULT_EXPIRED`, no call.
  - `test_logs_hold_no_content`: with input and provider error text `SECRET ESSAY`, `caplog.text` does not contain it.
- [ ] **Step 2: Run them.** Expected: FAIL, modules missing.
- [ ] **Step 3: Implement `providers.py`.**
- [ ] **Step 4: Implement `operations.py`.** Lease = deadline + 30 seconds. Fingerprint = SHA-256 of `json.dumps(..., sort_keys=True, ensure_ascii=False, separators=(",", ":"))` over feature, user ID and `payload.model_dump(mode="json")`. Use `asyncio.timeout` for the attempt and the whole run; on the outer deadline, mark the open attempt `UNKNOWN` and the operation `RETRYABLE` before raising. When the last allowed paid attempt fails, finish as `ATTEMPTS_EXHAUSTED` in the same run.
- [ ] **Step 5: Map ledger failures.** Retry `finish_attempt` and `finish` 3 times with 0.2 s and 0.6 s pauses on `OperationalError` or `InterfaceError`; every ledger failure becomes 503 `LEDGER_UNAVAILABLE`. `InProgress` becomes 503 `OPERATION_IN_PROGRESS` with `Retry-After`; `LeaseLost` too, with 5 seconds; `FingerprintMismatch` becomes 409 `REQUEST_ID_REUSED`.
- [ ] **Step 6: Run `uv run pytest`.** Expected: PASS.
- [ ] **Step 7: Commit** as `feat(ai): add the LLM provider interface and a scripted fake (BAND-16)` and `feat(ai): run operations once with fallback and bounded cost (BAND-16)`.

### Task 4: Internal REST endpoints

**Files:**
- Modify: `ai-service/src/bandup_ai/api.py`, `main.py`
- Test: `ai-service/tests/test_endpoints.py`

**Interfaces:**
- Consumes: `OperationRunner`, `Ledger`, `Settings`.
- Produces: the four HTTP endpoints of the spec's contract table. `create_app(settings, providers: dict[str, LlmProvider] | None = None)` lets tests pass a scripted fake.

- [ ] **Step 1: Write failing tests** through HTTP with a real database.
  - `test_smoke_round_trip`: `{"requestId", "userId", "input": {"text": "hello world"}}` returns 200 with `data == {"requestId", "provider": "fake", "model": "primary", "result": {"text": "hello world"}}`.
  - `test_same_request_in_another_form`: the same body with reordered keys and uppercase UUIDs replays; one provider call.
  - `test_changed_input_is_refused`: 409 `REQUEST_ID_REUSED`.
  - `test_concurrent_duplicate`: two simultaneous posts against a slow fake give one 200 and one 503 `OPERATION_IN_PROGRESS` with a `Retry-After` header; one provider call.
  - `test_disconnect_still_finishes`: cancel the client call after the provider started; poll until the operation is `SUCCEEDED`; the retry returns 200 and `calls` has one entry. Run this one against uvicorn on a free port.
  - `test_every_internal_route_needs_the_key`: iterate `app.routes` under `/internal/`, assert 401 for each without a key.
  - `test_costs`: after one smoke call, the month's totals list `smoke`, `fake`, `primary`, `calls` 1; decimals are JSON strings; `from >= to` and dates without a time zone return 400.
  - `test_readiness`: `/readyz` is 200, and 503 with a database URL pointing at a closed port, while `/healthz` stays 200.
- [ ] **Step 2: Run them.** Expected: FAIL with 404s.
- [ ] **Step 3: Implement the endpoints.** Smoke input: `text` of 1 to 1000 characters; route `("fake:primary", "fake:fallback")`, 10 s per attempt, 30 s deadline, 256 output tokens; register it only when `provider == "fake"`. Run the operation in its own `asyncio.Task` behind `asyncio.shield`, held in a set until done.
- [ ] **Step 4: Check prices at startup.** The lifespan calls `ledger.prices` for all routed targets; a missing price stops startup.
- [ ] **Step 5: Add the purge loop** in the lifespan: hourly, first run at startup, `purge_results(now - 7 days)`; a database error is logged by type and the loop continues. Test by calling the loop body once with an 8-day-old row. On shutdown, wait up to 20 seconds for running operations.
- [ ] **Step 6: Run `uv run pytest`.** Expected: PASS.
- [ ] **Step 7: Commit** `feat(ai): expose the smoke operation and cost totals over internal REST (BAND-16)`.

### Task 5: WebSocket shell

**Files:**
- Create: `ai-service/src/bandup_ai/live.py`
- Modify: `ai-service/src/bandup_ai/main.py`
- Test: `ai-service/tests/test_live.py`

**Interfaces:**
- Produces: `LiveSession(session_id: UUID, user_id: UUID)`; `TicketVerifier = Callable[[str], Awaitable[LiveSession | None]]`; `async deny_all(ticket: str) -> None`; `live_router(app_url: str, verify: TicketVerifier, first_frame_timeout: float = 5) -> APIRouter`. `create_app` takes `verify_ticket: TicketVerifier = deny_all`.

- [ ] **Step 1: Write failing tests**, with a verifier that accepts only `"good"`.
  - Missing or foreign `Origin`: rejected before accept, verifier not called.
  - Missing subprotocol `bandup.speaking.v1`: rejected before accept.
  - `{"type":"session.start","ticket":"good"}`: receives `{"type":"session.ready"}` and the agreed subprotocol.
  - Ticket `"bad"`, and any ticket with the default verifier: close 4002.
  - Binary frame, invalid JSON, a JSON array, another `type`, a missing ticket and a 5 KiB frame: close 4000 each.
  - No frame within a 0.05 s timeout: close 4000.
  - Verifier raises: close 1011, and the ticket is not in `caplog.text`.
  - Any frame after `session.ready`: close 4000.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** Compare `Origin` exactly with `app_url`. Validate the frame with a strict Pydantic model. A client that leaves early ends the handler quietly.
- [ ] **Step 4: Run `uv run pytest`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(ai): authenticate speaking sockets with a first-frame ticket (BAND-16)`.

### Task 6: Container, Compose, smoke and CI

**Files:**
- Create: `ai-service/Dockerfile`, `.dockerignore`, `tests/smoke.sh`, `README.md`
- Modify: `compose.yml`, `.env.example`, `.github/workflows/ci.yml`

- [ ] **Step 1: Write `tests/smoke.sh`**, modelled on `auth/tests/stack.sh`: random project name, volume and image tag, random secrets, `--env-file /dev/null`, `trap` cleanup, and the same `REGISTRY`, `BACKEND_TAG` and `FRONTEND_TAG` exports. Find free ports with `python3`, since this CI job has no Bun. It runs `docker compose up --build --wait ai-service`, then with `curl` asserts: no key 401; smoke 200; the same request again 200; `/internal/v1/costs` shows `calls` 1. Run it. Expected: FAIL, no such service.
- [ ] **Step 2: Write the `Dockerfile`.** Build and runtime stages both use `python:3.14-slim`, so the venv's interpreter path matches; `COPY --from=ghcr.io/astral-sh/uv:0.14.0 /uv /bin/uv` in the build stage only, then `uv sync --locked --no-dev --no-editable`. Pin both images by digest; copy `.venv` and `migrations/`; numeric non-root user; healthcheck on `/readyz` using Python's `urllib`. Command: `uvicorn bandup_ai.main:app --factory --host 0.0.0.0 --port 8000 --ws-ping-interval 25 --ws-ping-timeout 60 --ws-max-size 65536 --timeout-graceful-shutdown 25`.
- [ ] **Step 3: Extend `compose.yml`.** `ai-migrate` (build `./ai-service`, image `bandup-ai:${AI_IMAGE_TAG:-local}`, runs `python -m bandup_ai.migrate`, healthcheck disabled, after `provision` completes) and `ai-service` (same image, after `ai-migrate`, port `127.0.0.1:${AI_PORT:-8000}:8000`, `stop_grace_period: 30s`). Environment: `AI_DATABASE_URL: postgresql+psycopg://bandup_app:${APP_DB_PASSWORD}@postgres:5432/${PG_DB}`, `AI_SERVICE_KEY: ${AI_SERVICE_KEY:-}`, `AI_PROVIDER: fake`, `APP_URL` as in `auth`. Add `AI_SERVICE_KEY=` to `.env.example` and change "Five" to "Six". `migrate.py` strips the `+psycopg` suffix.
- [ ] **Step 4: Run `sh ai-service/tests/smoke.sh` from the root.** Expected: exit 0 and no container or volume left. Then add a random `AI_SERVICE_KEY`, `AI_PORT=31606` and a worktree image tag to the ignored `.env` without printing them, and run `docker compose up -d --wait ai-service`. Expected: healthy.
- [ ] **Step 5: Add the CI job.** In `changes`: output `ai`, set by `ai-service/*`, and by `auth/provision.sql` and `compose.yml` in addition to `auth`, and by the workflow file. The `case` stops at the first match, so those two paths need their own lines above `auth/*|compose.yml`. Job `ai`: checkout, `astral-sh/setup-uv@36300bab3f61b84e19f32b6bd26b7897f3c7e951 # v10.4.2` with uv 0.14.0 and its cache, `uv sync --locked`, ruff check, ruff format check, mypy, pytest, `smoke.sh`. Add `ai` to `checks.needs` with `AI` and `EXPECTED_AI`, like the other jobs.
- [ ] **Step 6: Verify the shared pieces.** From `backend/`: `sh mvnw -B package -DskipTests`; from `auth/`: `bun run test:cross`. Expected: PASS with no ai-service started. Run Trivy as CI does (`fs --offline-scan --scanners secret,misconfig .`). Expected: 0 findings.
- [ ] **Step 7: Measure memory** with `docker stats --no-stream` after the smoke call and record it in the README and PR; ADR-010 needs it.
- [ ] **Step 8: Write `README.md`** in English: purpose, local run, variables, how to add a use case, how to add a price, error table link, what is fake.
- [ ] **Step 9: Commit** as `build(ai): add the container image and Compose services (BAND-16)` and `ci: test the AI service and run its free smoke test (BAND-16)`.

### Task 7: Decisions, documentation and legacy removal

**Files:**
- Modify: `docs/adr/005-ai.md`, `002-session.md` (D7), `010-vps.md`, `docs/adr/README.md`, `docs/architecture/database.md`, `auth/README.md`, `README.md`, the spec's status line
- Delete: `ai-services/`

- [ ] **Step 1: Update the decisions** with the owner's answers and the approval date. ADR-005 to Accepted: a timed-out call counts at its maximum cost and may be retried up to 6 paid calls; results are kept 7 days; STT and TTS interfaces arrive with BAND-24. D7 to Accepted. ADR-010: one `bandup_app` role, per the 2026-12-22 decision.
- [ ] **Step 2: Update `database.md`**: replace both "not designed" lines with the three `ai_cost` tables and their migration command; the 63-table count is unchanged. Add `ai_cost` where `database.md` and `auth/README.md` describe what `provision.sql` creates. Commit steps 1 and 2 as `docs(ai): accept ADR-005 and describe the cost ledger (BAND-16)`.
- [ ] **Step 3: Delete `ai-services/`** after `smoke.sh` passes, replace its row in the root `README.md` with `ai-service/`, and run `git grep -n 'ai-services'`. Expected: only historical docs under `docs/`. Commit `chore: remove the v1 ai-services prototype (BAND-16)`.
- [ ] **Step 4: Final check.** Merge the latest `origin/main`, resolve `compose.yml`, `ci.yml` and `README.md`, then rerun the Global Constraints checks, `smoke.sh`, `test:cross` and gitleaks on the branch. Check relative links in changed docs.
- [ ] **Step 5: Hand off.** When the owner asks: push, open one English PR with evidence, limits and memory figures, move BAND-16 to In Review and comment. Note for BAND-24: the REST contract, client timeout above the use case deadline, `verify_ticket`, the 60-second recheck and the `/ws/speaking` proxy route.
