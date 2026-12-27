# avatar-service

Turns an export of [Avaturn](https://avaturn.me) into an examiner for the speaking room: a VRM 1.0
file with named bones, face shapes and visemes. It runs Blender without a screen. The backend is the
only caller, and only a job calls it: no learner ever waits for it in a request.

It is based on the converter of RoleCue (`avaturn_to_vrm.py` and `avaturn.json`).

## API

`POST /internal/v1/conversions` with `Authorization: Bearer $AI_SERVICE_KEY`:

```json
{"id": "<uuid>", "name": "Ms Lan", "source": "<signed GET>", "target": "<signed PUT>"}
```

| Answer | Meaning |
|---|---|
| 200 `{"data": {"bytes": 10482796}}` | The result is in storage |
| 422 | This file can never work. `error.code` says why |
| 503 | Storage failed or Blender was killed. Try again |

Codes for the owner of the file: `INVALID_FILE`, `UNSUPPORTED_FILE` (compressed), `TOO_COMPLEX`,
`TOO_LARGE`, `NOT_AVATURN` (another skeleton), `NO_FACE_ANIMATION` (an export of type T1),
`TOO_SLOW`, `CONVERSION_FAILED`.

A result of an earlier conversion, for example an examiner of RoleCue, can go in again.

`POST /internal/v1/portraits` takes the same body without `name`. The source is a file that this service
made before. The result is a WebP picture of head and shoulders, 480 × 600, with a transparent
background. The answers are the same.

## What it does with a file

1. Downloads it: at most 50 MB, and only from `AI_MEDIA_ORIGIN`.
2. Checks it before Blender sees it (`checks.py`): container, sizes, references, pictures of at most
   4096 pixels, no address of anything outside the file, the bones of Avaturn, and a mouth that
   moves for all five vowels.
3. Runs Blender in a process of its own, without the service key, for at most three minutes. One at
   a time.
4. Marks skin, eyes and hair for the shaders of the room, and turns opaque PNG pictures into JPEG
   (`surfaces.py`).

Measured on 26 December 2026 with three Avaturn T2 faces: 6 seconds, 510 MiB at the peak, 14.5 MB in
and 10.3 MB out.

`POST /internal/v1/portraits` takes a picture of a finished VRM (`portrait.py`): 480×600 pixels, WebP,
no background. Cycles draws it on the CPU in about 13 seconds with 725 MiB at the peak.

## Work on it

Python 3.13 exactly, because Blender 5.2 ships as a wheel for that version. It needs X libraries even
without a screen: see the `apt-get install` line of the [Dockerfile](Dockerfile).

```sh
uv sync --locked
export BLENDER_USER_EXTENSIONS="$PWD/.venv/extensions"
uv run python addon.py   # downloads the VRM add-on, by its hash
uv run ruff check . && uv run ruff format --check . && uv run mypy && uv run pytest
sh tests/smoke.sh        # builds the image and converts a mannequin in it
```

`tests/mannequin.py` builds a person of boxes with the bones and shapes of Avaturn. Never put the
export of a real person into this repository.

`docker compose --profile avatar up` starts it next to the backend. Set
`AVATAR_SERVICE_URL=http://localhost:8001` for a backend outside Compose. Without that address nobody
can make an examiner, and everything else works.

Blender is GPL software. It runs here as a separate program behind HTTP, and its files are not part
of the other services.
