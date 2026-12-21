# ADR-007 — Ngôn ngữ giao diện theo hồ sơ

Proposed · 2026-12-21 · BAND-4

## Bối cảnh

Locale trong URL thuận tiện chia sẻ trang công khai nhưng tăng số route cho ứng dụng học có đăng nhập.

## Quyết định

**F1** — Giữ URL chung. SSR đọc cookie vi/en, mặc định vi. Sau đăng nhập lấy learner_profile.ui_locale làm chuẩn, đồng bộ cookie và render lại nếu khác. Dropdown đổi cookie cho khách, lưu thêm hồ sơ cho người đã đăng nhập. Báo lỗi nếu lưu thất bại. Xoá lựa chọn cá nhân trên máy dùng chung khi logout. Giữ explanation_locale độc lập. Dùng next-intl, dịch theo error.code với fallback chung.

## Hệ quả và kiểm chứng

Không chia sẻ cache HTML cá nhân giữa hai locale. Test tải lại, đổi thiết bị, cookie lạ, thiếu khoá dịch và SSR không lệch hydration.
