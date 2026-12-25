# BAND-94: Kế hoạch

Thiết kế: [spec](../specs/2026-12-25-band-94-friends-design.md).

- [ ] `identity`: `IdentityApi.searchLearners`, `PageGuard`, trang công khai nhận người đọc
- [ ] `community`: V2, entity, luật quan hệ, bảy route, event
- [ ] Test `FriendsTest`: hai bên mời cùng lúc, mời và chặn cùng lúc, từ chối trong im lặng, tắt giữa chừng, 404 giống hệt nhau, giới hạn, event và `revision`
- [ ] Bruno 300 đến 307, `openapi.json`, `schema.d.ts`, tài liệu kiến trúc
- [ ] Frontend: đưa ảnh người học ra phần dùng chung, trang `/friends`, nút trên `/u/[handle]`. Test từng phần
- [ ] `mvnw verify`, lint, check-types, test, build, smoke, trình duyệt thật
