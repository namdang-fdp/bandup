#!/usr/bin/env python3
"""Nạp file của build.py vào vocabulary.dictionary_word. Chạy lại bao nhiêu lần cũng được.

Sau khi chạy, bảng có đúng những từ của file. Người đang đọc vẫn thấy bảng cũ cho tới lúc xong."""
import argparse
import gzip
import json
import subprocess
import sys

FIELDS = {"term", "ipa", "base", "senses"}
COLUMNS = ("term", "ipa", "base", "senses")

BEFORE = """BEGIN;
SET LOCAL client_encoding = 'UTF8';
SET LOCAL lock_timeout = '5s';
-- Two loads at once would mix. Reading goes on.
LOCK TABLE vocabulary.dictionary_word IN SHARE ROW EXCLUSIVE MODE;
CREATE TEMP TABLE incoming (term text PRIMARY KEY, ipa text, base text, senses jsonb NOT NULL)
  ON COMMIT DROP;
COPY incoming (term, ipa, base, senses) FROM STDIN;
"""
AFTER = """\\.
DELETE FROM vocabulary.dictionary_word old
  WHERE NOT EXISTS (SELECT FROM incoming WHERE incoming.term = old.term);
INSERT INTO vocabulary.dictionary_word AS old (term, ipa, base, senses)
  SELECT term, ipa, base, senses FROM incoming
  ON CONFLICT (term) DO UPDATE
  SET ipa = excluded.ipa, base = excluded.base, senses = excluded.senses
  WHERE (old.ipa, old.base, old.senses)
    IS DISTINCT FROM (excluded.ipa, excluded.base, excluded.senses);
COMMIT;
"""


def right(row):
    return (
        set(row) == FIELDS
        and isinstance(row["term"], str)
        and row["term"] == row["term"].lower().strip() != ""
        and all(row[name] is None or isinstance(row[name], str) for name in ("ipa", "base"))
        and isinstance(row["senses"], list)
        and all(
            set(sense) == {"partOfSpeech", "meaningVi"}
            and isinstance(sense["meaningVi"], str)
            and sense["meaningVi"].strip()
            for sense in row["senses"]
        )
    )


def read(path):
    """Every row. Ends the run before anything is sent when one is wrong."""
    with gzip.open(path, "rt", encoding="utf-8") as file:
        rows = [json.loads(line) for line in file]
    for number, row in enumerate(rows, 1):
        if not right(row):
            sys.exit(f"Dòng {number} không đúng dạng.")
    if not rows or len({row["term"] for row in rows}) != len(rows):
        sys.exit("File trống hoặc có từ trùng.")
    return rows


def field(value):
    """One value as COPY reads it."""
    if value is None:
        return "\\N"
    if not isinstance(value, str):
        value = json.dumps(value, ensure_ascii=False)
    for raw, escaped in (("\\", "\\\\"), ("\t", "\\t"), ("\n", "\\n"), ("\r", "\\r")):
        value = value.replace(raw, escaped)
    return value


def script(rows):
    lines = ("\t".join(field(row[name]) for name in COLUMNS) + "\n" for row in rows)
    return BEFORE + "".join(lines) + AFTER


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("file")
    parser.add_argument("psql", nargs="*", default=["psql"], help="lệnh mở psql, sau dấu --. Mặc định: psql")
    options = parser.parse_args()
    rows = read(options.file)
    done = subprocess.run([*options.psql, "-Xq", "-v", "ON_ERROR_STOP=1"], input=script(rows).encode())
    if done.returncode:
        sys.exit("Không nạp được, bảng còn nguyên như trước.")
    print(f"Đã nạp {len(rows)} từ.")


if __name__ == "__main__":
    main()
