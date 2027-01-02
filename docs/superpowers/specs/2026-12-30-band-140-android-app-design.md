# BAND-140: App Android của BandUp

Owner chốt ngày 30/12/2026: app riêng, không bọc web, dùng React Native với Expo. Web ra mắt 1/1/2027 là việc chính. App không được làm chậm hay làm hỏng web.

## Mục tiêu

Người học mở app là học được ngay, bằng tài khoản và dữ liệu đang có trên web. Học trên app thì web thấy, và ngược lại.

**Không làm trong đợt này:** iPhone, học khi mất mạng, thông báo đẩy, phòng học chung, phố 3D, viết blog, nhập đề, màn hình quản trị, mua gói.

## Chia việc

| Task | Phần | Phụ thuộc |
|---|---|---|
| BAND-140 | Khung app, đăng nhập, trang chủ, bộ thẻ, ôn tập, hồ sơ, CI ra file APK | |
| BAND-143 | Nghe chép và nói theo | 140 |
| BAND-144 | Làm đề Đọc, Nghe, Viết, xem kết quả | 140 |
| BAND-145 | Phòng nói | 140, 143 |
| BAND-146 | Đăng nhập Google, xoá tài khoản, lên Google Play | Cần spec riêng |

Mỗi task một nhánh và một PR. Nhánh 143, 144 và 145 tách từ nhánh 140, PR trỏ vào nhánh 140. BAND-146 không làm trong đêm đầu.

## Các cách đã cân nhắc

- **Bọc web thành app:** nhanh nhất, nhưng owner muốn app riêng.
- **Kotlin:** hợp Android nhất, nhưng viết lại mọi thứ và sau này làm iPhone phải viết lần nữa.
- **React Native với Expo (chọn):** cùng TypeScript với web, dùng lại kiểu API, chữ và phần tính toán.

## Công nghệ

- Thư mục mới `mobile/`, có `package.json` và `bun.lock` riêng. Expo SDK 58 bản ổn định, không dùng bản beta 59. TypeScript strict, Expo Router, TanStack Query, zod.
- Đọc tài liệu của đúng phiên bản trước khi viết. Thêm thư viện native thì ghi lý do trong PR.
- Giao diện viết bằng `StyleSheet` và một file theme lấy từ `design/system/tokens.css`. React Native không đọc `oklch`, nên đổi sang hex. Font Nunito và Baloo 2. Chỉ có nền sáng, như web.
- Kiểu API sinh từ `backend/openapi.json`, cùng lệnh với web, và CI báo lỗi khi lệch.
- **Dùng chung với `frontend/`:** chỉ được nhập `frontend/messages/*.json` và các file tính toán thuần không dùng React, DOM hay alias `@/`. Một luật lint chặn mọi thứ khác. Không di chuyển hay sửa file trong `frontend/`, vì BAND-141 đang sửa phần chữ. Chữ chỉ có trong app thì để trong `mobile/messages/`.
- Chữ có tiếng Việt và tiếng Anh, mặc định tiếng Việt.
- Địa chỉ máy chủ lấy từ biến lúc build, mặc định `https://bandup.dorriss.com`. Không có bí mật nào trong app.

## Đăng nhập

Không sửa `auth/` hay `backend/`. Máy chủ hiện kiểm ba thứ, và app gửi đủ cả ba:

1. `Origin` bằng địa chỉ web, trên mọi lệnh ghi và khi mở WebSocket.
2. Cookie phiên `__Secure-bandup.session_token` (chạy HTTP ở máy phát triển thì không có tiền tố).
3. Cookie `XSRF-TOKEN` cùng header `X-XSRF-TOKEN` cho lệnh ghi vào `/api/v1`. Chưa có thì gọi `GET /auth/me` trước, như `frontend/src/lib/api/client.ts`.

App tự giữ cookie: đọc `Set-Cookie`, lưu cookie phiên trong `expo-secure-store`, tự gắn `Cookie` khi gửi, và không để kho cookie của Android gắn thêm lần nữa. Máy chủ gia hạn phiên thì lưu giá trị mới. Chỉ gửi cookie tới đúng địa chỉ máy chủ, không bao giờ gửi tới nơi chứa file hay địa chỉ được chuyển hướng tới. Tắt sao lưu Android cho dữ liệu app. Không ghi cookie, vé hay mật khẩu ra log.

Có đủ: đăng nhập bằng email, mã hai lớp, đăng ký, gửi lại thư xác nhận, quên mật khẩu, đăng xuất. Link trong thư mở bằng trình duyệt, xong thì quay lại app đăng nhập. Phiên hết hạn thì về màn đăng nhập và xoá dữ liệu đã nhớ.

**Đăng nhập Google để ở BAND-146.** Google không cho đăng nhập trong khung web nhúng, còn cookie trong trình duyệt thì không sang được app, nên phải sửa dịch vụ đăng nhập. Trong lúc chờ, thử xem người có tài khoản Google đặt mật khẩu qua "Quên mật khẩu" được không và ghi kết quả vào PR.

## Màn hình của BAND-140

Thanh dưới chỉ có tab đã chạy được: **Hôm nay**, **Bộ thẻ**, **Tôi**. BAND-143 và BAND-144 tự thêm tab của mình.

- **Hôm nay:** việc hôm nay, chuỗi ngày học, số thẻ tới hạn, và một nút học tiếp thật rõ.
- **Bộ thẻ:** bộ của tôi và bộ dùng chung, lọc theo chủ đề, xem thẻ, chép về, tạo và sửa bộ của mình.
- **Học:** ôn theo lịch, lật thẻ, chọn nghĩa, gõ từ, điền chỗ trống, nối từ. Quy tắc tính đúng sai và lịch ôn giữ y như web.
- **Tôi:** hồ sơ, mục tiêu, giờ nhắc, tiến độ, huy hiệu, ngôn ngữ, đăng xuất.

Màn nào cũng có đủ: đang tải, trống, lỗi kèm nút thử lại, mất mạng. Gửi câu trả lời mà rớt mạng thì không mất và không tính hai lần. Dùng được với chữ cỡ lớn và trình đọc màn hình, nút cao ít nhất 48dp.

Cách trình bày thiết kế lại cho điện thoại, không thu nhỏ trang web. Giữ màu, font và chó Bu của BandUp.

## Các phần sau

- **BAND-143:** thư viện bài nghe, nghe chép, nói theo có chấm phát âm. Thu âm đúng định dạng máy chủ đang nhận, xin quyền micro đúng lúc cần, có cuộc gọi tới thì dừng thu.
- **BAND-144:** thư viện đề, làm Đọc, Nghe và Viết, tự lưu câu trả lời, đồng hồ theo giờ máy chủ, kết quả và lịch sử. Thoát app giữa chừng rồi vào lại thì làm tiếp được.
- **BAND-145:** xếp hàng, phòng nói, kết quả. Giám khảo là ảnh và giọng nói, chưa có 3D. Làm thử phần gửi âm thanh liên tục trước. Nếu chưa ổn thì dừng và viết lại điều tìm được, không cố ghép cho đủ màn hình.

## Quy tắc chung

- Không giải thích dài trên màn hình. Không có "sắp có". Người học thấy tên "Bu", không thấy chữ "AI".
- Không có giá, nút mua hay link tới trang mua gói. Chạm giới hạn thì chỉ nói đã hết lượt và khi nào có lại.
- Tính năng đang tắt trên web thì app cũng ẩn.

## Kiểm tra và CI

- Thêm job `mobile` vào `.github/workflows/ci.yml`: lint, kiểu, test, kiểm kiểu API, rồi build APK và đăng làm artifact giữ 7 ngày. Job chỉ chạy khi `mobile/`, `frontend/messages/`, `backend/openapi.json` hoặc file workflow đổi. Thêm nó vào `checks`.
- Thay đổi trong `mobile/` không được build image hay tạo PR release.
- APK thử ký bằng khoá debug. Không tạo hay commit khoá phát hành.
- Test phần cookie, CSRF, hết phiên, gửi lại câu trả lời và chấm đúng sai.
- Một lượt chạy thật trên máy ảo Android trong CI, với máy chủ giả kiểm `Origin`, cookie và CSRF: đăng nhập, mở bộ thẻ, trả lời một thẻ, đóng app mở lại vẫn còn đăng nhập. Giữ ảnh chụp từng màn làm artifact.
- **Không gọi production** trong test hay khi làm. Không dùng tài khoản thật.

## Xong khi

Owner tải APK từ CI, cài lên điện thoại, đăng nhập bằng email, học một bộ thẻ, và thấy kết quả đó trên web.

## Rủi ro

- Điều khiển cookie bằng tay là phần dễ hỏng nhất, nên làm và chạy trên máy ảo **trước** mọi màn hình khác.
- Kho code công khai, nên APK và code app ai cũng xem được. Vì vậy app không chứa bí mật nào.
- Thêm một loại app là thêm một ranh giới kiến trúc: viết ADR mới và cập nhật `docs/architecture/target.md` trong cùng PR.
