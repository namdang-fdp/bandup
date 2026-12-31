"""python3 -m unittest discover tools/dictionary

With DICTIONARY_TEST_PSQL, a command that opens psql on an empty throwaway database, the rows also
go through Postgres: DICTIONARY_TEST_PSQL="docker exec -i some-postgres psql -U postgres"."""
import gzip
import json
import os
import pathlib
import shlex
import subprocess
import sys
import tempfile
import unittest

import load

TRICKY = {
    "term": "wug's",
    "ipa": "/wʌɡz/",
    "base": "wug",
    "senses": [{"partOfSpeech": "noun", "meaningVi": 'có "nháy", \\ và\ttab'}],
}
PLAIN = {"term": "wug", "ipa": None, "base": None, "senses": [{"partOfSpeech": None, "meaningVi": "con thử"}]}


def packed(folder, *rows):
    path = pathlib.Path(folder) / "dictionary.jsonl.gz"
    with gzip.open(path, "wt", encoding="utf-8") as file:
        file.writelines(json.dumps(row, ensure_ascii=False) + "\n" for row in rows)
    return path


class Reading(unittest.TestCase):
    def refused(self, *rows):
        with tempfile.TemporaryDirectory() as folder, self.assertRaises(SystemExit):
            load.read(packed(folder, *rows))

    def test_a_wrong_file_is_refused_before_anything_is_sent(self):
        self.refused()
        self.refused(PLAIN, PLAIN)
        self.refused({**PLAIN, "term": "Wug"})
        self.refused({**PLAIN, "term": ""})
        self.refused({**PLAIN, "more": 1})
        self.refused({**PLAIN, "senses": [{"partOfSpeech": "noun"}]})
        self.refused({**PLAIN, "senses": [{"partOfSpeech": "noun", "meaningVi": " "}]})
        self.refused({**PLAIN, "ipa": 5})

    def test_everything_is_one_transaction(self):
        script = load.script([PLAIN, TRICKY])
        self.assertTrue(script.startswith("BEGIN;"))
        self.assertTrue(script.rstrip().endswith("COMMIT;"))
        self.assertEqual(script.count("COMMIT;"), 1)
        self.assertNotIn("TRUNCATE", script)


@unittest.skipUnless(os.environ.get("DICTIONARY_TEST_PSQL"), "needs a database")
class Loading(unittest.TestCase):
    psql = shlex.split(os.environ.get("DICTIONARY_TEST_PSQL", ""))

    def sql(self, text):
        done = subprocess.run([*self.psql, "-XAtq", "-v", "ON_ERROR_STOP=1"], input=text, text=True, capture_output=True, check=True)
        return done.stdout.strip()

    def run_load(self, *rows):
        with tempfile.TemporaryDirectory() as folder:
            command = [sys.executable, load.__file__, packed(folder, *rows), "--", *self.psql]
            return subprocess.run(command, capture_output=True, text=True)

    def setUp(self):
        migrations = pathlib.Path(__file__).parents[2] / "backend/src/main/resources/db/migration/vocabulary"
        [migration] = migrations.glob("V*__dictionary.sql")
        table = migration.read_text().split("CREATE TABLE", 1)[1].split(";", 1)[0]
        self.sql(f"CREATE SCHEMA vocabulary; CREATE TABLE {table};")

    def tearDown(self):
        self.sql("DROP SCHEMA vocabulary CASCADE;")

    def rows(self):
        found = self.sql("SELECT row_to_json(d) FROM vocabulary.dictionary_word d ORDER BY term;")
        return [json.loads(line) for line in found.splitlines()]

    def test_again_and_again_gives_what_the_file_has(self):
        for rows in ([PLAIN, TRICKY], [PLAIN, TRICKY], [{**PLAIN, "ipa": "/wʌɡ/"}]):
            done = self.run_load(*rows)
            self.assertEqual(done.returncode, 0, done.stderr)
            self.assertEqual(self.rows(), rows)

    def test_a_failure_changes_nothing(self):
        self.run_load(PLAIN)
        self.sql("ALTER TABLE vocabulary.dictionary_word ADD CHECK (term <> 'wug''s');")
        self.assertNotEqual(self.run_load(TRICKY).returncode, 0)
        self.assertEqual(self.rows(), [PLAIN])


if __name__ == "__main__":
    unittest.main()
