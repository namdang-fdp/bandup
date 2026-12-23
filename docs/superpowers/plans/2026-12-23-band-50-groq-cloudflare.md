# BAND-50 Groq and Cloudflare Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Gate:** do not start before the owner approves the spec. Q3 and Q4 shape the code. Q1 and Q2 only change the amounts in Task 3. The plan assumes the proposed answers.

**Goal:** Features can call `gpt-oss-120b` on Groq and Cloudflare through the existing ledger, in a shared fallback order that ends at Foundry.

**Architecture:** The Foundry adapter becomes one OpenAI-compatible adapter with three constructors. `Route` gives each target its own timeout and carries the reasoning effort. Two ready-made orders, `FAST` and `SMALL`, live beside the use cases.

**Tech Stack:** Python 3.14, FastAPI, httpx2, SQLAlchemy 2.1, PostgreSQL 18, pytest, Testcontainers. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-23-band-50-groq-cloudflare-design.md`

## Global Constraints

- Branch `feature/band-50-groq-cloudflare`, one PR, atomic English commits. Push only to `origin`, when the owner asks. Never merge.
- Never log, store or return prompts, answers, keys or vendor error text. A `ProviderError` carries a short code only.
- No retries, no redirects, no real call in CI. No `user` field in a request.
- Never edit `001_ledger.sql` or `002_azure.sql`. SQL is multi-line with uppercase keywords.
- `deploy/` stays untouched. `compose.yml` still defaults to `fake`.
- Run from `ai-service/`. Before each commit: `uv run ruff check . && uv run ruff format --check . && uv run mypy && uv run pytest`.

## Review Focus

1. A long conversation exceeds Groq's tokens per minute (413): the learner still gets an answer from the next vendor (Tasks 2, 4).
2. The output limit cuts the JSON, which Groq reports as 400: the next vendor is tried (Tasks 2, 4).
3. Groq hangs: the turn moves on after Groq's own 3 seconds (Tasks 1, 4).
4. A feature that uses `FAST` runs in fake mode with no keys (Task 5).
5. Compose passes a missing key as an empty string: `real` refuses to start and names the variable (Task 5).

## File Structure

| File | Responsibility |
|---|---|
| `src/bandup_ai/operations.py` | `Route`: a timeout per target, effort |
| `src/bandup_ai/providers.py` | `Effort`, `LlmRequest.effort` |
| `src/bandup_ai/chat.py` (was `foundry.py`) | one adapter, constructors `foundry`, `groq`, `cloudflare` |
| `src/bandup_ai/routes.py` | target names, `FAST`, `SMALL` |
| `src/bandup_ai/config.py`, `main.py` | `real` mode, keys, wiring |
| `migrations/003_groq_cloudflare.sql` | two price rows |
| `tests/test_chat.py` (was `test_foundry.py`), `tests/test_fallback.py`, `tests/live_llm.py` | adapter, whole chain, manual real check |

---

### Task 1: A timeout per target, and reasoning effort

**Files:**
- Modify: `src/bandup_ai/operations.py`, `src/bandup_ai/providers.py`, `src/bandup_ai/routes.py`, `tests/live.py`
- Test: `tests/test_operations.py`

**Interfaces:**
- Produces:
  - `providers.Effort = Literal["low", "medium", "high"]`
  - `LlmRequest(system, user, max_output_tokens, schema=None, effort: Effort | None = None)`
  - `Route(targets: Mapping[str, float], max_output_tokens: int = 0, effort: Effort | None = None)`: target to seconds, tried in order. `attempt_timeout` is gone.

- [ ] **Step 1: Write failing tests.**
  - `test_each_target_has_its_own_timeout`: targets `{"fake:primary": 0.05, "fake:fallback": 5}`, script `primary: [1.0, GOOD]`, `fallback: [0.2, GOOD]`. The answer's model is `fallback`; the rows are `UNKNOWN` with `TIMEOUT`, then `SUCCEEDED`.
  - `test_effort_reaches_the_provider`: a recording provider sees `effort == "low"` from `Route({"fake:primary": 5}, 10, "low")`, and `None` when the route sets none.
- [ ] **Step 2: Run** `uv run pytest tests/test_operations.py`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** `_attempt` iterates `route.targets.items()`. Convert every `Route(...)` in `routes.py`, `tests/live.py` and `tests/test_operations.py`; `UseCase.targets()` keeps returning a set of names. **Run** again. Expected: PASS.
- [ ] **Step 4: Commit** `feat(ai): give each model its own timeout and a reasoning effort (BAND-50)`.

### Task 2: One adapter for three vendors

**Files:**
- Rename: `src/bandup_ai/foundry.py` → `chat.py`, `tests/test_foundry.py` → `test_chat.py`
- Modify: `src/bandup_ai/main.py`, `tests/live.py`

**Interfaces:**
- Consumes: `LlmRequest.effort`.
- Produces: `chat.ChatLlm`, an `LlmProvider` with `async close() -> None`, built by
  - `chat.foundry(endpoint: str, key: str) -> ChatLlm`
  - `chat.groq(key: str, url: str = "https://api.groq.com") -> ChatLlm`
  - `chat.cloudflare(account_id: str, token: str, url: str = "https://api.cloudflare.com") -> ChatLlm`

- [ ] **Step 1: Rename**, keep the Foundry tests passing through `chat.foundry`, and commit `refactor(ai): turn the Foundry adapter into a shared chat adapter (BAND-50)`.
- [ ] **Step 2: Write failing tests.** Parametrize over the vendors where it says "all".
  - `test_request_shape`: paths `/openai/v1/chat/completions` (Foundry, Groq) and `/client/v4/accounts/<id>/ai/v1/chat/completions`; header `api-key` for Foundry, `Authorization: Bearer <key>` for the others; the same body for all, without a `user` field.
  - `test_effort` (all): `"low"` is sent as `reasoning_effort`; `None` sends no such field.
  - `test_groq_and_cloudflare_never_stop_the_chain`: 401, 403, 404, 413, 429 → `ProviderUnavailable`; 400, 405, 408, 410, 422, 500, 503 → `ProviderUnclear`, code `HTTP_<status>`. Include Groq's body `{"error": {"code": "json_validate_failed", "failed_generation": "SECRET ESSAY"}}` with 400.
  - Foundry's existing error table is unchanged, and 413 stays `ProviderRejected`.
  - `test_usage_without_cached_tokens` (Groq omits `prompt_tokens_details`): `LlmReply("hi", 184, 76, 0)`.
  - `test_a_cut_answer_without_text` (Cloudflare): `content: null`, `finish_reason: "length"` → `problem == "TRUNCATED"`.
  - `test_nothing_leaks` (all).
- [ ] **Step 3: Run** `uv run pytest tests/test_chat.py`. Expected: the new tests FAIL.
- [ ] **Step 4: Implement.** `http_error` stays as it is, because speech uses it. `ChatLlm` holds one flag saying whether a refusal ends the operation: true only for Foundry. Without it, 413 is `ProviderUnavailable` and a `ProviderRejected` becomes a `ProviderUnclear` with the same code. **Run** again. Expected: PASS.
- [ ] **Step 5: Commit** `feat(ai): add Groq and Cloudflare to the chat adapter (BAND-50)`.

### Task 3: Prices and shared orders

**Files:**
- Create: `migrations/003_groq_cloudflare.sql`
- Modify: `src/bandup_ai/routes.py`, `tests/test_ledger.py`, `tests/test_migrate.py`

**Interfaces:**
- Produces, in `routes.py`:
  - `GROQ = "groq:openai/gpt-oss-120b"`, `CLOUDFLARE = "cloudflare:@cf/openai/gpt-oss-120b"`, `FOUNDRY = "foundry:gpt-5.4-mini"`
  - `FAST: Mapping[str, float] = {GROQ: 3, CLOUDFLARE: 6, FOUNDRY: 10}`
  - `SMALL: Mapping[str, float] = {CLOUDFLARE: 12, FOUNDRY: 15}`

- [ ] **Step 1: Write failing tests.** `test_real_prices` also expects `GROQ` and `CLOUDFLARE` as `("TOKEN", 0, None, 0)`. `test_shared_orders`: `list(FAST) == [GROQ, CLOUDFLARE, FOUNDRY]`, `list(SMALL) == [CLOUDFLARE, FOUNDRY]`, and `ledger.prices({*FAST, *SMALL})` succeeds. Add the file to `FILES` in `test_migrate.py`.
- [ ] **Step 2: Run** `uv run pytest tests/test_ledger.py tests/test_migrate.py`. Expected: FAIL.
- [ ] **Step 3: Write the migration**: ids `019b4000-0000-7000-8000-000000000008` and `…009`, effective `2026-12-01T00:00:00Z`. A comment says both are free tiers and gives the paid list prices of 2026-12-23: Groq 0.33 / 0.17 cached / 0.71, Cloudflare 0.35 / 0.75. **Run** again. Expected: PASS.
- [ ] **Step 4: Commit** `feat(ai): add prices and shared model orders for fast and small work (BAND-50)`.

### Task 4: The whole chain against fake servers

**Files:**
- Create: `tests/test_fallback.py`

**Interfaces:**
- Consumes: `chat.groq`, `chat.cloudflare`, `chat.foundry`, `FAST`, `fake_azure.http_server`, `OperationRunner`.

- [ ] **Step 1: Write the tests**: three real adapters, three local servers, the real ledger, and a step that asks for a schema.
  - `test_falls_back_in_order`, parametrized over Groq answering 429, 413, 400 `json_validate_failed`, 503, and hanging: with Cloudflare healthy, the answer's provider is `cloudflare` and there are two rows. The first is `FAILED` at cost 0 for 429 and 413, otherwise `UNKNOWN`.
  - `test_reaches_foundry`: Groq 429 and Cloudflare 429 give `foundry` and three rows; the last has Foundry's real cost.
  - `test_wrong_schema_moves_on`: Groq answers 200 with JSON that `parse` refuses. The first row is `INVALID_OUTPUT` with its token counts.
  - `test_only_foundry_ends_the_operation`: Groq 400, Cloudflare 400, Foundry 400 give `AI_FAILED` with `REJECTED`.
  - For the hanging case use `dict(FAST) | {GROQ: 0.1}`, so the test takes no 3 seconds.
- [ ] **Step 2: Run** `uv run pytest tests/test_fallback.py`. Expected: PASS, since Tasks 1 to 3 hold the behaviour. Prove that the tests can fail: treat Groq as final once, see the 400 case FAIL, and restore it.
- [ ] **Step 3: Commit** `test(ai): prove the fallback order from Groq to Foundry (BAND-50)`.

### Task 5: Configuration and wiring

**Files:**
- Modify: `src/bandup_ai/config.py`, `src/bandup_ai/main.py`, `compose.yml`, `.env.example`, `tests/live.py`
- Test: `tests/test_config.py`, `tests/test_endpoints.py`

**Interfaces:**
- Produces: `Settings.provider: Literal["fake", "real"]`; `Settings.real: RealSettings | None` (was `azure: AzureSettings`), with three new fields: `groq_key: SecretStr`, `cloudflare_account_id: str` matching `^[0-9a-f]{32}$`, `cloudflare_token: SecretStr`.

- [ ] **Step 1: Write failing tests.** The `AZURE` dictionary in `test_config.py` becomes `REAL`, with the three variables. Each one missing or empty is refused by name in `real` and ignored in `fake`. `CLOUDFLARE_ACCOUNT_ID` of `"a" * 31` or `"../" + "a" * 29` is refused. `AI_PROVIDER=azure` is refused. No key appears in `repr` or an error. `test_shared_orders_run_on_the_fake`: in `fake` mode with no keys, a use case with `Route(FAST, 50)` answers through `app.state.runner` with provider `groq`, and one with `Route(SMALL, 50)` with `cloudflare`.
- [ ] **Step 2: Run** `uv run pytest tests/test_config.py tests/test_endpoints.py`. Expected: FAIL.
- [ ] **Step 3: Implement.** In `real` mode the providers are `foundry`, `groq` and `cloudflare`, each closed at shutdown. In `fake` mode one `FakeLlm` serves `fake` and those three names, and one `FakeSpeech` serves `fake` and `azure-speech`. Pass the three variables in `compose.yml` with empty defaults and list them in `.env.example`, whose comment now says `AI_PROVIDER=real` and nine values.
- [ ] **Step 4: Run** the same tests, then `sh tests/smoke.sh`. Expected: PASS and `AI service smoke test passed`.
- [ ] **Step 5: Commit** `feat(ai)!: rename the azure mode to real and add Groq and Cloudflare keys (BAND-50)`.

### Task 6: Real check and documentation

**Files:**
- Create: `tests/live_llm.py`
- Modify: `ai-service/README.md`, `docs/adr/005-ai.md`, `docs/architecture/target.md`

- [ ] **Step 1: Write `live_llm.py`**, reusing `Watched` from `live.py`. Through `OperationRunner`, call each of `GROQ`, `CLOUDFLARE` and `FOUNDRY` alone, 8 times, with one examiner prompt, a strict schema with an enum, `effort="low"` and 300 output tokens; run the three vendors in parallel. Then call Foundry once with `effort="high"` and 2,000 output tokens. Print each vendor's median and slowest time, and each ledger row beside the adapter's usage. Exit 1 if a row differs from its usage or an answer breaks the schema. Eight Groq calls stay below its 10 per minute.
- [ ] **Step 2: Update the documents.** README: `real` mode, the new variables, `FAST` and `SMALL`, effort, this check, and "add the price row before upgrading Groq or Cloudflare". ADR-005: the three kinds of work, the vendor list, and that only Foundry may end an operation. `target.md`: the `Spring → ai-service` line names Groq and Cloudflare.
- [ ] **Step 3: Run** the full check, `sh tests/smoke.sh`, `gitleaks git --log-opts="origin/main..HEAD"`, and `live_llm.py` once against a migrated local database. Expected: all pass. Remove the containers and volumes made for it.
- [ ] **Step 4: Commit** `docs(ai): document Groq, Cloudflare and the live model check (BAND-50)`. Put the output of `live_llm.py` in the PR body.
