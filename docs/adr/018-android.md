# ADR-018: App Android

Proposed · 2026-12-30 · BAND-140 · Owner đã duyệt [spec](../superpowers/specs/2026-12-30-band-140-android-app-design.md), ADR này chờ duyệt trong PR.

## Bối cảnh

Người học cần một app riêng, dùng chung tài khoản và dữ liệu với web. Máy chủ chỉ có một kiểu phiên: cookie, `Origin` và CSRF ([ADR-002](002-session.md)). App không được làm web thay đổi.

## Quyết định

**App là một client thứ hai của các API đang có.** Thư mục `mobile/` dùng Expo SDK 58, có `package.json` và `bun.lock` riêng. Không có API, bảng hay route nào chỉ dành cho app.

**App tự giữ cookie.** `src/lib/api/cookies.ts` đọc `Set-Cookie`, lưu trong kho được Android mã hoá và tự gắn `Cookie`, `Origin`, `X-XSRF-TOKEN`. Kho cookie của Android bị tắt. Cookie chỉ tới đúng địa chỉ máy chủ, và app không đi theo chuyển hướng. Auth và Spring không phải sửa.

**Ranh giới với web:** app chỉ nhập `frontend/messages/*.json` và những file tính toán có tên trong `mobile/shared-files.js`. Lint chặn mọi file khác, và một test bảo đảm các file đó không dùng React, DOM hay alias `@/` lúc chạy.

**Câu trả lời ôn thẻ nằm trên máy cho tới khi máy chủ nhận.** Mỗi câu có `answerId` riêng nên gửi lại không bị tính hai lần. Khoá lưu có mã người dùng, người đăng nhập sau không thấy và không gửi.

**Phòng nói dùng hai WebSocket của web.** `/api/v1/socket` giữ chỗ trong hàng chờ và nhận cookie như mọi lời gọi khác. `/ws/speaking` chỉ nhận vé dùng một lần, không nhận cookie. App tự đặt `Origin` cho cả hai, và module `mobile/modules/microphone` tắt việc đi theo chuyển hướng của WebSocket.

**Thư mục `android/` được sinh lúc build** và không commit. CI ký APK bằng khoá debug.

## Hệ quả và kiểm chứng

- Đổi cách đặt cookie, kiểm `Origin` hay CSRF ở `auth/` hoặc `backend/` có thể làm app cũ hết đăng nhập được. Người học không cập nhật app cùng lúc với máy chủ, nên API phải tương thích với bản app đã phát.
- Sửa một file dùng chung ở `frontend/` có thể làm hỏng app. Job `mobile` chỉ chạy khi `mobile/`, `frontend/messages/`, `backend/openapi.json` hoặc file workflow đổi, nên lỗi đó chỉ hiện ở lần chạy sau.
- Job `mobile-emulator` chạy app thật trên máy ảo với máy chủ giả trong `mobile/e2e/`. Máy chủ giả báo lỗi khi thiếu `Origin`, gửi cookie cũ, thiếu CSRF hoặc app đi theo chuyển hướng.
- App chưa có đăng nhập Google, thông báo đẩy và học khi mất mạng.
