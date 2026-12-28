#!/usr/bin/env python3
"""Nạp bài VOA trong lessons.json thành bản nháp ở /admin/lessons. Không bao giờ đăng bài.

Lời đi kèm trong lessons.json. Chỉ bài không có lời mới xin máy nháp. Chạy lại được: bài đã có link
gốc thì không tạo lại."""
import argparse
import http.cookiejar
import json
import os
import pathlib
import sys
import time
import urllib.error
import urllib.request
import uuid

LIST = pathlib.Path(__file__).with_name("lessons.json")
SOURCE = "VOA Learning English"
# Cloudflare refuses Python's own name, in front of the app and of the storage.
AGENT = "bandup-voa/1"
TOPICS = {"IDIOM", "DAILY_LIFE", "FILM", "SCIENCE", "GRAMMAR"}
LEVELS = {"A2", "B1", "B2", "C1"}
FIELDS = {"title", "topic", "level", "burnedInCaptions", "sourceUrl", "videoUrl", "posterUrl", "transcript"}


class Refused(Exception):
    """The app said no."""


def check(lessons):
    """Ends the run before anything is sent when the list is wrong."""
    for one in lessons:
        assert set(one) == FIELDS, f"sai trường: {one}"
        assert one["title"].strip() == one["title"] and 0 < len(one["title"]) <= 200, one
        assert one["topic"] in TOPICS and one["level"] in LEVELS, one
        assert isinstance(one["burnedInCaptions"], bool), one
        assert one["sourceUrl"].startswith("https://learningenglish.voanews.com/a/"), one
        assert one["videoUrl"].startswith("https://voa-video-ns.akamaized.net/"), one
        assert one["posterUrl"].startswith("https://gdb.voanews.com/"), one
        assert len(one["transcript"]) <= 20_000, one
    for field in ("title", "sourceUrl", "videoUrl"):
        assert len({one[field] for one in lessons}) == len(lessons), f"trùng {field}"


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
    """The code of a refusal and the seconds to wait. Spring answers {error: {code, details}}, the
    auth gateway {error: "CODE"}, Better Auth {code}, a proxy may answer HTML."""
    try:
        body = json.loads(text)
    except ValueError:
        return text[:200].decode(errors="replace"), 0
    error = body.get("error") or body
    if isinstance(error, str):
        error = {"code": error}
    wait = (error.get("details") or {}).get("retryAfterSeconds") or header or 0
    return error.get("code"), int(wait) if str(wait).isdigit() else 0


def download(url):
    # The site refuses Python's own name.
    request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(request, timeout=120) as answer:
        return answer.read()


class BandUp:
    def __init__(self, url):
        self.url = url.rstrip("/")
        self.jar = http.cookiejar.CookieJar()
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.jar))

    def call(self, method, path, body=None):
        headers = {"Origin": self.url, "Content-Type": "application/json", "User-Agent": AGENT}
        # Spring may change this cookie with any answer.
        xsrf = next((one.value for one in self.jar if one.name == "XSRF-TOKEN"), None)
        if xsrf:
            headers["X-XSRF-TOKEN"] = xsrf
        data = None if body is None else json.dumps(body).encode()
        while True:
            request = urllib.request.Request(self.url + path, data, headers, method=method)
            try:
                with self.opener.open(request, timeout=120) as answer:
                    return json.load(answer)
            except urllib.error.HTTPError as error:
                code, wait = problem(error.read(), error.headers.get("Retry-After"))
                # Longer than this is the limit of a day.
                if error.code == 429 and 0 < wait <= 120:
                    print(f"  bị giới hạn tốc độ, chờ {wait} giây")
                    time.sleep(wait)
                    continue
                raise Refused(f"{error.code} {code}") from None

    def api(self, method, path, body=None):
        return self.call(method, "/api/v1" + path, body)

    def sign_in(self, email, password):
        answer = self.call("POST", "/api/auth/sign-in/email", {"email": email, "password": password})
        if answer.get("twoFactorRedirect"):
            sys.exit("Tài khoản này bật xác thực hai bước. Dùng một tài khoản reviewer không bật.")
        me = self.api("GET", "/auth/me")["data"]
        if "content:review" not in me["permissions"]:
            sys.exit("Tài khoản này không có quyền content:review.")

    def lessons(self):
        """Every lesson in the app, in any status, by its original page."""
        found, page = {}, 0
        while True:
            answer = self.api("GET", f"/admin/lessons?page={page}&size=100")
            for one in answer["data"]:
                found.setdefault(one["sourceUrl"], one)
            page += 1
            if page * 100 >= answer["meta"]["total"]:
                return found

    def upload(self, kind, content_type, data):
        ticket = self.api("POST", "/admin/lessons/uploads", {"kind": kind, "contentType": content_type})["data"]
        body, edge = form(ticket["fields"], "file", content_type, data)
        request = urllib.request.Request(
            ticket["url"],
            body,
            {"Content-Type": f"multipart/form-data; boundary={edge}", "User-Agent": AGENT},
        )
        with urllib.request.urlopen(request, timeout=300) as answer:
            answer.read()
        return ticket["key"]

    def create(self, one):
        video = self.upload("VIDEO", "video/mp4", download(one["videoUrl"]))
        poster = self.upload("POSTER", "image/jpeg", download(one["posterUrl"]))
        details = {key: one[key] for key in ("title", "topic", "level", "burnedInCaptions", "sourceUrl", "transcript")}
        return self.api("POST", "/admin/lessons", {
            **details, "sourceName": SOURCE, "mediaKind": "VIDEO",
            "mediaUploadKey": video, "posterUploadKey": poster,
        })["data"]

    def draft(self, lesson):
        """Asks for a transcript and waits, so that the machine hears one lesson at a time."""
        path = f"/admin/lessons/{lesson['id']}"
        if lesson["transcriptStatus"] != "DRAFTING":
            self.api("POST", path + "/transcript-draft")
        for _ in range(300):
            time.sleep(2)
            lesson = self.api("GET", path)["data"]
            if lesson["transcriptStatus"] != "DRAFTING":
                break
        return lesson


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--limit", type=int, help="chỉ lấy chừng này bài đầu danh sách")
    parser.add_argument("--check", action="store_true", help="chỉ kiểm danh sách")
    options = parser.parse_args()
    lessons = json.loads(LIST.read_text())
    check(lessons)
    if options.check:
        return print(f"Danh sách đúng: {len(lessons)} bài.")

    try:
        app = BandUp(os.environ["BANDUP_URL"])
        email, password = os.environ["BANDUP_EMAIL"], os.environ["BANDUP_PASSWORD"]
    except KeyError as missing:
        sys.exit(f"Thiếu biến môi trường {missing}.")
    app.sign_in(email, password)
    there = app.lessons()
    failed = 0
    for one in lessons[: options.limit]:
        print(one["title"])
        try:
            lesson = there.get(one["sourceUrl"])
            print("  đã có" if lesson else "  tải và tạo bài")
            lesson = lesson or app.create(one)
            if lesson["status"] == "PUBLISHED" or lesson["transcript"].strip():
                continue
            lesson = app.draft(lesson)
            if not lesson["transcript"].strip():
                failed += 1
                print(f"  chưa có lời nháp ({lesson['transcriptStatus']})")
        except (Refused, OSError) as error:
            failed += 1
            print(f"  lỗi: {error}")
    if failed:
        sys.exit(f"{failed} bài chưa xong. Chạy lại lệnh này để làm tiếp.")
    print("Xong. Mở /admin/lessons để kiểm lời rồi tự đăng.")


if __name__ == "__main__":
    main()
