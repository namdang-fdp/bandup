# BAND-96: Kế hoạch triển khai giải đấu tuần

**Goal:** Trang `/league` có bảng giải đấu và bảng bạn bè, kết quả đúng khi chốt lại, chốt cùng lúc hoặc XP đến muộn.

**Architecture:** `XpPolicy` áp mức XP theo phút học. `LeaguePolicy` giữ mọi luật tuần, nhóm và lên xuống. `LeagueService` khoá tuần đang mở khi ghi, `LeagueJob` chốt tuần và xếp nhóm. `FriendshipListener` giữ bản sao danh sách bạn.

**Spec:** [2026-12-25-band-96-weekly-league-design.md](../specs/2026-12-25-band-96-weekly-league-design.md)

## Task 1: Siết XP theo thời gian học

- [x] `V4`: `activity.studied_at`. `ActivityPolicy.seconds`, `XpPolicy.day`, `ActivityServiceImpl`.
- [x] `AchievementsResponse.rules.minute` và dòng chữ ở `/achievements`.
- [x] Test: bốn dòng ví dụ trong spec, 100 câu trong một phút, trùng và đảo thứ tự.

## Task 2: Giải đấu ở backend

- [x] `V4`: `league_week`, `league_member`, `league_place`, `friend_pair`. `BaselineSchemaTest`.
- [x] `LeaguePolicy` và test đơn vị: biên tuần, chia nhóm, bằng điểm.
- [x] `FriendshipListener`, `LeagueService`, `LeagueJob`, `LeagueController`.
- [x] Test theo mục Nghiệm thu của spec.
- [x] OpenAPI, `schema.d.ts`, Bruno 360 đến 362, tài liệu database và modules.

## Task 3: Màn hình

- [x] `league.tsx`, hook, route, nhóm khoá `league` ở vi và en, test Vitest, `tests/smoke.ts`, README.

## Task 4: Nghiệm thu

- [x] `mvnw verify`, `lint`, `check-types`, `test`, `build`, `test:smoke`. Việc nặng chạy qua `flock`.
- [x] Trình duyệt thật: vi và en, bàn phím, 390 px, tài khoản mới và có dữ liệu. Dọn container.
