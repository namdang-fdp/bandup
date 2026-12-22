# Đối chiếu màn hình BAND-36 với design

BAND-38 · 2026-12-22 · Owner đã duyệt 9 nhóm màn và menu trong [spec BAND-36](../docs/superpowers/specs/2026-12-22-band-36-identity-screens-design.md). Cột còn thiếu mô tả nguồn design ban đầu. Đọc từ nội dung file `.dc.html`, chưa so từng màn bằng ảnh.

Owner chốt (2026-12-22): phần chưa có design thì agent tự dựng theo [design system](system/README.md). Đăng nhập chỉ có Google và Facebook, bỏ Microsoft.

| # | Màn hình | Design | Còn thiếu |
|---|---|---|---|
| 1 | Đăng ký | Một phần: [Onboarding](screens/Onboarding.dc.html) (bước 2), [OnboardingHabit](screens/OnboardingHabit.dc.html) (bước 3) | Bước 1 · Tài khoản: email, mật khẩu, OAuth |
| 2 | Chờ và kết quả xác minh email | Không có | Toàn bộ: chờ thư, gửi lại, thành công, link hết hạn |
| 3 | Đăng nhập email và OAuth | [Login](screens/Login.dc.html) | Lỗi sai mật khẩu, chưa xác minh email |
| 4 | Nhập mã 2FA hoặc mã dự phòng | Không có | Toàn bộ |
| 5 | Quên mật khẩu | [ResetPassword](screens/ResetPassword.dc.html), có trạng thái đã gửi | Lỗi gửi |
| 6 | Đặt lại mật khẩu | [ResetPassword](screens/ResetPassword.dc.html) | Link sai hoặc hết hạn, hoàn tất |
| 7 | Hồ sơ học | Một phần: [Account](screens/Account.dc.html) | Sửa tên hiển thị, chọn kỳ thi IELTS/VSTEP, múi giờ. API hồ sơ có cả ba |
| 8 | Bảo mật tài khoản | Một phần: khối Bảo mật trong [Account](screens/Account.dc.html) | Form đổi mật khẩu, đổi email, bật 2FA (QR, mã dự phòng), liên kết OAuth, danh sách phiên |
| 9 | Admin: user và role | [AdminUsers](screens/AdminUsers.dc.html) | Thêm phân trang. Hoãn tìm kiếm tới khi có API |
| + | Menu tài khoản | Một phần: đăng xuất và ngôn ngữ nằm trong [Account](screens/Account.dc.html) | Menu mở từ [Sidebar](screens/Sidebar.dc.html) |

## Thiếu ở mọi màn trên

- **Trạng thái:** đang tải, rỗng, lỗi mạng, 401, 403, 429 và 503.
- **Tiếng Anh:** các màn chỉ có bản tiếng Việt. Ô chọn ngôn ngữ có trong Login và Account, chữ tiếng Anh cần viết khi làm i18n.

## Design lệch với hệ thống hiện tại

- AdminUsers sửa cả gói PRO, phần này thuộc billing (BAND-23), chưa có API.
- Mục tiêu mỗi ngày và nhắc học trong Account chưa có trong API hồ sơ.

## Bản xem thử BAND-36

Chạy `(cd frontend && bun run dev -p 33605)`, mở [Đăng nhập](http://localhost:33605/auth/login). Dùng thanh trên cùng để chọn màn, đổi vi/en hoặc thử trạng thái đang tải và lỗi. Chỉ nhập dữ liệu mẫu. Các thao tác diễn ra trong bộ nhớ và mất khi tải lại. Bản production trả 404 cho các trang này đến khi hoàn thành tích hợp.

- [Đăng nhập trên desktop](evidence/band-36/login.png) theo Login.
- [Xác thực hai bước trên điện thoại](evidence/band-36/two-factor.png) tự dựng từ token và InputOTP.

Ảnh chụp bằng Chromium đã ẩn nút công cụ Next.js. Phần nối API và tiêu chí nghiệm thu qua proxy nằm trong [kế hoạch BAND-36](../docs/superpowers/plans/2026-12-22-band-36-identity-screens.md).
