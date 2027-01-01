"""Makes the voices of the detective map with Amazon Polly. Run from the repository root:

    bun frontend/scripts/journey-voices.ts > lines.json   (inside frontend/)
    uv run --project ai-service python frontend/scripts/journey-voices.py lines.json

The region is AWS_POLLY_REGION, else the one production uses. Only sentences without a file are paid for. --dry-run counts them, --limit N stops after N.
The keys of the AWS account come from the environment or .env and are never printed.
"""

import argparse
import json
import os
from pathlib import Path

import boto3

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "frontend/public/journey/voice"
KEYS = ROOT / "frontend/src/features/journey/data/voices.json"
# For one run: the map, the lessons, chapters 1 to 4 and the boss (BAND-151, 154 to 158)
MOST = 7_000


def env(name: str) -> str:
    if os.environ.get(name):
        return os.environ[name]
    for line in (ROOT / ".env").read_text().splitlines():
        if line.startswith(f"{name}="):
            return line.split("=", 1)[1].strip().strip("\"'")
    return ""


def main() -> None:
    args = argparse.ArgumentParser()
    args.add_argument("lines", type=Path)
    args.add_argument("--dry-run", action="store_true")
    args.add_argument("--limit", type=int)
    options = args.parse_args()

    lines = json.loads(options.lines.read_text())
    OUT.mkdir(parents=True, exist_ok=True)
    missing = [x for x in lines if not (OUT / f"{x['key']}.mp3").exists()]
    cost = sum(len(x["text"]) for x in missing)
    print(f"{len(lines)} sentences, {len(missing)} to make, {cost} characters")
    if cost > MOST:
        raise SystemExit("over the character budget")
    if options.dry_run:
        return

    polly = boto3.client(
        "polly",
        region_name=env("AWS_POLLY_REGION") or "ap-south-1",
        aws_access_key_id=env("AWS_ACCESS_KEY_ID"),
        aws_secret_access_key=env("AWS_SECRET_ACCESS_KEY"),
    )
    sent = 0
    for line in missing[: options.limit]:
        answer = polly.synthesize_speech(
            Engine="neural",
            VoiceId=line["voice"],
            TextType="text",
            Text=line["text"],
            OutputFormat="mp3",
            SampleRate="22050",
        )
        with answer["AudioStream"] as stream:
            (OUT / f"{line['key']}.mp3").write_bytes(stream.read())
        sent += len(line["text"])
    print(f"sent {sent} characters")

    wanted = {x["key"] for x in lines}
    for old in OUT.glob("*.mp3"):
        if old.stem not in wanted:
            old.unlink()
    made = sorted(x.stem for x in OUT.glob("*.mp3"))
    KEYS.write_text(json.dumps(made, indent=4) + "\n")


if __name__ == "__main__":
    main()
