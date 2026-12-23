# BAND-39 Foundry and Azure Speech Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.
>
> **Gate:** owner approved the spec as proposed (2026-12-23): speech is built here, Discord webhook, refused requests at the ceiling, Speech tier F0. Inline execution.

**Goal:** ai-service calls GPT-5.4 mini and Azure Speech through the existing ledger, at real prices, and alerts the owner once when a month reaches its threshold.

**Architecture:** One adapter file per vendor service implements a small protocol in `providers.py` and turns vendor failures into the existing `Provider*` errors. `Steps` gains `transcribe` and `synthesize` beside `llm`; all three share one private method that records, calls and prices an attempt. The hourly loop also checks the month's total.

**Tech Stack:** Python 3.14, FastAPI, SQLAlchemy 2.1, PostgreSQL 18, httpx2, azure-cognitiveservices-speech 1.53.2, pytest, Testcontainers.

**Spec:** `docs/superpowers/specs/2026-12-23-band-39-foundry-speech-design.md`

## Global Constraints

- Branch `feature/band-39-foundry-speech`, one PR, atomic English commits. Push only to `origin`, when the owner asks. Never merge.
- New runtime dependencies: `httpx2` (moved from dev) and `azure-cognitiveservices-speech==1.53.2` (exact pin). Dev: `websockets`. Nothing else.
- Never log or return prompts, transcripts, audio, keys, webhook URLs or vendor error text. A `ProviderError` carries a short code only.
- HTTP clients never retry and never follow redirects. CI never calls Azure.
- Never edit `001_ledger.sql`. SQL is multi-line with uppercase keywords.
- `deploy/` stays untouched.
- Run from `ai-service/`. Before each commit: `uv run ruff check . && uv run ruff format --check . && uv run mypy && uv run pytest`.

## Review Focus

1. The learner says nothing: an empty transcript that is still charged, not an error (Task 5).
2. Text for speech contains `&`, `<` or quotes: it is spoken, not parsed as SSML, and is counted as sent (Task 4).
3. The caller's deadline passes while the Speech SDK hangs: the request returns at its deadline, not 10 seconds later (Task 5).
4. The service restarts after an alert: no second alert that month (Task 6).
5. A truncated answer happens to parse: it is still not a result (Task 2).

## File Structure

| File | Responsibility |
|---|---|
| `migrations/002_azure.sql` | cached-token columns, `budget_alert`, prices |
| `src/bandup_ai/providers.py` | protocols, request and reply types, errors, fakes |
| `src/bandup_ai/operations.py` | `Steps`: record, call and price each attempt |
| `src/bandup_ai/foundry.py` | Foundry LLM adapter |
| `src/bandup_ai/azure_speech.py` | speech-to-text (SDK) and text-to-speech (REST) |
| `src/bandup_ai/budget.py` | monthly alert |
| `tests/fake_azure.py` | fake HTTP and WebSocket servers |
| `tests/live.py` | manual check against real Azure |

---

### Task 1: Ledger schema, cached tokens and prices

**Files:**
- Create: `migrations/002_azure.sql`
- Modify: `src/bandup_ai/ledger.py`, `tests/test_migrate.py`, `tests/conftest.py`
- Test: `tests/test_ledger.py`

**Interfaces:**
- Produces: `Price.cached_input_per_million: Decimal | None`; `Attempt.cached_input_quantity: int | None`; entity `BudgetAlert(month: date, threshold: Decimal, sent_at: datetime)`; `Ledger.finish_attempt(..., cached_input_quantity: int | None = None)`; `Ledger.alert_sent(month: date, threshold: Decimal) -> bool`; `Ledger.record_alert(month: date, threshold: Decimal) -> None` (does nothing on conflict).

- [x] **Step 1: Write failing tests.** `test_real_prices`: `ledger.prices([...])` returns for `foundry:gpt-5.4-mini` 0.75 / 0.075 / 4.5 `TOKEN`, for `azure-speech:stt` 0 / None / 0 `SECOND`, for `azure-speech:tts-neural` 0 / None / 0 `CHARACTER`. `test_alert_is_recorded_once`: `alert_sent` is False, two `record_alert` calls succeed, then it is True, and False for another threshold. Update the lists in `test_migrate.py` to `["001_ledger.sql", "002_azure.sql"]` and add `ai_cost.budget_alert` to its `DROP TABLE`; add `ai_cost.budget_alert` to the `TRUNCATE` in `conftest.py`.
- [x] **Step 2: Run** `uv run pytest tests/test_ledger.py tests/test_migrate.py`. Expected: FAIL, no such file, column or table.
- [x] **Step 3: Write `002_azure.sql`.** `price.cached_input_per_million numeric(14, 6)` nullable, `>= 0`; `attempt.cached_input_quantity bigint` nullable, between 0 and `input_quantity`; `budget_alert (month date, threshold numeric(14, 2), sent_at timestamptz)`, all NOT NULL, `pk_budget_alert (month, threshold)`. Insert the three prices above plus `fake:stt` (`SECOND`, 100 / 0) and `fake:tts` (`CHARACTER`, 10 / 0), ids `019b4000-0000-7000-8000-000000000003` to `…007`, effective `2026-12-01T00:00:00Z` for Azure and `2026-01-01T00:00:00Z` for the fakes.
- [x] **Step 4: Implement** the entities and methods. **Run** the same tests. Expected: PASS.
- [x] **Step 5: Commit** `feat(ai): add real prices, cached tokens and alert history to the ledger (BAND-39)`.

### Task 2: Runner changes and the Foundry adapter

**Files:**
- Create: `src/bandup_ai/foundry.py`, `tests/fake_azure.py`, `tests/test_foundry.py`
- Modify: `src/bandup_ai/providers.py`, `src/bandup_ai/operations.py`, `pyproject.toml`, `uv.lock`
- Test: `tests/test_operations.py`

**Interfaces:**
- Consumes: Task 1.
- Produces:
  - `LlmRequest(system: str, user: str, max_output_tokens: int, schema: Mapping[str, Any] | None = None)`
  - `LlmReply(text: str, input_tokens: int | None, output_tokens: int | None, cached_tokens: int = 0, problem: str | None = None)`
  - `Steps.llm(step, system, user, parse, schema: Mapping[str, Any] | None = None)`
  - `foundry.FoundryLlm(endpoint: str, key: str)`, an `LlmProvider` with `async close() -> None`
  - `providers.http_error(status: int) -> ProviderError`, shared with Task 4
  - `fake_azure.http_server(handler) -> AsyncIterator[str]`: async context manager yielding the base URL of a real local uvicorn server

- [x] **Step 1: Write failing runner tests.**
  - `test_rejection_is_charged_at_the_ceiling`: after `ProviderRejected("CONTENT_FILTER")`, `rows(engine) == [("UNKNOWN", None)]` and the operation is `FAILED`.
  - `test_cached_tokens_cost_less`: with cached price 0.075, `actual(price, LlmReply("7", 1000, 100, cached_tokens=800)) == Decimal("0.00066")`; without a cached price, cached tokens cost the input price.
  - `test_a_problem_is_never_a_result`: `LlmReply("7", 100, 20, problem="TRUNCATED")` then `GOOD` gives `model == "fallback"`, first row `INVALID_OUTPUT` with `error_code` `TRUNCATED` and the real cost.
  - `test_worst_case_counts_the_schema`: a schema raises the ceiling by its compact JSON bytes. Every ceiling also includes 500 input tokens, so update the exact amounts in the three existing tests that assert one (`0.000034`, and `0.000032` twice) to `0.000534` and `0.000532`.
- [x] **Step 2: Run** `uv run pytest tests/test_operations.py`. Expected: the new tests FAIL.
- [x] **Step 3: Implement.** `ProviderRejected` closes as `UNKNOWN` and still stops the operation; correct its docstring ("possibly charged"). Move recording, calling and error mapping out of `llm` into one private generic method that takes the ceiling, the call, the billing and the acceptance as callables; Tasks 3 to 5 reuse it. **Run** again. Expected: PASS.
- [x] **Step 4: Write failing `test_foundry.py`** against `http_server`:
  - `test_request_shape`: `POST /openai/v1/chat/completions`, header `api-key`, body `model`, a system and a user message, `max_completion_tokens`, `response_format.json_schema.strict is True` when a schema is given and no `response_format` otherwise; no `temperature`, no `max_tokens`.
  - `test_usage`: `prompt_tokens`, `completion_tokens` and `prompt_tokens_details.cached_tokens` reach the reply; no `usage` gives `None`.
  - `test_errors`, parametrized: 401, 403, 404, 429 → `ProviderUnavailable`; 408, 500, 503, 302, 200 with broken JSON → `ProviderUnclear`; 400 with `error.code == "content_filter"` → `ProviderRejected("CONTENT_FILTER")`; other 400 → `ProviderRejected("HTTP_400")`; closed port → `ProviderUnavailable("CONNECT")`; connection dropped after the request → `ProviderUnclear`.
  - `test_finish_reason`: `length` → `problem == "TRUNCATED"`, `content_filter` → `"CONTENT_FILTER"`, both with usage.
  - `test_one_request_per_call`: a 429 and a 500 each reach the server exactly once.
  - `test_nothing_leaks`: with key `SECRET KEY` and an error body quoting `SECRET ESSAY`, neither is in `caplog.text` at DEBUG nor in `str(error)`.
- [x] **Step 5: Run** `uv run pytest tests/test_foundry.py`. Expected: FAIL, module missing.
- [x] **Step 6: Implement `FoundryLlm`.** Move `httpx2` to runtime dependencies. One client, 5 s connect timeout and no read timeout, because `Steps` owns the time limit. **Run** again. Expected: PASS.
- [x] **Step 7: Commit** as `fix(ai): count refused requests at their maximum cost (BAND-39)` and `feat(ai): add the Foundry LLM adapter (BAND-39)`.

### Task 3: Speech interfaces and fakes

**Files:**
- Modify: `src/bandup_ai/providers.py`, `src/bandup_ai/operations.py`
- Test: `tests/test_operations.py`

**Interfaces:**
- Consumes: the private attempt method from Task 2.
- Produces:
  - `Word(text: str, offset_ms: int, duration_ms: int, accuracy: float | None, error: str | None)`
  - `Segment(text: str, offset_ms: int, duration_ms: int, accuracy: float | None, fluency: float | None, words: tuple[Word, ...])`
  - `SpeechText(text: str, voice: str, format: Literal["mp3", "pcm"] = "mp3")`
  - `SpeechProvider` protocol: `async transcribe(pcm: bytes) -> tuple[Segment, ...]`, `async synthesize(speech: SpeechText) -> bytes`
  - `providers.audio_seconds(pcm: bytes) -> int` (rounded up; 32,000 bytes per second) and `providers.billable_characters(text: str) -> int` (length after XML escaping)
  - `Steps.transcribe(step: str, pcm: bytes) -> tuple[Segment, ...]`, `Steps.synthesize(step: str, speech: SpeechText) -> bytes`
  - `OperationRunner(ledger, providers, speech: Mapping[str, SpeechProvider] | None = None)`
  - `FakeSpeech(script)`, scripted like `FakeLlm`; by default one segment `"hello"`, and one second of silent PCM
  - `Route.max_output_tokens: int = 0`, unused by speech steps

- [x] **Step 1: Write failing tests.** `test_transcription_is_priced_by_started_second`: 32,001 bytes at `fake:stt` record quantity 2 and cost `0.0002`. `test_speech_is_priced_by_character`: `"a & b"` at `fake:tts` records 9 and `0.00009`. `test_speech_timeout_keeps_the_ceiling`: `UNKNOWN`, `cost IS NULL`, `max_cost` equal to the full price. `test_bad_audio_costs_nothing`: empty bytes, an odd byte count, more than 600 seconds, empty text, more than 5,000 characters and a voice containing `:` each raise `ValueError` with no attempt row.
- [x] **Step 2: Run** `uv run pytest tests/test_operations.py`. Expected: FAIL.
- [x] **Step 3: Implement**, validating before `start_attempt`. **Run** again. Expected: PASS.
- [x] **Step 4: Commit** `feat(ai): add speech steps to the operation runner (BAND-39)`.

### Task 4: Text-to-speech adapter

**Files:**
- Create: `src/bandup_ai/azure_speech.py`, `tests/test_azure_tts.py`

**Interfaces:**
- Consumes: `SpeechText`, `http_error`, `fake_azure.http_server`.
- Produces: `azure_speech.AzureSpeech(region: str, key: str, *, tts_url: str | None = None, stt_url: str | None = None)` with `synthesize` and `async close() -> None`. The URLs default to the regional hosts and exist for tests.

- [x] **Step 1: Write failing tests.** `test_request_shape`: header `Ocp-Apim-Subscription-Key`, `Content-Type: application/ssml+xml`, `X-Microsoft-OutputFormat` equal to `audio-24khz-96kbitrate-mono-mp3` or `raw-16khz-16bit-mono-pcm`; for text `Tom & "Ann" <3` the body parses as XML and its `voice` text equals the input. `test_errors`: 401, 403, 429 → `ProviderUnavailable`; 400, 415 → `ProviderRejected`; 502, 503 and an empty 200 → `ProviderUnclear`. `test_nothing_leaks` as in Task 2.
- [x] **Step 2: Run** `uv run pytest tests/test_azure_tts.py`. Expected: FAIL. **Step 3: Implement** with `POST https://{region}.tts.speech.microsoft.com/cognitiveservices/v1`, voice name quoted as an XML attribute. **Run** again. Expected: PASS.
- [x] **Step 4: Commit** `feat(ai): add the Azure text-to-speech adapter (BAND-39)`.

### Task 5: Speech-to-text adapter

**Files:**
- Modify: `src/bandup_ai/azure_speech.py`, `tests/fake_azure.py`, `pyproject.toml`, `uv.lock`
- Test: `tests/test_azure_stt.py`

**Interfaces:**
- Consumes: `Segment`, `Word`, `AzureSpeech`.
- Produces: `AzureSpeech.transcribe(pcm: bytes) -> tuple[Segment, ...]`; `fake_azure.speech_server(mode) -> AsyncIterator[str]` yielding a `ws://` URL, where `mode` is an HTTP status that refuses the upgrade, `"hang"`, `"drop"`, or a list of phrases to return.

- [x] **Step 1: Write the fake server.** Text frames are `X-RequestId`, `Path` and `Content-Type` header lines, a blank line, then JSON. Binary frames start with a 2-byte big-endian header length; an empty body ends the audio. Reply once per connection with `turn.start`, one `speech.phrase` per phrase, `speech.endDetected`, `turn.end`; a later `speech.context` on that connection gets an empty turn.
- [x] **Step 2: Write failing tests.**
  - `test_segments`: two phrases become two segments with milliseconds (`Offset` 10,000,000 → 1000), per-word accuracy and `error` (`"None"` → `None`).
  - `test_silence`: `InitialSilenceTimeout` and `NoMatch` phrases give `()`.
  - `test_errors`: 401, 403, 429 → `ProviderUnavailable`; 400 → `ProviderRejected`; 500, 503 and `"drop"` → `ProviderUnclear`; closed port → `ProviderUnclear`, since the SDK does not say whether audio was sent.
  - `test_hang_returns_on_time`: `asyncio.timeout(0.5)` around `transcribe` ends within 1.5 s.
  - `test_asks_for_pronunciation`: the `speech.context` message has word granularity and no reference text.
  - `test_nothing_leaks` as in Task 2.
- [x] **Step 3: Run** `uv run pytest tests/test_azure_stt.py`. Expected: FAIL.
- [x] **Step 4: Implement.** Push stream, continuous recognition, `en-US`, detailed output with word timings, unscripted pronunciation assessment, no prosody. SDK callbacks run on its own thread, so hand results over with `loop.call_soon_threadsafe`. Every blocking SDK call runs in a worker thread. On exit, stop the recognizer in a background task that keeps a reference to it and is awaited only by `close()`. Map `CancellationErrorCode`; never read `error_details`. **Run** again. Expected: PASS.
- [x] **Step 5: Commit** `feat(ai): add the Azure speech-to-text adapter with pronunciation scores (BAND-39)`.

### Task 6: Monthly alert

**Files:**
- Create: `src/bandup_ai/budget.py`, `tests/test_budget.py`

**Interfaces:**
- Consumes: `Ledger.totals`, `alert_sent`, `record_alert`.
- Produces: `budget.check(ledger: Ledger, threshold: Decimal, send: Callable[[str], Awaitable[None]], now: datetime) -> None`; `budget.send_alert(url: str, message: str) -> None`.

- [x] **Step 1: Write failing tests.** Below the threshold: nothing sent. Exactly at it: one message holding `2026-12`, the total and the threshold. Checked again, and with a new `Ledger`: still one. A higher threshold reached later: a second message. `send` raises: nothing recorded, the next check sends. An `UNKNOWN` attempt counts at `max_cost`. An attempt at `2026-11-30T23:59:59Z` does not count in December. `send_alert` posts `{"content": …, "allowed_mentions": {"parse": []}}` and raises on a non-2xx answer without the URL in the error.
- [x] **Step 2: Run** `uv run pytest tests/test_budget.py`. Expected: FAIL. **Step 3: Implement.** Send first, then record. **Run** again. Expected: PASS.
- [x] **Step 4: Commit** `feat(ai): alert once when a month reaches its cost threshold (BAND-39)`.

### Task 7: Configuration and wiring

**Files:**
- Modify: `src/bandup_ai/config.py`, `src/bandup_ai/main.py`, `compose.yml`, `.env.example`, `tests/smoke.sh`
- Test: `tests/test_config.py`, `tests/test_endpoints.py`

**Interfaces:**
- Consumes: everything above.
- Produces: `Settings.provider: Literal["fake", "azure"]`; `Settings.azure: AzureSettings | None` with `foundry_endpoint: str`, `foundry_key: SecretStr`, `speech_region: str`, `speech_key: SecretStr`, `monthly_alert_usd: Decimal`, `alert_webhook_url: SecretStr`.

- [x] **Step 1: Write failing tests.** `azure` with any one of the six variables missing or empty is refused, naming the variable. Refused too: an `http://` Foundry endpoint or webhook, a region that is not `[a-z0-9]+`, a threshold of 0. `fake` needs none of them. The existing refused value `foundry` stays refused. `repr` and errors show none of the keys or the webhook URL. In `azure` mode `/internal/v1/smoke` is 404, `/readyz` is 200, and startup makes no request to Azure.
- [x] **Step 2: Run** `uv run pytest tests/test_config.py tests/test_endpoints.py`. Expected: FAIL.
- [x] **Step 3: Implement.** Providers are `foundry` and `azure-speech` in `azure` mode, both fakes in `fake` mode. Run the alert check at start and in the hourly loop, only in `azure` mode; log a failure by type name only. Close the adapters at shutdown. Import `azure_speech` at the top of `main.py`, so the smoke test proves that the SDK's native library loads in the real image as its non-root user. In `compose.yml` use `AI_PROVIDER: ${AI_PROVIDER:-fake}` and pass the six variables with empty defaults; list them in `.env.example` under a comment that they are only for `azure`. Export `AI_PROVIDER=fake` in `smoke.sh`.
- [x] **Step 4: Run** the same tests, then `sh tests/smoke.sh`. Expected: PASS and `AI service smoke test passed`, with memory printed; record it in the README.
- [x] **Step 5: Commit** `feat(ai): select Azure providers by configuration (BAND-39)`.

### Task 8: Real check and documentation

**Files:**
- Create: `tests/live.py`
- Modify: `ai-service/README.md`, `docs/adr/005-ai.md`

- [x] **Step 1: Write `live.py`**, run as `uv run python tests/live.py` with the `azure` variables and a migrated local database. It runs one use case through `OperationRunner`: an LLM call with a small strict schema, speech in PCM for a fixed passage of about 600 characters, and transcription of that audio. It prints each ledger row next to the usage the adapter saw, the seconds each call took and the total cost, and exits 1 if a row and its usage differ or the transcript is shorter than half the passage. It never prints a key.
- [x] **Step 2: Test the refusal** by hand: with `AI_PROVIDER=fake` it exits 1 before any call.
- [x] **Step 3: Update the documents.** README: variables, the live check and its cost, how to change deployment type, the price row to add before moving Speech from F0 to S0, the runtime memory. ADR-005: speech interfaces are defined here, refused requests count at the ceiling, the monthly alert.
- [x] **Step 4: Run** the full check, `sh tests/smoke.sh`, and `gitleaks git --log-opts="origin/main..HEAD"`. Expected: all pass, no leaks.
- [x] **Step 5: Commit** `docs(ai): document Azure setup and the live check (BAND-39)`.
- [ ] **Step 6: Real run, once the owner has supplied keys and answered Q2 to Q4.** Run `live.py`, then compare tokens, characters and seconds with the Azure portal metrics. Put the output in the PR. Without keys, open the PR as a draft that says this criterion is unproven.
