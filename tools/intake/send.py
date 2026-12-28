#!/usr/bin/env python3
"""Gửi một thư mục JSON vào BandUp thành một lô. Không bao giờ đăng: người duyệt bấm đăng trên web.

Mỗi file JSON là một mục. Chạy lại với cùng --ref và cùng nội dung thì nhận lại lô cũ, không tạo trùng."""
import argparse
import hashlib
import json
import os
import pathlib
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid

KEPT = ".bandup-uploads.json"
# Cloudflare refuses Python's own name, in front of the app and of the storage.
AGENT = "bandup-intake/1"
# BandUp deletes an unused file after a day.
FRESH = 20 * 3600
TYPES = {
    ".mp3": "audio/mpeg",
    ".m4a": "audio/mp4",
    ".mp4": "video/mp4",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
}
# A lesson names its files by field, not in a list of files.
FIELDS = {
    "mediaFile": ("mediaUploadKey", lambda data: data.get("mediaKind")),
    "posterFile": ("posterUploadKey", lambda data: "POSTER"),
}


class Refused(Exception):
    """The app said no."""


class NoRedirect(urllib.request.HTTPRedirectHandler):
    """urllib would send the token along to the new address."""

    def redirect_request(self, *_):
        return None


def form(fields, name, content_type, data):
    """multipart/form-data, with the file last, as the storage wants it."""
    edge = uuid.uuid4().hex
    parts = [
        f'--{edge}\r\nContent-Disposition: form-data; name="{key}"\r\n\r\n{value}\r\n'.encode()
        for key, value in fields.items()
    ]
    parts.append(
        f'--{edge}\r\nContent-Disposition: form-data; name="file"; filename="{name}"\r\n'
        f"Content-Type: {content_type}\r\n\r\n".encode()
    )
    return b"".join([*parts, data, f"\r\n--{edge}--\r\n".encode()]), edge


def problem(text, header=None):
    """What a refusal says and the seconds to wait. A proxy may answer HTML."""
    try:
        error = json.loads(text)["error"]
        details = error.get("details") or {}
        said = " ".join([error["code"], json.dumps(details, ensure_ascii=False)[:500] if details else ""])
        wait = details.get("retryAfterSeconds") or header or 0
    except (ValueError, KeyError, TypeError, AttributeError):
        said, wait = text[:200].decode(errors="replace"), header or 0
    return said.strip(), int(wait) if str(wait).isdigit() else 0


class BandUp:
    def __init__(self, url, token):
        address = urllib.parse.urlsplit(url)
        if address.scheme != "https" and address.hostname not in ("localhost", "127.0.0.1"):
            sys.exit("BANDUP_URL phải là https, vì token đi kèm mỗi lần gọi.")
        self.url, self.token = url.rstrip("/"), token
        self.opener = urllib.request.build_opener(NoRedirect)

    def call(self, method, path, body=None):
        headers = {
            "Authorization": f"Bearer {self.token}",
            "Content-Type": "application/json",
            "User-Agent": AGENT,
        }
        data = None if body is None else json.dumps(body).encode()
        while True:
            request = urllib.request.Request(f"{self.url}/api/v1/intake{path}", data, headers, method=method)
            try:
                with self.opener.open(request, timeout=120) as answer:
                    return json.load(answer)["data"]
            except urllib.error.HTTPError as error:
                said, wait = problem(error.read(), error.headers.get("Retry-After"))
                # Longer than this is the limit of a day.
                if error.code == 429 and 0 < wait <= 120:
                    print(f"  bị giới hạn tốc độ, chờ {wait} giây")
                    time.sleep(wait)
                    continue
                raise Refused(f"{error.code} {said}") from None

    def upload(self, item_type, kind, path):
        content_type = TYPES[path.suffix.lower()]
        ticket = self.call("POST", "/uploads", {"type": item_type, "kind": kind, "contentType": content_type})
        body, edge = form(ticket["fields"], "file", content_type, path.read_bytes())
        request = urllib.request.Request(
            ticket["url"],
            body,
            {"Content-Type": f"multipart/form-data; boundary={edge}", "User-Agent": AGENT},
        )
        with urllib.request.urlopen(request, timeout=300) as answer:
            answer.read()
        return ticket["key"]


class Files:
    """Turns "file" into "uploadKey". The keys are kept, because a package sent again must be the same."""

    def __init__(self, app, folder, item_type, known):
        self.app, self.folder, self.item_type, self.known = app, folder.resolve(), item_type, known
        self.saved = folder / KEPT
        self.keys = json.loads(self.saved.read_text()) if self.saved.exists() else {}

    def find(self, name):
        path = (self.folder / name).resolve()
        if not path.is_relative_to(self.folder) or not path.is_file():
            sys.exit(f"Không có file {name} trong thư mục.")
        if path.suffix.lower() not in TYPES:
            sys.exit(f"{name}: chỉ nhận {' '.join(TYPES)}")
        return path

    def key(self, kind, name):
        path = self.find(name)
        # Another BandUp, or another use of the file, needs its own upload.
        place = f"{self.app.url} {self.item_type} {kind} ".encode()
        print_ = hashlib.sha256(place + path.read_bytes()).hexdigest()
        kept = self.keys.get(print_)
        if not kept or not self.known and time.time() - kept["at"] > FRESH:
            print(f"  tải lên {name}")
            kept = {"key": self.app.upload(self.item_type, kind, path), "at": time.time()}
            self.keys[print_] = kept
            self.saved.write_text(json.dumps(self.keys, indent=2))
        return kept["key"]

    def replace(self, data, key):
        if isinstance(data, list):
            return [self.replace(one, key) for one in data]
        if not isinstance(data, dict):
            return data
        if isinstance(data.get("file"), str):
            rest = {name: value for name, value in data.items() if name != "file"}
            return {**rest, "uploadKey": key(data.get("kind"), data["file"])}
        replaced = {}
        for name, value in data.items():
            if name in FIELDS and isinstance(value, str):
                field, kind = FIELDS[name]
                replaced[field] = key(kind(data), value)
            else:
                replaced[name] = self.replace(value, key)
        return replaced


def say(ref, state, findings):
    print(f"{ref}: {state}")
    for one in findings:
        where = [one["part"]]
        if one["question"] is not None:
            where.append(f"câu {one['question']}")
        elif one["group"] is not None:
            where.append(f"nhóm {one['group'] + 1}")
        words = [one["code"], *where, one["text"]]
        print(f"  {'lỗi' if one['blocking'] else 'lưu ý'}: {' '.join(word for word in words if word)}")


def read(folder, notes=None):
    items = {}
    for path in sorted(folder.glob("*.json")):
        if path.name.startswith(".") or notes and path.resolve() == notes.resolve():
            continue
        try:
            items[path.name] = json.loads(path.read_text())
        except ValueError as error:
            sys.exit(f"{path.name} không phải JSON: {error}")
    if not items:
        sys.exit("Thư mục không có file JSON nào.")
    return items


def read_notes(path, refs):
    """{"file.json": [{"text": "...", "part": "READING_PASSAGE_1", "question": 7}]}"""
    if not path:
        return {}
    try:
        notes = json.loads(path.read_text())
    except ValueError as error:
        sys.exit(f"{path} không phải JSON: {error}")
    if not isinstance(notes, dict):
        sys.exit(f"{path} phải là một object, mỗi khoá là tên một file.")
    unknown = sorted(set(notes) - set(refs))
    if unknown:
        sys.exit(f"{path} nói về mục không có trong thư mục: {', '.join(unknown)}")
    return {ref: some for ref, some in notes.items() if some}


def run(app, args):
    items = read(args.folder, args.notes)
    notes = read_notes(args.notes, items)
    query = urllib.parse.urlencode({"senderRef": args.ref})
    known = not args.check and bool(app.call("GET", f"/packages?{query}"))
    files = Files(app, args.folder, args.type, known)
    # A check looks at no file, so nothing is uploaded for it.
    key = (lambda kind, name: f"check/{files.find(name).name}") if args.check else files.key
    body = {
        "type": args.type,
        "title": args.title,
        "senderRef": args.ref,
        "submit": args.submit,
        "items": [
            # Without notes the field stays away, so a package from before it existed is still the same.
            {"ref": ref, "data": files.replace(data, key)} | ({"notes": notes[ref]} if ref in notes else {})
            for ref, data in items.items()
        ],
    }
    if args.source:
        body["source"] = {"kind": args.source, "name": args.source_name}
        if args.source_url:
            body["source"]["url"] = args.source_url
    if args.check:
        results = app.call("POST", "/check", body)["items"]
        for one in results:
            say(one["ref"], "nhận" if one["accepted"] else "KHÔNG nhận", one["findings"])
        refused = sum(not one["accepted"] for one in results)
        print(f"{len(results) - refused} mục được nhận, {refused} mục không. Chưa gửi gì.")
        return refused
    sent = app.call("POST", "/packages", body)
    page = f"{app.url}/my/packages/{sent['id']}"
    print(f"Đã gửi {len(items)} mục: {page}")
    for _ in range(300):
        if not sent["processing"]:
            break
        time.sleep(2)
        sent = app.call("GET", f"/packages/{sent['id']}")
    else:
        sys.exit("BandUp vẫn đang xử lý. Xem tiếp ở link trên.")
    for one in sent["items"]:
        content = one["content"]
        state = "KHÔNG nhận" if one["state"] == "REJECTED" else content["state"] if content else "đã xoá"
        say(one["ref"], state, one["findings"])
    refused = sum(one["state"] == "REJECTED" for one in sent["items"])
    print(f"{len(sent['items']) - refused} mục được nhận, {refused} mục không. {page}")
    return refused


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=pathlib.Path)
    parser.add_argument("--title", required=True, help="tên lô, người duyệt sẽ thấy")
    parser.add_argument("--ref", required=True, help="mã của bạn cho lô này, mỗi lô một mã")
    parser.add_argument("--type", default="TEST")
    parser.add_argument("--source", choices=["OFFICIAL_SAMPLE", "BOOK", "COMMUNITY", "AI_GENERATED", "CRAWLED"])
    parser.add_argument("--source-name", help="tên sách, trang web hoặc công cụ")
    parser.add_argument("--source-url")
    parser.add_argument("--notes", type=pathlib.Path, help="file JSON ghi chỗ không chắc của từng mục")
    parser.add_argument("--submit", action="store_true", help="xin duyệt luôn; không có thì chỉ là bản nháp của bạn")
    parser.add_argument("--check", action="store_true", help="chỉ hỏi BandUp có nhận không, không gửi")
    args = parser.parse_args(argv)
    if bool(args.source) != bool(args.source_name) or args.source_url and not args.source:
        parser.error("--source và --source-name đi cùng nhau")
    if not args.folder.is_dir():
        parser.error(f"không có thư mục {args.folder}")
    if args.notes and not args.notes.is_file():
        parser.error(f"không có file {args.notes}")
    url, token = os.environ.get("BANDUP_URL"), os.environ.get("BANDUP_TOKEN")
    if not url or not token:
        sys.exit("Cần BANDUP_URL và BANDUP_TOKEN trong môi trường. Tạo token ở /account/tokens.")
    try:
        refused = run(BandUp(url, token), args)
    except Refused as error:
        sys.exit(f"BandUp từ chối: {error}")
    except urllib.error.HTTPError as error:
        sys.exit(f"Kho file từ chối: {error.code}")
    except OSError as error:
        sys.exit(f"Không gọi được: {error}")
    sys.exit(1 if refused else 0)


if __name__ == "__main__":
    main()
