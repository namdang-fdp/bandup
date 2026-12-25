"""python3 -m unittest discover tools/voa-lessons"""
import json
import threading
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer
from unittest import mock

import load


class Refusals(unittest.TestCase):
    def test_list(self):
        lessons = json.loads(load.LIST.read_text())
        load.check(lessons)
        self.assertEqual(len(lessons), 40)

    def test_waits_for_the_limit_and_names_the_error(self):
        answers = [
            (429, {"success": False, "error": {"code": "RATE_LIMITED", "details": {"retryAfterSeconds": 7}}}),
            (200, {"data": "ok"}),
            (429, {"success": False, "error": {"code": "RATE_LIMITED", "details": {"retryAfterSeconds": 9000}}}),
            (503, {"success": False, "error": {"code": "DRAFTING_UNAVAILABLE"}}),
            (403, {"error": "FORBIDDEN"}),
        ]

        class Handler(BaseHTTPRequestHandler):
            def do_GET(self):
                status, body = answers.pop(0)
                self.send_response(status)
                self.end_headers()
                self.wfile.write(json.dumps(body).encode())

            def log_message(self, *_):
                pass

        server = HTTPServer(("127.0.0.1", 0), Handler)
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        app = load.BandUp(f"http://127.0.0.1:{server.server_port}")
        with mock.patch("load.time.sleep") as sleep, mock.patch("builtins.print"):
            self.assertEqual(app.api("GET", "/x"), {"data": "ok"})
            sleep.assert_called_once_with(7)
            for expected in ("429 RATE_LIMITED", "503 DRAFTING_UNAVAILABLE", "403 FORBIDDEN"):
                with self.assertRaisesRegex(load.Refused, expected):
                    app.api("GET", "/x")
            sleep.assert_called_once()

    def test_html_from_a_proxy(self):
        self.assertEqual(load.problem(b"<html>"), ("<html>", 0))


if __name__ == "__main__":
    unittest.main()
