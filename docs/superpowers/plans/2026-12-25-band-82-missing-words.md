# BAND-82 — Kế hoạch triển khai "Biến ý thành câu"

**Goal:** Viết câu trộn tiếng Việt, AI điền chỗ bí, bấm lưu thì cụm từ vào bộ thẻ.

**Architecture:** ai-service có use case `idea-feedback`. Module `vocabulary` lưu bài, gọi AI trong job theo mẫu chấm Viết của BAND-24, lưu từ qua `DeckService`. Frontend có ba route dưới `/ideas`.

**Spec:** [2026-12-25-band-82-missing-words-design.md](../specs/2026-12-25-band-82-missing-words-design.md)

## Task 1: ai-service

- [x] `ideas.py`: khuôn vào ra, chỉ dẫn, cắt bài thành mảnh, câu trả lời giả lấy từ chính bài viết. Gắn vào `main.py`.
- [x] Test: `test_ideas.py`, thêm mẫu vào `SAMPLES`.

## Task 2: Database và bài viết

- [x] `V5__ideas.sql`, entity, repository, `IdeaLimitPolicy`, `VocabularyError`.
- [x] `IdeaService`, `IdeaSubmittedEvent`, `IdeaListener`, `IdeaFeedbackJob`, `IdeaTimeoutJob`.
- [x] Test: nộp tới lúc có phản hồi, gửi lại, hỏng, quá giờ, giới hạn, bấm nhiều lần, người khác.

## Task 3: Từ còn thiếu

- [x] Lưu thành thẻ, chọn bộ, danh sách gộp, nhận ra từ đã dùng lại.
- [x] Test: bấm lại, bộ đầy, bộ bị xoá, xoá thẻ, xoá cả bộ.
- [x] `IdeaController`, OpenAPI, Bruno 340 đến 344, `database.md`, `db/vocabulary.sql`, `BaselineSchemaTest`.

## Task 4: Màn hình

- [x] `api/ideas.ts`, `hooks/use-ideas.ts`, `utils/ideas.ts`, ba màn hình, ba route, nhóm khoá `ideas` ở vi và en.
- [x] Test Vitest, thêm `ideas` vào `tests/smoke.ts`.

## Task 5: Nghiệm thu

- [x] ruff, mypy, pytest. `mvnw verify`. `lint`, `check-types`, `test`, `build`, `test:smoke`. Việc nặng chạy qua `flock`.
- [x] Trình duyệt thật theo spec. Dọn container và file nháp.
