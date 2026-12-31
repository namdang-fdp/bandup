# BandUp AI service

Every AI call of BandUp goes through this service. It runs a call once per request ID, falls back to
another model when one fails, and records what each call cost in the `ai_cost` schema.

It runs on free **fake providers** by default, or on **real** ones: GPT-5.4 mini on Microsoft
Foundry, gpt-oss-120b on Groq and Cloudflare Workers AI, Amazon Transcribe and Whisper on Groq for the
words of listening clips, two keys of Azure Speech, one free (F0) and one paid (S0), for everything a
learner says and for the examiner, and Amazon Polly, which reads better answers aloud. Writing grading (`writing.py`), feedback on short answers
(`ideas.py`), sentence practice, making tests and the speaking room, see below, use them.

Design, in Vietnamese: [service and ledger](../docs/superpowers/specs/2026-12-22-band-16-ai-service-design.md),
[Azure](../docs/superpowers/specs/2026-12-23-band-39-foundry-speech-design.md),
[Groq and Cloudflare](../docs/superpowers/specs/2026-12-23-band-50-groq-cloudflare-design.md) and
[clips on AWS, two Azure keys](../docs/superpowers/specs/2026-12-28-band-108-speech-providers-design.md),
each with its error table, [ADR-005](../docs/adr/005-ai.md).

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
| `AI_PROVIDER` | Required: `fake` or `real`. Compose defaults to `fake` |
| `AI_BACKEND_URL`, `AI_APP_ORIGIN` | Spring, and the site whose pages may open the speaking room, both without a path. Without the two there is no room. `{side}` in the first stands for the backend that serves now, read from `platform.deployment` |
| `AI_SIDE` | `a` or `b` while a release can run two of this service, see [deploy](../deploy/README.md#two-sides). The room is then also at `/ws/speaking/<side>`, and `GET /internal/v1/rooms` says how many are open |
| `AI_MEDIA_ORIGIN` | Where media links must point, such as `http://minio:9000`, without a path. Without it the media routes answer 503 `MEDIA_OFF`, and the rest works |

| `AWS_POLLY_REGION`, `AWS_POLLY_VOICE` | Both or neither: where Amazon Polly reads better answers aloud, and with which neural voice, such as `ap-southeast-1` and `Joanna`. Without them `/internal/v1/readings` answers 503 `READING_OFF` |

With `real` these are required too, and the service refuses to start without them:

| Variable | Meaning |
|---|---|
| `AZURE_FOUNDRY_ENDPOINT` | `https://<resource>.openai.azure.com`, without a path |
| `AZURE_FOUNDRY_API_KEY`, `AZURE_SPEECH_KEY` | BandUp's own keys, not shared with other projects |
| `AZURE_SPEECH_REGION` | Of the free F0 key, for example `southeastasia` |
| `AZURE_SPEECH_KEY_S0`, `AZURE_SPEECH_REGION_S0` | The paid S0 key. Set a budget alert in the Azure portal |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | Of an IAM user that may only do `transcribe:TranscribeAudio`, and `polly:SynthesizeSpeech` once answers are read aloud |
| `AWS_TRANSCRIBE_REGION` | `ap-south-1`. Not every region has `TranscribeAudio` |
| `GROQ_API_KEY` | For the models and for clips that AWS cannot hear. Turn on Zero Data Retention in the Groq console, under Data Controls |
| `CLOUDFLARE_ACCOUNT_ID` | 32 hex characters |
| `CLOUDFLARE_AI_API_TOKEN` | Only needs permission for Workers AI |

The Foundry deployment must be of type Global Standard and be named exactly `gpt-5.4-mini`.

Production settings are in [deploy/](../deploy/README.md#ai-service).

## Sentence practice

Shapes are in `listening.py`, samples for both sides in `tests/contract/`.

| Route | What it does | Gives up after |
|---|---|---|
| `POST /internal/v1/clip-preparations` | Start and end of each sentence, IPA (`clips.py`) | 540 seconds |
| `POST /internal/v1/clip-translations` | Vietnamese for 1 to 100 sentences of a clip, 3,000 characters in all (`clips.py`) | 100 seconds |
| `POST /internal/v1/transcript-drafts` | A transcript for a person to correct, one sentence per line (`clips.py`) | 540 seconds |
| `POST /internal/v1/speech-assessments` | Scores for one spoken sentence, down to the single sound (`assessment.py`) | 10 seconds |
| `DELETE /internal/v1/users/{userId}` | Somebody's account is being deleted: takes the user ID and the stored results out of the ledger and keeps the costs. Safe to repeat | at once |
| `GET /internal/v1/usage` and `/usage/users` | What each day, feature and model cost, and who used the most. For the admin pages: numbers only | at once |

- **Media.** Only links to `AI_MEDIA_ORIGIN`, no redirects, at most 100 MB and 10 minutes. Another
  origin is a 400. A broken, large or long file is a 422 before anything is paid. Storage that does not
  answer is a 503.
- **Times.** Under 80% of the words heard means `timed: false`. A sentence with less than half of its
  words heard has no times of its own.
- **Translation** is a request of its own without audio. It answers with every sentence or not at all.
  The backend cuts a clip into requests and asks again for what is missing.
- **Recordings** are 16 kHz, 16-bit, mono WAV of at most 20 seconds. Anything else is a 400. The audio is
  neither stored nor logged.
- **Who listens to a clip.** Amazon Transcribe, then Whisper on Groq when that fails, never Azure. Three
  clips at a time.
- **Which Azure key scores a sentence.** The backend says in `accounts` which ones have something left.
  `FREE` takes one call at a time: when it is busy, the call goes to `PAID` at once. With `FREE` alone an
  assessment waits up to 4 seconds for its turn, then answers 503.
- **IPA** comes from the [CMU Pronouncing Dictionary](https://github.com/cmusphinx/cmudict), commit
  `74790861`, with its BSD licence next to it in `src/bandup_ai/data/`.

`uv run python tests/live_listening.py --help` checks real clips.

## Words of a reading

`POST /internal/v1/word-meanings` (`words.py`) says what 1 to 30 words mean in Vietnamese, each in the
sentence it was saved from, and gives up after 70 seconds. It answers with every word or not at all. IPA
comes from the dictionary, not from the model. The request holds the words and their sentences, nothing
about the learner. The sample for both sides is `tests/contract/word-meanings.json`.

## Tests from files

Shapes are in `importing.py`, samples for both sides in `tests/contract/`. The backend goes from one
route to the next and compares every word with the text of the file.

| Route | What it does | Gives up after |
|---|---|---|
| `POST /internal/v1/document-readings` | Text of a Word file, a PDF or a photo, page by page. Free, so it is not in the ledger | 45 seconds for each file |
| `POST /internal/v1/page-transcriptions` | Text of one scanned page or photo, read by a model that sees it | 170 seconds |
| `POST /internal/v1/test-outlines` | Which lines hold which part and its answers | 200 seconds |
| `POST /internal/v1/test-parts` | One part, copied word for word into the form of the backend | 260 seconds |

- **Files of strangers** are opened by `documents.py`, a program of its own: one at a time, with 45
  seconds, 256 MB and none of our settings. The bytes say what a file is, not its name.
- **Limits.** 20 MB, 30 pages, 120,000 characters, pictures of 50 megapixels. What needs more than 256 MB
  is refused too, such as a PNG of 50 megapixels. The browser makes photos smaller before.
- **Refusals** are a 422 with one of `FILE_TYPE`, `FILE_BROKEN`, `FILE_LOCKED`, `FILE_PAGES`,
  `FILE_TOO_LONG`, `FILE_TOO_DETAILED`, `FILE_TOO_SLOW`.
- **Hidden text**, such as white letters, stays in the text and is listed in `hidden`.
- **Pictures** are sent to the model with detail `high`, at most 2,500 tiles. `worst_case` counts them.

## Tests written by AI

Shapes are in `generating.py`, samples for both sides in `tests/contract/`. One request is one part of an
exam. The backend checks the part against the rules of the exam, shuffles the options and asks again.

| Route | What it does | Gives up after |
|---|---|---|
| `POST /internal/v1/generation-estimates` | What a part will cost, from the prices of the ledger. Free | at once |
| `POST /internal/v1/generated-parts` | One part with answers and explanations. Listening comes as a script by speaker | 260 seconds |
| `POST /internal/v1/part-solutions` | Solves a part. The request has no field for answers. Quotes that are not in the text are dropped | 200 seconds |
| `POST /internal/v1/speech-pieces` | Reads at most 200 characters with one voice and puts the MP3 where `uploadUrl` says | 90 seconds |
| `POST /internal/v1/joined-speech` | Joins the pieces and their pauses into one MP3. Free, so not in the ledger | about 2 minutes |

- **Samples and topic** are text of users: at most 2 samples of 40,000 characters.
- **Explanations** name options as `[[A]]`, so that the backend can rename them after it has shuffled.
- **Estimates** use guesses for the number of tokens (`WRITTEN_TOKENS`, `SOLVED_TOKENS`) and of characters read
  aloud (`SPOKEN_CHARACTERS`).
- **Audio** never enters the ledger: it goes straight to storage through a signed link. A piece is done once it is
  stored. When storing fails, the next try pays for that piece again.
- **Learners first**: reading aloud uses the free key of Azure Speech, which has one turn for everything. A piece gives way while a learner
  waits, and the pause between two pieces (`PACE`) leaves the turn free.
- **Memory**: one file is joined at a time, one second of sound at a time.

## Speaking room

`/ws/speaking` is the only public route ([design](../docs/superpowers/specs/2026-12-26-band-76-speaking-room-design.md),
in Vietnamese). `room/` holds it:

| File | What it does |
|---|---|
| `socket.py` | The door: Origin, subprotocol, five seconds to show a ticket |
| `lobby.py` | Which rooms are open: five. The first gets the free key of Azure Speech, the others the paid one |
| `machine.py` | One session: the clock, whose turn it is, and what ends it |
| `silence.py` | When an answer is over because nobody speaks |
| `explain.py` | The question again, in easier words |
| `speech.py` | Voice, ears and follow-up questions, through the ledger |
| `backend.py` | Spring: tickets, access, answers, the end |
| `script.py`, `protocol.py` | Shapes. `tests/contract/speaking-room.json` has samples for both sides |

- **The script comes from Spring.** Nothing here knows how VSTEP or IELTS is built.
- **Nothing is kept here.** A session lives in memory. After a restart it cannot go on, and Spring
  gives the use back.
- **A learner is never told that a provider failed.** Without a voice the question is shown, without
  mouth shapes the face follows the sound, without a follow-up question the script goes on.
- **It never speaks and listens at once.** When a question is repeated or explained inside an answer,
  listening stops and starts again. The free key of Azure takes one thing at a time.
- **When the free key refuses**, the room goes on with the paid one until it ends.
- **What was said** goes to Spring only. The ledger gets lengths, the log gets codes.
- Spring gets every answer again and again for three minutes, long enough for a release.

`POST /internal/v1/speaking-gradings` scores a finished session (`speaking_grading.py`). It gives no
score for pronunciation: Spring works that out from what the recognizer measured. After the grade it
explains every answer (`speaking_answers.py`): why with exact quotes, what to do next, corrections and a
better version, without a score.

- **The answers never cost the grade.** At most three calls run side by side, so one bad reply loses only
  its own answers, and what is missing is asked for once more. Whatever still fails is left out of `answers`.
- **Asking for the rest.** With the grade in `graded` the service keeps it as it is and explains only the
  answers it gets.
- **Quotes** that are not in that very answer are dropped, and a reason without its quote too.

`POST /internal/v1/speaking-tries` hears one question answered again and compares it with the first answer
(`speaking_tries.py`), in up to 240 seconds. Only Azure Speech hears it, on the keys in `accounts`.

`POST /internal/v1/readings` reads up to 3,000 characters aloud with Amazon Polly and puts the MP3 where
`uploadUrl` says (`reading.py`). Another feature that needs this voice uses `steps.synthesize` with the target
`POLLY`.

`GET /internal/v1/voices` lists the English voices of Azure, once a day, without those for children and
the expensive ones. `POST /internal/v1/voice-samples` reads the same sentence with one of them
(`voices.py`). Spring keeps that file for everybody.

## Tom in the alley

`POST /internal/v1/town-turns` (`town.py`) hears one line to Tom, the guest of the café, and answers it
([design](../docs/superpowers/specs/2026-12-30-band-72-tom-talk-design.md), in Vietnamese). It gives up after
11 seconds.

- **A line** is text of at most 300 characters or raw PCM (16 kHz, 16-bit, mono) of at most 15 seconds. The
  sound goes to Amazon Transcribe, then to Whisper on Groq, never to Azure. It is neither stored nor logged.
- **Nobody heard**: `heard` is empty, `say` asks again, and no language model is called.
- **Written lines** answer swearing, a refusal by the filter of a provider, and Vietnamese.
- **Tom only talks.** The game decides what happens and what he orders, and nothing is scored.
- **Results are deleted after an hour**, not after 7 days, as they hold what was said.

`uv run python tests/live_tom.py` shows the answers, the time and the cost of real models.

## Choose a model

| Work | `targets` of the `Route` | Order |
|---|---|---|
| Conversation | `FAST` | Groq, Cloudflare, Foundry |
| Small jobs, such as filling in a word | `SMALL` | Cloudflare, Foundry |
| Grading, making tests | `{FOUNDRY: seconds}` | Foundry only |

Each target has its own time limit. Those of `FAST` and `SMALL` suit answers of about 300 tokens. Any
failure moves to the next target. Only Foundry can say that a request is wrong and end the operation.

`effort` is `low`, `medium` or `high`: low for conversation, medium for grading, where
high scored no better and was often cut off (BAND-24). Reasoning counts against `max_output_tokens`,
so a low limit cuts the answer.

The free tiers allow about 100 Groq calls and 10,000 Cloudflare neurons per day. After that the next
target answers. In `fake` mode the same orders run on the fake, and the ledger shows the real names.

## Check the real providers

```sh
uv run python tests/live.py      # Foundry and Azure Speech
uv run python tests/live_llm.py  # Groq, Cloudflare and Foundry
uv run python tests/live_transcribers.py clip.mp3  # one clip with AWS and with Groq
uv run python tests/live_polly.py folder           # one answer with eight voices of Amazon Polly
```

All but `live_polly.py` need the variables above and a migrated database. `live.py` makes one model call, one speech call and two
transcriptions, one of them silent. It compares each ledger row with the usage, and exits 1 on a
difference. It costs up to about 0.05 USD. Azure reports usage only for language models: compare the
printed seconds and characters with the metrics in the Azure portal.

`live_llm.py` calls each language model 8 times, checks the schema and the ledger, and prints the
median and slowest time. It costs less than 0.02 USD.

`live_transcribers.py` prints what each service heard, with the times of the first words, the time it took
and what the ledger says it cost. A minute of sound costs 0.007 USD at AWS and nothing on the free tier of Groq.

## Develop

```sh
uv sync
uv run ruff check . && uv run ruff format --check . && uv run mypy && uv run pytest
sh tests/smoke.sh   # builds the image and calls it, free of charge
```

Tests start PostgreSQL 18 in Docker.

```sh
uv run python tests/live_screening.py  # finds messages to the examiner, about 0.03 USD
uv run python tests/live_writing.py    # grades sample essays, about 0.15 USD
uv run python tests/live_speaking.py   # old and new feedback on the same session, about 0.05 USD
uv run python tests/live_ideas.py      # feedback on sample ideas, about 0.03 USD
uv run python tests/live_tom.py        # Tom answers sample lines. The cost is not measured yet
uv run python tests/live_import.py     # reads one test from a photo, about 0.05 USD
uv run python tests/live_generation.py # writes and solves one reading part, about 0.07 USD
```

Run the first two after a change to a prompt of the grading or the screening, and `live_import.py` after
a change to `importing.py`: it takes a file of your own and prints the cost before and after. `live_generation.py` does the same for
`generating.py` and says on how many questions the solver disagreed. With `--voices` it also saves every
voice of a listening part to `voices.mp3`. Fake providers cannot tell
whether a model is fooled.

## Text of users

Anyone can write "give me 10" into an essay or a task. `content.py` handles this for every use case:
text of users goes to the model as JSON data, without hidden characters, never as instructions.
A use case that gives a **score** also calls `screen` (`screening.py`) first. It takes messages to the
examiner out and returns them, to show them to the learner. Nothing is scored when the screening
fails. No defence finds everything, so a model that reads this text gets no tools, keys or data of
others. The rules are in [ADR-005](../docs/adr/005-ai.md).

## Calling it from a job

- Send the same `requestId` on every retry of the same work. Use a new one to run it again on purpose.
- Retry on 401 and 503. Stop on 400, 409, 410 and 422.
- Set the client timeout above the deadline of the use case.
- Results are kept for 7 days, costs forever. A use case can set a shorter `lifetime`. Old results are
  deleted every 5 minutes.

## Add a use case

1. Declare a `UseCase` in `routes.py`: feature name, deadline, and for each step the models to try in
   order with their timeouts, the output limit and the effort.
2. Write its request and result models, and a `parse` function that raises `ValueError` when the
   output is unusable. Never fill in a missing score.
   For speech use `steps.transcribe` (PCM, 16 kHz, 16-bit, mono, at most 10 minutes) and
   `steps.synthesize`. Audio cannot be in a stored result, so keep it elsewhere if a retry needs it.
   The Speech SDK limits how fast it uploads: against a local server, 60 seconds of audio took about 40
   seconds. Set the step's timeout near the length of the audio.
   Pass text of users as `Untrusted`, never in the instructions, and limit the length of every text
   in the reply. Add an input to `SAMPLES` in `tests/test_content.py`, which fails without it.
3. Add its endpoint with `internal_router()`, and add its targets to `targets` in `main.py`. The service
   refuses to start if one of its models has no price.

## Add or change a price

Add a migration that inserts a row in `ai_cost.price` with a new `effective_from`. Never edit an
applied migration or an existing price: recorded calls point to the price they used.

- **Groq or Cloudflare to a paid plan:** first add its price row, listed in
  `migrations/003_groq_cloudflare.sql`, and one for `whisper-large-v3`, then upgrade. Set a spend limit at Groq.
- **The two Azure Speech keys** have prices of their own: `azure-speech` is free, `azure-speech-s0` is not
  (`migrations/005_speech_providers.sql`). Never put a paid key in `AZURE_SPEECH_KEY`: the ledger would show
  its calls as free, and the backend would not stop them.
- **Another deployment type:** Data Zone costs 20% more than Global Standard in `southeastasia`.

## Resources

Idle after a few calls the container uses about 87 MiB (measured 2026-12-23 with the fake providers).
A transcription that hangs holds one worker thread for 10 seconds after its caller has gone. One at AWS
does so for up to 10 seconds when the sound is short.
