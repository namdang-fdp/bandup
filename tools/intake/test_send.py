"""python3 -m unittest discover tools/intake"""
import contextlib
import io
import json
import os
import pathlib
import tempfile
import threading
import time
import unittest
from collections import Counter
from http.server import BaseHTTPRequestHandler, HTTPServer
from unittest import mock

import samples
import send

TOKEN = "bup_only-for-this-test"


class FakeBandUp:
    """Knows packages by senderRef and refuses other content under a known one, as BandUp does."""

    def __init__(self, test):
        self.packages, self.uploads, self.checked, self.seen = {}, [], [], []
        self.limited, self.moved = 0, False
        fake = self

        class Handler(BaseHTTPRequestHandler):
            def answer(self, status, data=None, error=None):
                body = json.dumps({"data": data, "error": error}).encode()
                self.send_response(status)
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

            def do_GET(self):
                fake.seen.append(self.headers)
                path, _, query = self.path.partition("?")
                if query:
                    ref = query.split("=", 1)[1]
                    found = [one for key, one in fake.packages.items() if key == ref]
                    return self.answer(200, [{"id": one["id"]} for one in found])
                one = next(p for p in fake.packages.values() if path.endswith(p["id"]))
                self.answer(200, one["answer"])

            def do_POST(self):
                raw = self.rfile.read(int(self.headers["Content-Length"]))
                if self.path == "/storage":
                    fake.uploads[-1].update(
                        bytes=raw, token=self.headers["Authorization"], agent=self.headers["User-Agent"]
                    )
                    self.send_response(204)
                    return self.end_headers()
                fake.seen.append(self.headers)
                if fake.moved:
                    self.send_response(302)
                    self.send_header("Location", f"http://127.0.0.1:{fake.port}/storage")
                    return self.end_headers()
                if fake.limited:
                    fake.limited -= 1
                    return self.answer(429, error={"code": "RATE_LIMITED", "details": {"retryAfterSeconds": 3}})
                body = json.loads(raw)
                if self.path.endswith("/uploads"):
                    key = f"tmp/{len(fake.uploads)}"
                    fake.uploads.append({"request": body})
                    url = f"http://127.0.0.1:{fake.port}/storage"
                    return self.answer(200, {"key": key, "url": url, "fields": {"policy": "p"}})
                if self.path.endswith("/check"):
                    fake.checked.append(body)
                    items = [{"ref": i["ref"], "accepted": True, "findings": []} for i in body["items"]]
                    return self.answer(200, {"items": items})
                known = fake.packages.get(body["senderRef"])
                if known and known["body"] != body:
                    return self.answer(409, error={"code": "SENDER_REF_USED"})
                if not known:
                    items = [
                        {
                            "ref": i["ref"],
                            "state": "CREATED",
                            "findings": [],
                            "content": {"title": "T", "state": "IN_REVIEW"},
                        }
                        for i in body["items"]
                    ]
                    identity = f"p-{len(fake.packages)}"
                    answer = {"id": identity, "processing": False, "items": items}
                    known = {"id": identity, "body": body, "answer": answer}
                    fake.packages[body["senderRef"]] = known
                self.answer(202, known["answer"])

            def log_message(self, *_):
                pass

        server = HTTPServer(("127.0.0.1", 0), Handler)
        self.port = server.server_port
        test.addCleanup(server.server_close)
        test.addCleanup(server.shutdown)
        threading.Thread(target=server.serve_forever, daemon=True).start()


class Send(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = pathlib.Path(folder.name)
        media = [{"kind": "AUDIO", "file": "a.mp3"}]
        (self.folder / "one.json").write_text(json.dumps({"title": "One", "sections": [{"media": media}]}))
        (self.folder / "two.json").write_text(json.dumps({"title": "Two", "sections": []}))
        (self.folder / "a.mp3").write_bytes(b"sound")
        self.app = FakeBandUp(self)
        env = {"BANDUP_URL": f"http://127.0.0.1:{self.app.port}", "BANDUP_TOKEN": TOKEN}
        patch = mock.patch.dict(os.environ, env)
        patch.start()
        self.addCleanup(patch.stop)

    def run_script(self, *more):
        """Returns everything it printed and its exit code."""
        out = io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
            try:
                send.main([str(self.folder), "--title", "Pack", "--ref", "pack-1", *more])
                code = 0
            except SystemExit as end:
                code = end.code
        return f"{out.getvalue()}\n{code}", code

    def test_sends_each_file_with_its_upload(self):
        said, code = self.run_script("--submit", "--source", "BOOK", "--source-name", "Book X")
        self.assertFalse(code, said)
        body = self.app.packages["pack-1"]["body"]
        self.assertEqual([i["ref"] for i in body["items"]], ["one.json", "two.json"])
        self.assertEqual(body["items"][0]["data"]["sections"][0]["media"], [{"kind": "AUDIO", "uploadKey": "tmp/0"}])
        self.assertEqual(body["source"], {"kind": "BOOK", "name": "Book X"})
        self.assertTrue(body["submit"])
        upload = self.app.uploads[0]
        self.assertEqual(upload["request"], {"type": "TEST", "kind": "AUDIO", "contentType": "audio/mpeg"})
        self.assertIn(b"sound", upload["bytes"])
        self.assertIsNone(upload["token"])
        self.assertNotIn("Python", upload["agent"])

    def test_a_lesson_names_its_files_by_field(self):
        for name in ("one.json", "two.json", "a.mp3"):
            (self.folder / name).unlink()
        lesson = {"title": "One", "mediaKind": "VIDEO", "mediaFile": "a.mp4", "posterFile": "a.jpg"}
        (self.folder / "one.json").write_text(json.dumps(lesson))
        (self.folder / "a.mp4").write_bytes(b"moving")
        (self.folder / "a.jpg").write_bytes(b"still")
        said, code = self.run_script("--type", "LESSON")
        self.assertFalse(code, said)
        data = self.app.packages["pack-1"]["body"]["items"][0]["data"]
        keys = {"mediaUploadKey": "tmp/0", "posterUploadKey": "tmp/1"}
        self.assertEqual(data, {"title": "One", "mediaKind": "VIDEO", **keys})
        kinds = [(one["request"]["type"], one["request"]["kind"]) for one in self.app.uploads]
        self.assertEqual(kinds, [("LESSON", "VIDEO"), ("LESSON", "POSTER")])

    def test_resend_with_audio_keeps_the_keys(self):
        self.run_script()
        saved = self.folder / send.KEPT
        kept = json.loads(saved.read_text())
        for one in kept.values():
            one["at"] = 0  # Older than any upload lives, but the package is there.
        saved.write_text(json.dumps(kept))
        said, code = self.run_script()
        self.assertFalse(code, said)
        self.assertEqual(len(self.app.uploads), 1)

    def test_old_keys_are_uploaded_again(self):
        self.run_script()
        saved = self.folder / send.KEPT
        kept = json.loads(saved.read_text())
        for one in kept.values():
            one["at"] = time.time() - 21 * 3600
        saved.write_text(json.dumps(kept))
        self.app.packages.clear()
        said, code = self.run_script()
        self.assertFalse(code, said)
        self.assertEqual(len(self.app.uploads), 2)

    def test_check_sends_nothing_to_packages(self):
        said, code = self.run_script("--check")
        self.assertFalse(code, said)
        self.assertEqual(len(self.app.checked), 1)
        self.assertEqual((self.app.packages, self.app.uploads), ({}, []))
        self.assertFalse((self.folder / send.KEPT).exists())

    def test_notes_go_with_their_item(self):
        path = self.folder / "notes.json"
        note = {"part": "READING_PASSAGE_1", "question": 7, "text": "Hard to read"}
        path.write_text(json.dumps({"two.json": [note], "one.json": []}))
        said, code = self.run_script("--notes", str(path))
        self.assertFalse(code, said)
        items = self.app.packages["pack-1"]["body"]["items"]
        self.assertEqual([i["ref"] for i in items], ["one.json", "two.json"])
        self.assertNotIn("notes", items[0])
        self.assertEqual(items[1]["notes"], [note])

    def test_notes_about_no_item_are_a_mistake(self):
        path = self.folder / "notes.json"
        path.write_text(json.dumps({"three.json": []}))
        said, _ = self.run_script("--notes", str(path))
        self.assertIn("three.json", said)
        self.assertFalse(self.app.packages)

    def test_never_prints_the_token(self):
        for run in ([], ["--check"]):
            self.assertNotIn(TOKEN, self.run_script(*run)[0])
        (self.folder / "two.json").write_text("{}")
        said, code = self.run_script()
        self.assertIn("SENDER_REF_USED", said)
        self.assertTrue(code)
        with mock.patch.dict(os.environ, {"BANDUP_URL": "http://127.0.0.1:1"}):
            said, code = self.run_script()
        self.assertTrue(code)
        self.assertNotIn(TOKEN, said)
        for headers in self.app.seen:
            self.assertEqual(headers["Authorization"], f"Bearer {TOKEN}")
            self.assertNotIn("Python", headers["User-Agent"])

    def test_sends_the_token_only_where_nobody_listens(self):
        with mock.patch.dict(os.environ, {"BANDUP_URL": "http://bandup.example"}):
            said, code = self.run_script()
        self.assertIn("https", said)
        self.assertTrue(code)

    def test_follows_no_redirect(self):
        self.app.moved = True
        said, code = self.run_script("--check")
        self.assertIn("302", said)
        self.assertEqual(len(self.app.seen), 1)

    def test_waits_for_the_limit(self):
        self.app.limited = 1
        with mock.patch("send.time.sleep") as sleep:
            said, code = self.run_script()
        self.assertFalse(code, said)
        sleep.assert_called_once_with(3)

    def test_says_which_item_was_refused(self):
        self.run_script()
        item = self.app.packages["pack-1"]["answer"]["items"][0]
        item.update(state="REJECTED", content=None, findings=[
            {"blocking": True, "code": "ANSWER", "part": "READING_PASSAGE_1", "group": 0, "question": 7, "text": None}
        ])
        said, code = self.run_script()
        self.assertIn("ANSWER READING_PASSAGE_1 câu 7", said)
        self.assertTrue(code)

    def test_files_stay_inside_the_folder(self):
        media = [{"kind": "AUDIO", "file": "../../etc/passwd"}]
        (self.folder / "one.json").write_text(json.dumps({"sections": [{"media": media}]}))
        said, code = self.run_script()
        self.assertTrue(code)
        self.assertEqual(self.app.uploads, [])


class Samples(unittest.TestCase):
    def test_forty_tests_that_are_the_same_every_time(self):
        first, again = samples.tests(), samples.tests()
        self.assertEqual(first, again)
        self.assertEqual(Counter(name.split("-")[0] for name in first), {"good": 31, "same": 7, "broken": 2})

    def test_only_the_same_ones_share_questions(self):
        seen = {}
        for name, test in sorted(samples.tests().items(), key=lambda one: one[0].startswith("same")):
            stems = [
                q["prompt"]["text"] for s in test["sections"] for g in s["groups"] for q in g["questions"]
            ]
            shared = [stem for stem in stems if stem in seen]
            if not name.startswith("broken"):
                self.assertEqual(bool(shared), name.startswith("same"), name)
            seen.update(dict.fromkeys(stems))

    def test_answers_are_among_the_options(self):
        for name, test in samples.tests().items():
            if name.startswith("broken"):
                continue
            for section in test["sections"]:
                for question in section["groups"][0]["questions"]:
                    options = {o["key"]: o["text"] for o in question["prompt"]["options"]}
                    self.assertEqual(len(set(options.values())), 4, name)
                    self.assertIn(question["answers"][0], options)


if __name__ == "__main__":
    unittest.main()
