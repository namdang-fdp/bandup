# BAND-92: Kế hoạch

Thiết kế: [spec](../specs/2026-12-25-band-92-public-page-design.md). Mỗi bước là một commit.

- [ ] Backend, trang công khai: V5, `HandlePolicy`, bốn route đọc, lưu, bật tắt, gỡ. Test `PublicPageTest`
- [ ] Backend, ảnh bìa: dùng chung code với ảnh đại diện. Test `AvatarTest`
- [ ] Backend, `IdentityApi.learnerCards`. Test `IdentityApiTest`
- [ ] Bruno 260 đến 266, `openapi.json`, `schema.d.ts`, tài liệu database
- [ ] Frontend: bìa và tiểu sử ở `/account`, thẻ trong Cài đặt, trang `/u/[handle]`. Test từng phần
- [ ] `mvnw verify`, lint, check-types, test, build, smoke, trình duyệt thật
