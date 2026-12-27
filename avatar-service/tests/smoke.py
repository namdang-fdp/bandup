"""Runs inside the container, next to the service: storage, one conversion and its answer."""

import json
import os
import subprocess
import sys
import threading
import time
import urllib.request
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

files: dict[str, bytes] = {}


class Storage(BaseHTTPRequestHandler):
    def do_GET(self) -> None:
        self.send_response(200)
        self.end_headers()
        self.wfile.write(files["source"])

    def do_PUT(self) -> None:
        files["target"] = self.rfile.read(int(self.headers["Content-Length"]))
        self.send_response(200)
        self.end_headers()

    def log_message(self, *_: object) -> None:
        pass


source = Path("/tmp/mannequin.glb")  # noqa: S108
subprocess.run(  # noqa: S603
    [sys.executable, "/tests/mannequin.py", str(source)], check=True, stdout=subprocess.DEVNULL
)
files["source"] = source.read_bytes()
storage = HTTPServer(("127.0.0.1", 9000), Storage)
threading.Thread(target=storage.serve_forever, daemon=True).start()

for _ in range(50):
    try:
        urllib.request.urlopen("http://127.0.0.1:8000/readyz", timeout=1)
        break
    except OSError:
        time.sleep(0.2)
order = {
    "id": "01890000-0000-7000-8000-000000000000",
    "name": "Smoke",
    "source": "http://127.0.0.1:9000/source",
    "target": "http://127.0.0.1:9000/target",
}
started = time.monotonic()
request = urllib.request.Request(
    "http://127.0.0.1:8000/internal/v1/conversions",
    json.dumps(order).encode(),
    {
        "Authorization": f"Bearer {os.environ['AI_SERVICE_KEY']}",
        "Content-Type": "application/json",
    },
)
with urllib.request.urlopen(request, timeout=180) as answer:  # noqa: S310
    data = json.load(answer)["data"]
assert data["bytes"] == len(files["target"]) > 1000
assert b"VRMC_vrm" in files["target"]
print(f"converted {len(files['source'])} bytes in {time.monotonic() - started:.1f} s")
