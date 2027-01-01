#!/usr/bin/env bash
# Downloads the speech model of the detective map into public/asr (not in Git).
# TinyASR, Apache 2.0: https://github.com/dkaraush/tinyasr
set -euo pipefail
commit=c2e03f26442ab2e4b9e14c3919a85eede2f86d84
to="$(dirname "$0")/../public/asr"
mkdir -p "$to"
for file in web/tinyasr.wasm models/silero_vad.onnx.gz models/en-ru-uk.tzf.gz LICENSE; do
    curl -fsSL "https://raw.githubusercontent.com/dkaraush/tinyasr/$commit/$file" -o "$to/$(basename "$file")"
done
du -ch "$to"/* | tail -1
