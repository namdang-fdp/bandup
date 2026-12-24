# BAND-80 — Kế hoạch triển khai màn hình chấm bài Viết

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Owner đã duyệt spec, theo cả ba đề xuất · 24/12/2026.** Làm thẳng trong một phiên.

**Goal:** Người học bấm chấm từng bài Viết và đọc điểm, nhận xét ngay trên bài của mình.

**Architecture:** Backend thêm `gradingRefusal` vào kết quả, dùng chung hàm kiểm với `POST …/grading`. Frontend đọc mọi trạng thái từ `result` và `billing/me`, hỏi lại khi có bài `QUEUED`. Đánh dấu bài viết là hàm thuần.

**Tech Stack:** Java 25, Spring Boot 4, MapStruct. Next.js 16, TanStack Query, next-intl, Vitest. Không thêm thư viện, không file CSS mới, không migration.

**Spec:** [2026-12-24-band-80-writing-grading-screens-design.md](../specs/2026-12-24-band-80-writing-grading-screens-design.md)

## Global Constraints

- Chữ AI và bài viết chỉ hiện bằng văn bản của React. Mọi câu chữ có trong `vi.json` và `en.json`, trong khối `practice.grading`.
- Hỏi lại: 3 giây trong phút đầu, 15 giây tới phút 10, sau đó 60 giây.
- Không gọi AI thật. Không tạo đơn thanh toán.
- Commit backend qua `spotless:apply`. Commit frontend qua `lint`, `check-types`, `test`.

`P` là `frontend/src/features/practice`, `U` là `frontend/tests/unit/features/practice`.

## Review Focus

- Bài thứ hai hỏng khi đã hết lượt: lượt trả lại sau một nhịp, trang phải tải lại số lượt để hiện nút (Task 2).
- Mất mạng lúc bấm: không treo nút, không tự gửi lại khi có mạng (Task 2).
- Bài trước đó đã chấm nhưng AI đang tắt: vẫn đọc được nhận xét (Task 2).
- Đoạn trích lặp lại hoặc đè nhau: không mất hay nhân đôi chữ của bài (Task 3).
- Trạng thái lạ từ BAND-81: không trắng trang (Task 2).

### Task 1: `gradingRefusal`

**Files:** Create `scoring/enumType/GradingRefusal.java`. Modify `GradingService`, `GradingServiceImpl`, `AttemptResultResponse`, `AttemptMapper`, `AttemptServiceImpl`, `openapi.json`, `schema.d.ts`. Test `WritingGradingTest`, `GradingOffTest`.

**Produces:** `GradingService.refusals(Attempt): Map<UUID, GradingRefusal>`, trường `gradingRefusal` trong `AttemptResultQuestion`.

- [ ] Test: bài trống, Academic Task 1 và AI tắt có đúng lý do trong kết quả; bài chấm được là null. AI tắt được báo trước các lý do khác.
- [ ] Code, tạo lại hợp đồng, chạy test practice. Commit.

### Task 2: Chấm và chờ

**Files:** Create `frontend/src/lib/billing/use-my-plan.ts`, `P/utils/gradings.ts`, `P/hooks/use-grading.ts`, `P/components/essay-grading.tsx`. Modify `P/api/attempts.ts`, `P/hooks/use-attempts.ts`, `P/utils/marks.ts`, `P/components/{submitted,attempt-result,attempt-review,answer-review,attempt-scores,question-bar}.tsx`, `use-error-message.ts`, `messages/*.json`. Test `U/essay-grading.test.tsx`, `U/marks.test.ts`, các test đang có.

**Produces:** `pollAfter(result, now): number | false`, `<EssayGrading>`, `<GradingUses>`.

- [ ] Test từng dòng bảng thông báo trong spec, nhịp hỏi lại, rời trang, mất mạng, bấm hai lần, điểm Viết không bị đếm là "câu".
- [ ] Code, chạy test. Commit.

### Task 3: Nhận xét ngay trên bài

**Files:** Create `P/utils/essay-marks.ts`, `P/components/essay-feedback.tsx`. Modify `P/components/{paper-section,attempt-review,answer-review}.tsx`. Test `U/essay-marks.test.ts`, `U/attempt-review.test.tsx`.

**Produces:** `markEssay(text, feedback): Piece[]`, ghép lại luôn bằng đúng bài gốc.

- [ ] Test: lặp, đè, xuống dòng, không thấy, trùng đoạn viết lại; HTML trong chữ AI không chạy; bấm số đi và về.
- [ ] Code, chạy test. Commit.

### Task 4: Chạy thật và tài liệu

- [ ] Dựng stack cổng 380xx với AI giả. Chấm thật trên Chrome ở 1440 và 360 px, hai tab, ngắt mạng, chỉ bàn phím, vi và en. Lưu ảnh vào `design/evidence/band-80`.
- [ ] Sửa `frontend/README.md`, `design/coverage.md`. Chạy đủ kiểm tra, review cả nhánh, mở PR.
