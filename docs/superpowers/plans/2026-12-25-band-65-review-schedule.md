# BAND-65 — Kế hoạch triển khai lịch ôn từ

**Goal:** Từ đến hạn quay lại đúng ngày, ở cả hai chiều, tính cả lịch sử ôn đã có.

**Architecture:** Một hàm thuần `SchedulePolicy.next` tính lịch. `DeckServiceImpl.review` gọi nó cho câu mới, `ReviewServiceImpl.rebuild` gọi nó cho lịch sử. Frontend thêm trang `/review` và hai màn ôn, dùng lại thẻ, ô gõ và hàng chờ của BAND-64.

**Spec:** [2026-12-25-band-65-review-schedule-design.md](../specs/2026-12-25-band-65-review-schedule-design.md)

## Task 1: Hàm tính lịch

- [ ] `policy/Schedule.java`, `policy/SchedulePolicy.java`: FSRS-6, làm tròn 4 chữ số mỗi bước, không ngẫu nhiên.
- [ ] `policy/DailyLimitPolicy.java`: ranh giới ngày theo múi giờ, mức 100 và 10.
- [ ] Test: số đối chiếu từ py-fsrs, giãn ra và gần lại, trắc nghiệm chậm hơn gõ, đồng hồ lùi, 12 giờ, nửa đêm, dồn từ.

## Task 2: Ghi lịch và tính lại lịch sử

- [ ] `V4__review_schedule.sql`, entity, `ReviewStateRepository`, `ReviewService.rebuild`.
- [ ] `DeckServiceImpl.review` dùng `SchedulePolicy`, ghi dự đoán vào `review_log`.
- [ ] Test: log cũ tính lại ra đúng lịch, chạy lại không đổi, gói muộn, câu trùng, hai chiều độc lập.

## Task 3: API đọc

- [ ] `ReviewController`: `/reviews/today`, `/reviews/due`, `/reviews/words`. DTO, OpenAPI, Bruno 240 đến 242.
- [ ] Test: đếm và giới hạn, thứ tự, lọc và tìm, người khác và ẩn danh.

## Task 4: Màn hình

- [ ] `utils/text.ts`: gần đúng. `useRound` nhận sẵn danh sách thẻ. `StudyFrame` nhận đường thoát.
- [ ] `review-page.tsx`, `review-round.tsx`, ba route, nhóm khoá `wordReview` ở vi và en.
- [ ] Test Vitest, thêm `review` vào `tests/smoke.ts`.

## Task 5: Nghiệm thu

- [ ] `mvnw verify`, `lint`, `check-types`, `test`, `build`, `test:smoke`. Việc nặng chạy qua `flock`.
- [ ] Trình duyệt thật theo spec. Dọn container và file nháp.
