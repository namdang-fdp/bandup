# BAND-24 — Kế hoạch triển khai chấm bài Viết bằng AI

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Owner đã duyệt spec và yêu cầu làm luôn · 24/12/2026.** Làm thẳng trong một phiên, review cả nhánh một lần ở cuối.

**Goal:** Người học bấm chấm một bài Viết đã nộp và nhận điểm, nhận xét. Mỗi bài một lượt, AI lỗi thì trả lượt.

**Architecture:** ai-service có use case `writing-grading`. Backend có client dùng chung ở `infrastructure/ai`. `practice.scoring` giữ `ai_grading`, job và cách tính điểm, `practice.attempt` giữ route và điều kiện.

**Tech Stack:** Python 3.14, FastAPI, Pydantic. Java 25, Spring Boot 4, JPA, JobRunr, Spring Modulith. Không thêm thư viện.

**Spec:** [2026-12-24-band-24-ai-writing-grading-design.md](../specs/2026-12-24-band-24-ai-writing-grading-design.md)

## Global Constraints

- Theo [AGENTS.md](../../../AGENTS.md) và [backend/AGENTS.md](../../../backend/AGENTS.md). JPA, không native query. Không log bài viết, đề bài, nhận xét.
- Không gọi mạng trong transaction. Chỉ Foundry chấm. Không có điểm mặc định.
- Rubric R1–R4 đúng như spec. Trọng số, trung bình, làm tròn nằm ở `ScoringPolicy`. Mô tả mức điểm nằm ở prompt.
- API chỉ thêm trường cho phép trống. Không sửa `deploy/`, không mở bán gói.
- Trong plan, `P` là `backend/src/main/java/com/bandup/modules/practice`.

## Review Focus

- Bấm chấm cả hai bài gần như cùng lúc, hai job xong cùng lúc: đúng một dòng điểm kỹ năng Viết (Task 3).
- Người học đổi ngôn ngữ giải thích giữa hai lần thử: vẫn gửi đúng nội dung cũ (Task 3).
- Mới chấm một bài: Viết vẫn nằm trong `ungradedSkills` (Task 3).
- Lần chấm lỗi rồi bấm lại: màn hình thấy lần mới nhất (Task 3).
- Bài có ngoặc kép, xuống dòng, emoji, hoặc câu lệnh cho AI: tới AI nguyên vẹn trong phần dữ liệu (Task 1).

---

### Task 1: Use case chấm Viết trong ai-service

**Files:** Create `ai-service/src/bandup_ai/writing.py`, `ai-service/tests/test_writing.py`, `ai-service/tests/live_writing.py`. Modify `providers.py`, `operations.py`, `main.py`, `ai-service/README.md`.

**Interfaces, produces:**
- `POST /internal/v1/writing-gradings`, `input` = `{task, prompt, essay, language}`. `task` là `WRITING_LETTER`, `WRITING_ESSAY`, `WRITING_TASK1_GENERAL` hoặc `WRITING_TASK2`. `language` là `vi` hoặc `en`
- `result` = `{promptVersion, criteria: [{code, score, comment}], feedback: {summary, strengths[], corrections[{quote, replacement, explanation}], upgrade{quote, text, explanation} | null, phrases[{phrase, meaning}]}}`. `code` theo thứ tự `TASK`, `ORGANISATION`, `VOCABULARY`, `GRAMMAR`
- `Steps.llm(..., example: str | None = None)`: chữ mà provider giả trả về

- [ ] **Step 1: Test.** Chấm được bằng bản giả. Bài viết có câu lệnh chỉ nằm trong `user` dạng JSON, `system` giống hệt khi đổi bài. Điểm ngoài thang, sai bước, thiếu tiêu chí: 503, không có kết quả. Câu trích không có trong bài bị bỏ. Quá 10 lỗi hoặc 5 cụm từ thì cắt. Mã băm prompt khớp `PROMPT_VERSION`.
- [ ] **Step 2: Code.** 90 giây, 6.000 token, hạn cả use case 100 giây. Số từ do Python đếm rồi đưa cho AI.
- [ ] **Step 3:** `uv run ruff check . && uv run ruff format --check . && uv run mypy && uv run pytest`, PASS. Commit `feat(ai): grade a writing task`.

### Task 2: Client gọi ai-service trong backend

**Files:** Create `backend/src/main/java/com/bandup/infrastructure/ai/{AiServiceAdapter,AiServiceProperties,AiUnavailableException,AiRefusedException}.java`, test `AiServiceAdapterTest`, `AiServer`. Modify `application.yml`, `compose.yml`, `.env.example`.

**Interfaces, produces:**
- `boolean configured()`
- `<T> Answer<T> post(String path, UUID requestId, UUID userId, Object input, Class<T> type, Duration timeout)`, `Answer(String model, T result)`
- `AiUnavailableException`: thử lại được. `AiRefusedException`: dừng. Cả hai chỉ mang mã ngắn, không có cause

- [ ] **Step 1: Test** qua HTTP thật: khoá và nội dung gửi đúng, 401, 500, 503, timeout, không kết nối được là `AiUnavailable`. 400, 409, 410, 422 và 200 sai dạng là `AiRefused`. Thông báo lỗi không chứa nội dung trả về.
- [ ] **Step 2: Code, chạy test, PASS.** Commit `feat(ai): call the AI service from the backend`.

### Task 3: Yêu cầu chấm, job, điểm và lượt

**Files:**
- Create `backend/src/main/resources/db/migration/practice/V4__writing_grading.sql`; trong `P/scoring`: `entity/{AiGrading,WritingGrade,GradingCriterion,GradingFeedback}`, `enumType/GradingStatus`, `repository/AiGradingRepository`, `service/GradingService` và impl, `job/{WritingGradingJob,GradingTimeoutJob}`, `mapper/GradingMapper`, `dto/response/GradingResponse`; `P/event/{AiGradingRequestedEvent,AiGradingFinishedEvent}`, `P/event/listener/AiGradingListener`; `content/api/dto/WritingTask`; `bruno/practice/Grade writing.bru`
- Modify `ScoringPolicy` và hai bản con, `AttemptServiceImpl`, `AttemptController`, `AttemptResultResponse`, `AttemptMapper`, `AttemptError`, `ContentApi`, `IdentityApi`, `BaselineSchemaTest`, OpenAPI, kiểu frontend, `messages/{vi,en}.json`

**Interfaces, produces:**
- `ContentApi.writingTask(UUID testId, UUID questionId)` → `WritingTask(String type, String prompt, boolean hasImage)`
- `IdentityApi.explanationLocale(UUID userId)` → `vi` hoặc `en`, mặc định `vi`
- `GradingService`: `request(Attempt, Answer)`, `enqueue(UUID)`, `prepare(UUID)`, `succeed(UUID, String, WritingGrade)`, `fail(UUID, String)`, `latest(UUID attemptId)`

- [ ] **Step 1: Test** theo bảng nghiệm thu của spec và Review Focus. Test tính điểm là test đơn vị của policy.
- [ ] **Step 2: Migration và code.** Lưu `ai_grading` trước rồi mới `hold`, chung transaction, dưới khoá `attempt`.
- [ ] **Step 3: Hợp đồng.** Bruno, `OpenApiSpecTest -Dopenapi.write=true`, `bun run api:types`, câu lỗi vi và en.
- [ ] **Step 4:** `sh mvnw verify`, PASS. Commit `feat(practice): grade writing with AI`.

### Task 4: Kiểm thật và tài liệu

- [ ] **Step 1:** Chạy `live_writing.py` với Foundry thật: bài yếu, bài khá, bài lạc đề, bài cài lệnh. Ghi điểm, token, chi phí, thời gian vào spec.
- [ ] **Step 2:** Chạy backend và ai-service thật với nhau ở bản giả, đi hết luồng.
- [ ] **Step 3:** Sửa `target.md`, ADR-004, ADR-005, 006, 010, `modules.md` nếu cần, README ai-service.
- [ ] **Step 4:** Review cả nhánh, sửa, dọn container và image. Commit `docs(practice): record AI writing grading`.
