# Đối chiếu màn hình BAND-36 với design

BAND-38 · 2026-12-22 · Owner đã duyệt 9 nhóm màn và menu trong [spec BAND-36](../docs/superpowers/specs/2026-12-22-band-36-identity-screens-design.md). Cột còn thiếu mô tả nguồn design ban đầu. Đọc từ nội dung file `.dc.html`, chưa so từng màn bằng ảnh.

Owner chốt (2026-12-22): phần chưa có design thì agent tự dựng theo [design system](system/README.md). Đăng nhập chỉ có Google và Facebook, bỏ Microsoft. Cập nhật 23/12: thêm GitHub, danh sách lấy từ cấu hình của auth.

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

- **Trạng thái:** đang tải, rỗng, lỗi mạng, 401, 403, 429 và 503. Cập nhật 23/12: 404 dựng theo [NotFound](screens/NotFound.dc.html), trang lỗi và màn chờ tự dựng cùng kiểu.
- **Tiếng Anh:** các màn chỉ có bản tiếng Việt. Ô chọn ngôn ngữ có trong Login và Account, chữ tiếng Anh cần viết khi làm i18n.

## Design lệch với hệ thống hiện tại

- AdminUsers sửa cả gói PRO, phần này thuộc billing (BAND-23), chưa có API.
- Mục tiêu mỗi ngày và nhắc học trong Account chưa có trong API hồ sơ.

## Bản tích hợp BAND-36

Chạy theo [README frontend](../frontend/README.md), mở `/auth/login` qua proxy. Các trang dùng phiên thật, email thử gửi tới Mailpit. Bảng trên mô tả nguồn thiết kế ban đầu. Xem [kế hoạch nghiệm thu](../docs/superpowers/plans/2026-12-22-band-36-identity-screens.md).

Ảnh chụp Chromium qua proxy gồm [đăng nhập trên desktop](evidence/band-36/login.png) và [xác thực hai bước trên điện thoại](evidence/band-36/two-factor.png). Ảnh đã ẩn nút công cụ Next.js.

## Màn hình BAND-49

BAND-49 · 2026-12-23 · Chỗ lệch với design và lý do nằm trong [spec BAND-49](../docs/superpowers/specs/2026-12-23-band-49-test-authoring-ui-design.md).

| Màn hình | Ảnh chụp Chrome qua proxy |
|---|---|
| Đề của tôi | [list.png](evidence/band-49/list.png) |
| Soạn đề | [1440 px](evidence/band-49/editor.png), [360 px](evidence/band-49/editor-phone.png) |
| Duyệt đề | [review.png](evidence/band-49/review.png) |

## Màn hình BAND-52

BAND-52 · 2026-12-24 · Chỗ lệch với design và lý do nằm trong [spec BAND-52](../docs/superpowers/specs/2026-12-24-band-52-exam-screens-design.md).

| Màn hình | Ảnh chụp Chrome qua proxy |
|---|---|
| Luyện đề | [practice.png](evidence/band-52/practice.png) |
| Chọn phần | [start.png](evidence/band-52/start.png) |
| Làm bài Đọc | [1440 px](evidence/band-52/attempt.png), [360 px](evidence/band-52/attempt-phone.png) |
| Làm bài Nghe | [360 px](evidence/band-52/listening-phone.png) |
| Làm bài Viết | [writing.png](evidence/band-52/writing.png) |
| Kết quả | [result.png](evidence/band-52/result.png) |
| Xem lại | [review.png](evidence/band-52/review.png) |
| Lịch sử làm bài | [1440 px](evidence/band-52/history.png), [360 px](evidence/band-52/history-phone.png) |

## Màn hình BAND-51

BAND-51 · 2026-12-24 · Design không có màn chính sách, trang dựng theo [design system](system/README.md) ([spec BAND-51](../docs/superpowers/specs/2026-12-24-band-51-privacy-page-design.md)).

| Màn hình | Ảnh chụp Chrome từ bản build |
|---|---|
| Chính sách riêng tư | [1440 px](evidence/band-51/privacy.png), [360 px](evidence/band-51/privacy-phone.png) |
| Link ở đăng ký | [register.png](evidence/band-51/register.png) |

## Màn hình BAND-77

BAND-77 · 2026-12-24 · Chỗ lệch với design và lý do nằm trong mục "Nghe chép" của [spec BAND-52](../docs/superpowers/specs/2026-12-24-band-52-exam-screens-design.md).

| Màn hình | Ảnh chụp Chrome qua proxy |
|---|---|
| Danh sách nghe chép | [1440 px](evidence/band-77/list.png), [360 px](evidence/band-77/list-phone.png) |
| Chép từng câu | [1440 px](evidence/band-77/dictation.png), [360 px, mất mạng](evidence/band-77/offline-phone.png) |

## Màn hình BAND-90

BAND-90 · 2026-12-25 · Nói theo, cùng trang với nghe chép, theo [spec BAND-85](../docs/superpowers/specs/2026-12-25-band-85-dictation-shadowing-design.md). Khác hình mẫu: âm cần sửa nằm trên hai dải sóng, hàng nút dính ở đáy màn hình, điểm không có dấu % vì chỉ là ước tính.

| Màn hình | Ảnh chụp Chrome qua proxy, AI giả |
|---|---|
| Đang thu | [recording.png](evidence/band-90/recording.png), [360 px, tiếng Anh](evidence/band-90/phone-360-recording-en.png) |
| Kết quả | [result.png](evidence/band-90/result.png), [360 px, tiếng Anh](evidence/band-90/phone-360-result-en.png) |
| Máy chấm bận | [360 px, tiếng Anh](evidence/band-90/phone-360-busy-en.png) |
| Chặn micro | [denied.png](evidence/band-90/denied.png) |
| Chấm nói đang tắt | [scoring-off.png](evidence/band-90/scoring-off.png) |
| Đoạn không có mốc câu | [untimed.png](evidence/band-90/untimed.png) |

## Màn hình BAND-91

BAND-91 · 2026-12-25 · Kho bài theo hình "Kho bài" của [spec BAND-85](../docs/superpowers/specs/2026-12-25-band-85-dictation-shadowing-design.md). Bộ lọc và hộp chọn cách luyện làm theo góp ý của owner ngày 25/12/2026, nên khác hình trong spec. Ảnh BAND-90 chụp trước đó, còn nút chuyển trên đầu trang. Chưa có dải "Làm tiếp" vì API chưa cho biết bài làm gần nhất. Màn quản lý không có trong design.

| Màn hình | Ảnh chụp Chrome qua proxy |
|---|---|
| Kho bài, bộ lọc gọn | [1280 px](evidence/band-91/library.png) |
| Chọn cách luyện | [1280 px](evidence/band-91/library-choose.png), [360 px](evidence/band-91/library-choose-phone.png) |
| Danh sách bài của người duyệt | [1280 px, tiếng Anh](evidence/band-91/lessons.png) |
| Thêm bài, đang tải file | [new-lesson-uploading.png](evidence/band-91/new-lesson-uploading.png) |
| Sửa một bài | [1280 px, tiếng Anh](evidence/band-91/lesson-en.png), [360 px](evidence/band-91/lesson-phone.png) |
| Cảnh báo trước khi đăng | [lesson-publish-long-sentence.png](evidence/band-91/lesson-publish-long-sentence.png) |

## Màn hình BAND-80

BAND-80 · 2026-12-25 · Chỗ lệch với design và lý do nằm trong [spec BAND-80](../docs/superpowers/specs/2026-12-24-band-80-writing-grading-screens-design.md). Ảnh chụp với AI giả. Nhận xét của Bài 1 do Claude viết tay vào database ở máy để thấy đủ các phần, không phải kết quả AI.

| Màn hình | Ảnh chụp Chrome qua proxy |
|---|---|
| Đang chấm | [waiting.png](evidence/band-80/waiting.png) |
| Kết quả khi chấm xong | [1440 px](evidence/band-80/result.png), [360 px, tiếng Anh](evidence/band-80/result-phone.png) |
| Nhận xét cạnh bài viết | [1440 px](evidence/band-80/review.png), [360 px](evidence/band-80/review-phone.png), [thang xám](evidence/band-80/review-grey.png) |
