# BAND-93 — Kế hoạch triển khai XP, huy hiệu, kỷ lục

**Goal:** Trang `/achievements` cho thấy XP, huy hiệu và kỷ lục, đúng cả khi sự kiện đến trùng, muộn hay cùng lúc.

**Architecture:** `ActivityServiceImpl.record` ghi thêm `xp_item`, tính lại XP của ngày và tổng, rồi gọi `AchievementService.award`. `XpPolicy` và `Badge` giữ mọi con số. `GET /achievements` đọc lại từ bảng ngày.

**Spec:** [2026-12-25-band-93-xp-badges-design.md](../specs/2026-12-25-band-93-xp-badges-design.md)

## Task 1: XP theo ngày

- [ ] `V3__xp_badges.sql`, `XpItem`, `XpTotal`, `XpPolicy`, `BaselineSchemaTest`.
- [ ] `Piece` mang mã và XP của thứ đã học. `record` khoá `xp_total` trước, rồi tới từng ngày.
- [ ] Test: một thẻ một lần mỗi ngày, làm lại đề, trần, trùng, đảo thứ tự, cùng lúc, nửa đêm, đổi múi giờ.

## Task 2: Huy hiệu, kỷ lục và API

- [ ] `Badge`, `LearnerBadge`, `RecordPolicy`, `AchievementService`, `AchievementController`.
- [ ] Test: đạt đúng mốc, không bị thu lại, hai ngày cùng lúc, kỷ lục, người khác và ẩn danh.
- [ ] OpenAPI, `schema.d.ts`, Bruno 280, tài liệu database và modules.

## Task 3: Màn hình

- [ ] `achievements.tsx`, hook, route, nhóm khoá `achievements` ở vi và en, test Vitest, `tests/smoke.ts`, README.

## Task 4: Nghiệm thu

- [ ] `mvnw verify`, `lint`, `check-types`, `test`, `build`, `test:smoke`. Việc nặng chạy qua `flock`.
- [ ] Trình duyệt thật: vi và en, bàn phím, 390 px, tài khoản mới và có dữ liệu. Dọn container.
