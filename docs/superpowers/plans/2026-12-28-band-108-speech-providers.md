# BAND-108 Speech Providers Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Preparing listening clips no longer uses the free Azure hours, and several learners can speak at the same time on a paid key with a monthly cap.

**Architecture:** ai-service gets two small `Transcriber` adapters (AWS, then Groq) for clips, and a second Azure account (`azure-speech-s0`) for learners. The one-at-a-time lock moves from the whole call into each attempt, and only the free account takes it. The backend reads the ledger, decides which accounts may be used, and sends that list with every request.

**Tech Stack:** Python 3.14, FastAPI, boto3, httpx2, PyAV, SQLAlchemy; Java 25, Spring Boot 4; Next.js, next-intl.

**Spec:** [2026-12-28-band-108-speech-providers-design.md](../specs/2026-12-28-band-108-speech-providers-design.md)

## Global Constraints

- Everything is built and tested with `AI_PROVIDER=fake` and local servers. No real key is needed or accepted here.
- `LISTEN = Route({AWS_STT: 120, GROQ_STT: 90})`, targets `aws:transcribe` and `groq:whisper-large-v3`.
- An adapter for clips never raises `ProviderRejected`. Cannot connect, wrong key, limited: `ProviderUnavailable`. 400, 5xx, unreadable: `ProviderUnclear`.
- Keys go straight into the clients. `boto3` never looks for keys itself. No key in a log or an error.
- Ledger names: `aws`, `groq`, `azure-speech` (free, F0), `azure-speech-s0` (paid, S0).
- Accounts on the wire: `FREE`, `PAID`. A missing field means `["FREE"]`.
- `ROOMS = 5`, at most one of them on F0. `mem_limit` of `bandup-ai` 384m to 444m.
- `SPEECH_HOURS` default 2, `SPEECH_PAID_USD` 10, `SPEECH_PAID_SHADOWING_USD` 7, 0 turns S0 off. Months are those of Vietnam.
- Ledger unreadable and no number for this month: `FREE` only, never `PAID`.
- `RateLimit("practice-shadowing", 20, 50)`.
- Commits: English, atomic, each with its tests. One PR into `main` of the fork, not merged.

## Review Focus

1. **A whole Cambridge book is published at once.** JobRunr runs many jobs side by side, and without the lock 16 recordings of up to 19 MB would be in memory together. At most three clips are fetched and transcribed at a time (Task 3).
2. **`SPEECH_PAID_USD` is set to 0 while `SPEECH_PAID_SHADOWING_USD` stays 7.** The spec calls this the switch that turns S0 off, so shadowing must stop using it too: its cap is the lower of the two (Task 7).
3. **A learner loses the connection just after the month reached 10 USD.** Whoever is inside a live session may come back with a new ticket (Task 8).
4. **A cost goes down again** when an unconfirmed call is settled below its ceiling, or an administrator raises a cap. The same mark must not be told twice in a month, and a new cap is a new mark (Task 9).
5. **A retry of a request arrives with another `accounts` list.** It is the same request: the list is not part of the fingerprint (Task 5).

---

### Task 1: AWS adapter

**Files:** Create `ai-service/src/bandup_ai/aws_speech.py`, `ai-service/tests/test_transcribers.py`. Modify `ai-service/src/bandup_ai/providers.py`, `ai-service/pyproject.toml`, `ai-service/uv.lock`.

**Interfaces:**
- Produces: `Transcriber` (Protocol with `transcribe(pcm, example=None) -> tuple[Segment, ...]`), `SpeechProvider(Transcriber, Protocol)`, `flac(pcm: bytes) -> bytes`, `one_segment(text: str, words: list[Word]) -> tuple[Segment, ...]` in `providers.py`; `AwsSpeech(region, key_id, secret, *, url=None)` with `transcribe` and `close`.

- [ ] Test against `http_server`: the body holds FLAC that decodes to the same samples; punctuation without times is dropped; one `Segment` with `accuracy is None`; no text gives `()`.
- [ ] Test the error table: `LimitExceededException`, `ThrottlingException`, `UnrecognizedClientException`, `AccessDeniedException`, closed port give `ProviderUnavailable`; `BadRequestException`, 500, a dropped connection, a broken answer give `ProviderUnclear`; one request each, so no hidden retry; the key is in no log and no message, and keys in the environment are ignored.
- [ ] Implement: `Config(retries={"total_max_attempts": 1}, connect_timeout=5, read_timeout=100)`, `asyncio.to_thread`. AWS answers a wrong key with 400, so map by error code and not by status.
- [ ] `uv run pytest tests/test_transcribers.py`, ruff, mypy, commit.

### Task 2: Groq adapter

**Files:** Create `ai-service/src/bandup_ai/groq_speech.py`. Modify `ai-service/tests/test_transcribers.py`.

**Interfaces:** Produces `GroqSpeech(key, *, url="https://api.groq.com")` with `transcribe` and `close`.

- [ ] Test the form (`model`, `response_format=verbose_json`, `timestamp_granularities[]=word`, `language=en`, a FLAC file), the segment, and the same error table (401, 403, 404, 429 free; 400, 413, 500, unreadable, text without words unclear).
- [ ] Implement with `post()`; commit.

### Task 3: Clips use AWS and then Groq, and the lock belongs to F0

**Files:** Create `ai-service/migrations/005_speech_providers.sql`. Modify `operations.py`, `clips.py`, `routes.py`, `main.py`, `config.py`, `.env.example`, `compose.yml`, `deploy/compose.prod.yaml`; tests `test_listening.py`, `test_ledger.py`, `test_config.py`, `test_operations.py`.

**Interfaces:**
- Produces: `routes.AWS_STT`, `routes.GROQ_STT`; `OperationRunner(ledger, providers, speech=None, media=None, speech_pace=0, transcribers: Mapping[str, Transcriber] | None = None)`; `operations.FREE_SPEECH = "azure-speech"`; `Steps._attempt(..., turn=None)` which enters `turn()` around one attempt when `price.provider == FREE_SPEECH`, and goes to the next target when the turn is not given.

- [ ] Migration with the five rows of the spec, ids `...0c` to `...10`, `effective_from` 2026-12-01. Extend `test_real_prices`.
- [ ] Tests: AWS fails, times out, answers nonsense: Groq goes on and the ledger has two rows; both fail: 503 and `RETRYABLE`; `test_a_clip_being_prepared_keeps_the_turn` becomes "does not keep a learner waiting"; ten clips at once never hold more than three recordings.
- [ ] Implement; settings for AWS and S0 are required in real mode; commit in slices (prices, lock, route, settings).

### Task 4: S0 as a second account

**Files:** Modify `main.py`, `routes.py`, `config.py`, tests `test_config.py`, `test_endpoints.py`.

**Interfaces:** Produces `routes.Account = Literal["FREE", "PAID"]`, `routes.Accounts` (list, default `["FREE"]`), `routes.ACCOUNTS: Mapping[Account, str]` from account to provider name.

- [ ] `azure-speech-s0` is an `AzureSpeech` with the other region and key; under the fake it is the same `FakeSpeech`. The list of voices and all background reading stay on F0.

### Task 5: Shadowing chooses an account

**Files:** Modify `listening.py`, `assessment.py`, `operations.py`, `tests/contract/speech-assessments.json`; tests `test_listening.py`, `test_listening_contract.py`.

**Interfaces:** `Steps.assess(..., patience, accounts)`; `SpeechAssessmentInput.accounts` with `exclude=True`.

- [ ] Tests: F0 free: F0; F0 busy and `PAID` allowed: S0 at once; F0 answers 429: S0 in the same request, two rows; `["FREE"]` and busy: waits, then 503; `["PAID"]`: S0 alone; no field: as `["FREE"]`; the same request with another list is a replay.
- [ ] Implement: the route has both targets, and those of other accounts are skipped. Patience is 0 when `PAID` is allowed, else 4 seconds.

### Task 6: Rooms choose an account

**Files:** Modify `room/script.py`, `room/speech.py`, `room/lobby.py`, `room/machine.py` (one comment), `main.py`, `tests/contract/speaking-room.json`, `compose.yml`, `deploy/compose.prod.yaml`; tests `test_room_speech.py`, `test_room_socket.py`.

**Interfaces:** `Plan.accounts`; `Lobby(backend, speech: Callable[[Plan, Account], RoomSpeech], ...)`; `LedgerSpeech(runner, plan, account="FREE")`; `Steps.refused: bool`, true when an attempt found its account busy or closed to it.

- [ ] Tests: two rooms, one F0 and one S0; the sixth gets `BUSY` and the use goes back; `["FREE"]` with F0 taken is `BUSY`; an empty list is `BUSY`; after an F0 room ends the next one gets F0; coming back to a running room works with an empty list; an F0 room that is refused speaks and hears on S0 from the next call, `again` included; without `PAID` it stays.
- [ ] Implement; commit in slices (plan and speech, lobby).

### Task 7: SpeechGate and the settings

**Files:** Create `infrastructure/ai/SpeechGate.java`, `SpeechAccount.java`, `SpeechLimit.java`, `SpeechUse.java`, `MonthlyReading.java`. Modify `AiGate.java`, `Setting.java`, `ControlApi.java`, `ControlApiServiceImpl.java`, `application.yml`, `monitor/policy/SpeechPolicy.java` (replaced by `SpeechUse`); tests `SpeechGateTest`, `AiGateTest`.

**Interfaces:**
- `enum SpeechAccount { FREE, PAID }`
- `interface SpeechLimit { BigDecimal freeHours(); BigDecimal paidUsd(); BigDecimal paidShadowingUsd(); }`
- `record SpeechUse(long freeSeconds, BigDecimal paidUsd)` with `static SpeechUse of(AiServiceAdapter ai, Instant now)`
- `SpeechGate.shadowing()` and `SpeechGate.rooms()`, both `List<SpeechAccount>`

- [ ] Tests: under and at 2 hours, 7 USD, 10 USD; 0 USD turns S0 off for both; an unreadable ledger gives `[FREE]`; a failed second reading keeps the last number; a reading of last month is not used.

### Task 8: Learners get the accounts, or a refusal that costs nothing

**Files:** Modify `ListeningServiceImpl`, `ListeningController`, `SpeakingServiceImpl`, `SpeakingRoomServiceImpl`, `RoomScriptPolicy`, `RoomPlanResponse`, `ExamSpeakingServiceImpl`, Bruno; tests `SpeechOffTest`, `ShadowingTest`, `RoomScriptPolicyTest`, `SpeakingSessionTest`, `ExamSpeakingTest`.

- [ ] Tests: the list is sent as in the contract; an empty list gives `SPEECH_OFF` without touching the limit and `speechScoring` false; `SPEAKING_UNAVAILABLE` before a use is held; access `OFF` in an exam; a live session still gets a ticket and a plan; asking again for a grade needs no speech; the 51st sentence of a day is refused.

### Task 9: SPEECH_MONEY and the money page

**Files:** Modify `AlertKind`, `AlertServiceImpl`, `AlertTextPolicy`, `AlertRepository`, `AiCostServiceImpl`, `FreeTierResponse`; test `MonitorTest`.

- [ ] Tests: one message at 7 USD and one at 10; none again after the sum fell and rose; a raised cap is a new mark; a cap of 0 says nothing; `/ai/free-tier` has `speechPaidUsd` (null when unknown) and `speechPaidCapUsd`.

### Task 10: Frontend

**Files:** Generated `schema.d.ts`; `money-page.tsx`, `alerts-page.tsx`, `messages/vi.json`, `messages/en.json`; tests in `tests/unit/features/admin`.

- [ ] The settings, the alert and the meter; the two wrong sentences; the busy text "Phòng nói đang kín chỗ. Bạn không mất lượt, thử lại sau vài phút."; the privacy page (AWS in Mumbai and Groq get the sound of listening content, Azure no longer does, both are outside Vietnam).

### Task 11: Documents and the script by hand

**Files:** `docs/adr/` ADR-005, `docs/architecture/target.md`, `docs/integration/speaking-room.md`, `ai-service/README.md`, `deploy/README.md`; create `ai-service/tests/live_transcribers.py`.

- [ ] Correct what is no longer true, check links, run every check of CI that runs here, open the PR with the owner's list for the release.
