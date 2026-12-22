# ADR-007 — Ngôn ngữ giao diện theo hồ sơ

**Accepted**: hồ sơ là nguồn chuẩn (BAND-19), cookie và SSR (BAND-18) · 2026-12-21 · BAND-4

## Bối cảnh

Locale trong URL thuận tiện chia sẻ trang công khai nhưng tăng số route cho ứng dụng học có đăng nhập.

## Quyết định

**F1** — Giữ URL chung. SSR đọc cookie vi/en, mặc định vi. Sau đăng nhập lấy learner_profile.ui_locale làm chuẩn, đồng bộ cookie và render lại nếu khác. Dropdown đổi cookie cho khách, lưu thêm hồ sơ cho người đã đăng nhập. Báo lỗi nếu lưu thất bại. Xoá lựa chọn cá nhân trên máy dùng chung khi logout. Giữ explanation_locale độc lập. Dùng next-intl, dịch theo error.code với fallback chung.

**Đã duyệt ở BAND-19** — `learner_profile.ui_locale` là chuẩn và tách khỏi `explanation_locale`. API trả `null` khi user chưa chọn, lúc đó client giữ ngôn ngữ trong cookie và lưu lên hồ sơ. `PUT /api/v1/profile/ui-locale` là đường ghi duy nhất.

**Đã duyệt ở BAND-18** — Cookie `NEXT_LOCALE`. Server Next chỉ đọc cookie, không gọi Spring: server component không chuyển được cookie phiên gia hạn về trình duyệt. Trình duyệt lấy hồ sơ rồi đồng bộ cookie. Hồ sơ còn `null` thì chỉ lưu lựa chọn đã có trong cookie, không lưu giá trị mặc định. Người đã đăng nhập đổi ngôn ngữ thì lưu hồ sơ trước, thành công mới đổi cookie.

## Hệ quả và kiểm chứng

Không chia sẻ cache HTML cá nhân giữa hai locale. Test tải lại, đổi thiết bị, cookie lạ, thiếu khoá dịch và SSR không lệch hydration.
