# BAND-76 — Kế hoạch triển khai phòng nói

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Người học thi hoặc luyện Nói trọn một buổi với giám khảo 3D, rồi nghe lại và xem điểm.

**Architecture:** Spring dựng kịch bản, giữ lượt và kết quả. ai-service chạy máy phiên trong bộ nhớ qua WebSocket. avatar-service chạy Blender để chuyển avatar. Frontend tách phần nói chuyện với máy chủ khỏi phần vẽ 3D.

**Tech Stack:** FastAPI, Azure Speech SDK 1.53.2 · Spring Boot 4, Java 25, Redis, JobRunr · bpy 5.2.2, VRM add-on 4.10.2 · Next 16, three 0.188, @pixiv/three-vrm · bpy 5.3.1 để dựng phòng.

**Spec:** [thiết kế](../specs/2026-12-26-band-76-speaking-room-design.md) và [tiêu chí chấm](../specs/2026-12-26-band-76-speaking-rubric.md)

## Global Constraints

- Một PR vào `main` của `namdang-fdp/bandup`. Không đẩy upstream, không merge, không tag. Commit nhỏ, conventional, có `(BAND-76)`.
- GitHub viết tiếng Anh, `docs/` viết tiếng Việt. Giao diện đủ vi và en.
- Không khoá, giọng người thật, avatar hay chuyển động không rõ giấy phép trong repo.
- Vé 32 byte, sống 30 giây, dùng một lần. `join` trong 5 giây. Kiểm lại phiên mỗi 60 giây.
- Trần 900 giây, dùng thử 240 giây. Nối lại trong 60 giây. Audio PCM 16 kHz, 16 bit, mono.
- Migration `practice` V7–V9, `ai-service` 005. Bruno seq 490–529.
- JPA, không SQL thô trong Java. Không giữ transaction khi chờ mạng.
- Lời người nói chỉ đi qua `Untrusted`. Audio, chữ và vé không vào log.
- Không thêm công tắc.

## Review Focus

1. **Mất mạng đúng lúc đang nói.** Phần đã nói phải còn, và người học nói tiếp được trong thời gian còn lại. Test ở Task 3.
2. **Câu hỏi có Markdown, danh sách, ký tự lạ.** Giám khảo không được đọc dấu sao hay số thứ tự thành tiếng. Test ở Task 7.
3. **Người học không cho mic, hoặc rút mic giữa buổi.** Phải có lời báo và cách làm tiếp, không treo. Test ở Task 13.
4. **Buổi nói kết thúc khi Spring đang khởi động lại.** Câu trả lời không được mất, ai-service phải gửi lại. Test ở Task 3.
5. **Mở lại trang kết quả khi đang chấm, chấm lỗi, hoặc bản ghi đã hết hạn.** Mỗi trường hợp có lời riêng. Test ở Task 14.

---

## Phần A — ai-service

Gói mới `ai-service/src/bandup_ai/room/`. File `speaking.py` sẵn có là đọc audio cho đề Nghe, không đụng tới.

### Task 1: Nghe trực tiếp và đọc kèm khẩu hình

**Files:** `providers.py`, `azure_speech.py`, `operations.py`, `migrations/005_speaking_room.sql`, `tests/fake_azure.py`, `tests/test_azure_live.py`, `tests/test_azure_voice.py`

**Produces:**
- `Listening` (Protocol): `write(pcm: bytes) -> None`, `finish() -> tuple[Segment, ...]`, `cancel() -> None`
- `SpeechProvider.listen(heard: Callable[[str], None]) -> Listening`
- `SpeechProvider.voice(speech: SpeechText) -> Voiced`, `Voiced(audio: bytes, visemes: tuple[Viseme, ...], words: tuple[Cue, ...])`, `Viseme(id: int, offset_ms: int)`, `Cue(text: str, offset_ms: int, duration_ms: int)`
- `Steps.listen(step, stream, seconds)`, `Steps.voice(step, speech)`

- [ ] Test với Azure giả: ba khúc audio vào, hai câu ra, `heard` được gọi giữa chừng, `cancel` không để lại luồng.
- [ ] Test khẩu hình: hai viseme và hai từ, mốc đổi từ 100 ns sang ms. SDK lỗi thì trả audio qua REST, `visemes == ()`.
- [ ] Viết code, chạy `uv run pytest tests/test_azure_live.py tests/test_azure_voice.py`, commit từng phần.

### Task 2: Giao thức, kịch bản và nhận biết im lặng

**Files:** `room/protocol.py`, `room/script.py`, `room/voice.py`, test cùng tên

**Produces:**
- `ClientMessage` (union theo `type`), `parse(text: str) -> ClientMessage`, `audio(frame: bytes) -> tuple[int, bytes]`, `Close` (IntEnum 1000, 4000, 4001, 4003, 4004, 4009, 4011)
- `Plan`, `Part`, `Turn(kind, say, question_id, prepare_seconds, answer_seconds, follow_up)`
- `Silence(before=10.0, after=6.0, warning=3.0).feed(pcm) -> Literal["", "WARN", "SPEAKING", "OVER"]`

- [ ] Test: frame lạ, thiếu trường, thừa trường, audio lẻ byte đều bị từ chối. Tiếng ồn đều không tính là nói. Ngừng 5,9 giây chưa hết lượt, 6 giây thì hết.

### Task 3: Máy phiên

**Files:** `room/machine.py`, `room/backend.py`, `room/lobby.py`, `room/socket.py`, `room/follow_up.py`, `main.py`, `config.py`

**Consumes:** Task 1, 2. **Produces:** route `/ws/speaking`, `Backend.exchange/check/recording/answer/end`, `Lobby(rooms=1)`

- [ ] Test từng dòng trong bảng "Rớt mạng và đóng phòng" và bảng mã đóng của spec, với đồng hồ giả.
- [ ] Test Review Focus 1: rớt khi đã gửi 4 giây, vào lại, gửi thêm 3 giây, bản ghi dài 7 giây.
- [ ] Test Review Focus 4: `answer` trả 503 hai lần rồi 200, kết quả đủ và đúng thứ tự.
- [ ] Test luyện: hỏi thêm tối đa 2 câu mỗi lượt, 8 câu mỗi buổi. LLM lỗi thì sang câu tiếp.
- [ ] Test hai tab, phòng bận, vé sai, sai Origin, audio trước `join`.

### Task 4: Chấm Nói

**Files:** `speaking_grading.py`, `tests/attacks.py`, `tests/test_speaking_grading.py`

**Produces:** `POST /internal/v1/speaking-gradings`, vào `{exam, language, answers[]}`, ra `{promptVersion, criteria[], pronunciationNote, feedback, ignored[]}`. AI không trả điểm phát âm.

- [ ] Test khuôn, bước điểm, trích câu không có trong bài thì bỏ, đoạn chèn lệnh bị lọc và được trả lại.

## Phần B — Backend

### Task 5: Dữ liệu và phiên nội bộ

**Files:** `practice/V7..V9`, `speaking/entity/*`, `common/security/InternalKeyFilter.java`, `RedisHelper.take`, `auth/src/http/gateway.ts` (`POST /internal/session`)

- [ ] Test migration, test khoá nội bộ sai trả 401 và cookie người học không mở được route nội bộ.

### Task 6: Buổi nói, vé, billing

**Produces:** `SpeakingService.open(OpenSpeaking) -> SpeakingSessionResponse`, `RoomService.exchange/check/recording/answer/end`

- [ ] Test hai lần đổi vé cùng lúc, buổi người khác 404, giữ, trừ, trả lượt theo bảng của spec, gọi lặp vô hại.

### Task 7: Kịch bản VSTEP và IELTS

**Produces:** `SpeakingScriptPolicy.script(TestPaper, Set<String> parts, mode) -> RoomPlan`

- [ ] Test Review Focus 2: `**bold**`, danh sách, câu đánh số ở Phần 3 thành câu hỏi thảo luận, HTML bị bỏ.

### Task 8: Chấm, xoá bản ghi, dọn buổi quá giờ

**Produces:** `SpeakingGradingJob`, `PronunciationPolicy.score(accuracy, exam)`, `RecordingRetentionJob`, `SpeakingExpiryJob`

- [ ] Test các mốc của bảng phát âm, làm tròn, bài im lặng, bài dưới 30 từ.

### Task 9: Giám khảo và OpenAPI

**Produces:** `ExaminerService`, `AvatarServiceAdapter`, `ExaminerConversionJob`, Bruno 490–529, `openapi.json`

## Phần C — Avatar và phòng

### Task 10: avatar-service

**Files:** `avatar-service/` (Python 3.13), CI, `compose.yml`

**Produces:** `POST /internal/v1/conversions {source, target, name} -> {bytes, triangles}`

- [ ] Test file sai xương, file hỏng, quá lớn, quá giờ. Đo RAM và dung lượng trước, sau.

### Task 11: Phòng thi bằng code

**Files:** `tools/rooms/` (`builder.py`, `pipeline.py`, `rooms/exam/scene.py`), `frontend/public/speaking/exam/`

- [ ] `pipeline.py new|build|check`. GLB dưới 6 MB, dưới 120.000 tam giác, đủ mốc `Seat`, `DeskEdge`, `Candidate`, `Focus`.

## Phần D — Frontend

### Task 12: Giám khảo 3D

**Files:** `src/features/speaking/stage/` (không React), `components/stage.tsx`

**Produces:** `createExaminer(vrm)`, `Examiner.update(dt, Performance)`, `Performance {state, speaking, visemes, words, reduced}`

- [ ] Test tay chạm mặt bàn với hai vóc người, khuỷu không gập ngược, cử chỉ nối tiếp không giật (vận tốc góc liên tục).

### Task 13: Vào phòng và nói

**Files:** `room/connection.ts`, `room/microphone.ts`, `room/playback.ts`, `room/state.ts`, `components/setup.tsx`, `components/room.tsx`

- [ ] Test Review Focus 3 và nối lại. Phím: Space là "nói xong", Escape hỏi trước khi rời.

### Task 14: Kết quả, lịch sử, avatar, riêng tư

- [ ] Test Review Focus 5. `/privacy` và `/purchase-policy` khớp với bản mới.

## Phần E — Ghép và phát hành

### Task 15: Proxy, triển khai, tài liệu tích hợp

**Files:** `auth/Caddyfile`, `auth/provision.sql`, `deploy/README.md`, `deploy/propose-release.sh`, `docs/integration/speaking-room.md`, `docs/architecture/target.md`

### Task 16: Chạy trọn buổi, đo, mở PR

- [ ] Một buổi VSTEP và một buổi IELTS qua proxy với mic giả của Chrome. Ảnh, số đo, phần chưa kiểm vào PR.
