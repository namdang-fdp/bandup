# BAND-149 word sounds: plan

Spec: [design](../specs/2026-12-31-band-149-word-sounds-design.md). Approved, implemented in one session.

## Decisions the spec leaves open

- **Clock, not JobRunr.** `WordSoundJob` repeats with `RealtimeScheduler.every` (default `PT5M`). A `@Recurring` job is stored in the database, and after a revert the previous version would fail on it every 5 minutes.
- **Table** `word_sound(term, said, status, sound_id, voice, making_id, making_voice, tries, claimed_until)`, key `(term, said)`. `sound_id` is the file served now, `making_id` the request and file being made, so a voice change keeps the old file until the new one is there.
- **Pay once.** A conditional update claims a row before the call; `making_id` is the ai-service request id.
- **A try counts** only when Polly gave no answer (`AI_UNAVAILABLE`, ends the run) or the call was refused (new `making_id`). Old ai-service, feature off, ledger down and a call still running cost no try. Words with fewer tries go first.
- **Month limit** 1.60 USD (100,000 neural characters) from the ledger, feature `word-sound`; `AiGate.accepting()` before every word.
- **File address** `/api/v1/word-sounds/{random id}.mp3`, public, `Cache-Control: public, max-age=31536000, immutable`.
- **ai-service** `GET /internal/v1/word-voices` (empty when off) and `POST /internal/v1/word-sounds` `{text, ipa?, uploadUrl}`. It alone writes SSML.

## Tasks, each test first

- [ ] ai-service: setting `AWS_POLLY_WORD_VOICE`, phoneme SSML in `PollyReader`, the two routes (`test_polly.py`, `test_config.py`, `test_endpoints.py`)
- [ ] backend: `WordSoundPolicy` (normalise, skip, heteronyms kept equal to `tools/dictionary/build.py`)
- [ ] backend: V14, entity, repository, service, job; tests for published only, two runs at once, month limit, shared limit, refusal, old ai-service, voice change
- [ ] backend: `sound` on `VocabItemResponse` with one query, the file route, OpenAPI, Bruno, types
- [ ] frontend: `say()` (file, then device voice), speaker button, listen tile and round, preload of the next word, vi and en
- [ ] settings in compose files and `.env.example`, `deploy/check.sh`, `migrations.test.sh`; `database.md`, `personal-data.md`, ADR-005, privacy text
- [ ] real Polly with about 20 words of a published local deck (under 1,000 characters), a full round in a browser with no voices, screenshots at 390 and 1280 px
- [ ] PR to `main`, CI green, clean up containers, volumes and image tags
