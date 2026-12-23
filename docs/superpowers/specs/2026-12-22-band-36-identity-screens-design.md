# BAND-36 — Đăng nhập, bảo mật và hồ sơ học trên web

**Owner đã duyệt Q1–Q3 và cho làm UI trước · 22/12/2026** · [Kaneo BAND-36](https://kaneo.dorriss.com/dashboard/workspace/L2xwoDH5loB5xcW8pEwbZ3zmA3uZALpN/project/qiwtlv5jjfkwisvajnkvunxy/task/hpaip3ljk6pe8i1bguv0zdxc) · [Kế hoạch và cách kiểm thử](../plans/2026-12-22-band-36-identity-screens.md)

Người học có thể tạo tài khoản, đăng nhập, lấy lại quyền truy cập, bảo vệ tài khoản và sửa hồ sơ bằng tiếng Việt hoặc tiếng Anh. Một phiên bị thu hồi phải mất quyền ở lần gọi tiếp theo, kể cả khi trang cũ vẫn đang mở.

## Thay đổi sau khi owner xem bản chạy thật (23/12/2026)

Phần này thay cho nội dung cũ bên dưới khi hai bên khác nhau.

- **Nhà cung cấp đăng nhập:** Google, Facebook và GitHub. Giao diện lấy danh sách từ `GET /api/auth/providers`, tức là từ biến môi trường của auth, không ghi cứng.
- **Sau đăng ký:** hiện ngay màn "Kiểm tra hộp thư" với địa chỉ vừa nhập, không hỏi lại email. Địa chỉ chỉ nằm trong bộ nhớ trang.
- **Xác minh email:** mở link trong trình duyệt đã đăng ký thì vào thẳng `/account/goal`. Trình duyệt khác chỉ xác minh rồi mời đăng nhập, vì ai cầm được thư cũng mở được link.
- **Bố cục:** các màn đăng nhập dùng chung panel hồng có Bu cử động. Lá cờ chọn ngôn ngữ ở góc phải trên. Bỏ chữ "1 · Tài khoản / 2 · Mục tiêu" và "B1 B2 C1".
- **Mật khẩu mới:** danh sách điều kiện, mỗi dòng chuyển xanh khi đạt.
- **Mục tiêu và hồ sơ:** `/account/goal` chỉ hỏi mục tiêu, không có thanh bên. Hồ sơ bỏ ô ngôn ngữ giao diện, đổi tên "AI giải thích bằng" thành "Ngôn ngữ Bu dùng để giải thích bài". Thanh lưu chỉ hiện khi có thay đổi, lưu xong ở lại trang.
- **Phiên đăng nhập:** hiện tên ngắn như "Chrome trên Linux" và ngày đăng nhập, bỏ chuỗi user agent và ngày hết hạn.
- **Thanh bên:** theo kiểu RoleCue, dựng trên Sidebar của shadcn. Khối hồng bo góc, thu gọn còn icon (nút hoặc Ctrl+B, có nhớ), tài khoản ở đáy, trên điện thoại mở từ nút menu. Mục đang chọn mang màu nền trang và nối liền vào trang bằng hai góc lượn, trượt theo khi đổi trang. Đổi ngôn ngữ và đăng xuất nằm trong menu tài khoản.
- **Icon mắt ở ô mật khẩu:** thể hiện trạng thái hiện tại, mắt mở là đang đọc được mật khẩu.
- **Toast:** dùng goey-toast thay sonner, tắt âm thanh. Mỗi toast có tiêu đề và một câu của Bu, Bu ló lên ở mép (vẫy tay khi thành công, buồn khi lỗi). Báo khi đăng nhập, đăng xuất, gửi lại thư, lưu hồ sơ hoặc mục tiêu, đổi bảo mật và đổi vai trò. Không báo khi trang kế tiếp đã tự xác nhận, như đăng ký hay quên mật khẩu.
- **404, trang lỗi và màn chờ:** làm luôn ở task này theo yêu cầu của owner, dùng chung cho cả web. Trang lỗi có nút thử lại, lỗi trong khu có thanh bên thì giữ thanh bên.
- **Chờ owner:** feedback cho trang admin.

## Phạm vi đã duyệt

Đã đối chiếu hai comment và quan hệ chặn trên Kaneo ngày 22/12. [BAND-38](https://github.com/namdang-fdp/bandup/pull/20) đã đưa design vào Git và xoá màn v1. Dựng mới theo [cấu trúc frontend](../../../frontend/README.md). Owner đã chốt tự dựng phần thiếu theo design system và chỉ cho đăng nhập bằng Google, Facebook ngoài email. Không thêm Microsoft hay nút GitHub. Giữ khả năng tương thích của service auth với client cũ.

[BAND-18](https://kaneo.dorriss.com/dashboard/workspace/L2xwoDH5loB5xcW8pEwbZ3zmA3uZALpN/project/qiwtlv5jjfkwisvajnkvunxy/task/ebbf6pmgx0pytplcvs75ifda) đã merge qua [PR #21](https://github.com/namdang-fdp/bandup/pull/21). Bản tích hợp thay toàn bộ dữ liệu xem thử. Dùng lại proxy, kiểu OpenAPI, xử lý lỗi, locale và API hồ sơ của task đó. Không chốt thay các phần Proposed trong [ADR-007](../../adr/007-locale.md) và [ADR-011](../../adr/011-web.md).

| Quyết định | Owner duyệt ngày 22/12/2026 | Lý do |
|---|---|---|
| Q1. Chín nhóm màn và menu trong [bảng đối chiếu](../../../design/coverage.md) | Nhận cả chín, gồm admin tối thiểu và menu. Admin chỉ liệt kê, phân trang, cấp/gỡ role. | Comment đầu liệt kê dưới dạng đề xuất. [BAND-19, Q4](2026-12-22-band-19-identity-rbac-design.md) đã chốt API tối thiểu. Chưa có tìm kiếm toàn danh sách |
| Q2. Sau đăng ký | Hai bước Tài khoản → Mục tiêu. Xác minh và đăng nhập trước khi lưu mục tiêu. Đích mặc định là `/account`, hiện lời mời đặt mục tiêu khi chưa có, cho bỏ qua và sửa lại sau | Không có cờ lần đầu. Chưa có API thói quen, lịch nhắc, nhập điểm cũ hay bài xếp lớp. Hoãn [bước 3](../../../design/screens/OnboardingHabit.dc.html) và nhập từ đến module tương ứng |
| Q3. Link trong thư và OAuth | Giữ `/reset-password#<token>`. Với các GET xác nhận và callback, auth chuyển trình duyệt về trang kết quả cùng origin bằng 303, giữ JSON cho client API | Link mở trực tiếp được, không buộc Bruno và test hiện tại đọc HTML. Thay đổi giới hạn ở cách trả kết quả sau khi auth kiểm chứng |

Các phần để lại cho task khác gồm PRO/billing (BAND-23), avatar tải lên, khoá tài khoản, reset 2FA hộ, tự xoá tài khoản, các màn học và app Android. Không tạo API, bảng hay dữ liệu mẫu để làm đầy design.

## Màn hình và hành vi

Dùng các URL dưới đây. Dùng route group `(auth)` cho trang công khai và `(workspace)` cho trang cần phiên. Hai tab hồ sơ và bảo mật dùng chung khung tài khoản. Từ trang gốc có đường vào đăng nhập hoặc tài khoản, không cần dựng cả trang giới thiệu.

| # | Đường dẫn và mẫu | Người dùng thấy và làm được gì |
|---|---|---|
| 1 | `/auth/register` và `/account/goal` · [Onboarding](../../../design/screens/Onboarding.dc.html) | Bước 1 dùng khung Login, tiêu đề “Tạo tài khoản”, hai nút OAuth, vạch phân cách, tên, email, mật khẩu có nút hiện/ẩn, nút tạo tài khoản và link đăng nhập. Bước 2 dùng thẻ chọn bậc, ngày thi, ngôn ngữ giải thích. Chỉ ghi hồ sơ khi có phiên. Bỏ qua không ghi giá trị giả |
| 2 | `/auth/verify-email` · dựng mới | Một thẻ giữa trang với biểu tượng thư, tiêu đề “Kiểm tra hộp thư”, hướng dẫn, gửi lại và đổi địa chỉ bằng cách quay lại đăng ký. Cho nhập email khi mở tab mới. Khi thành công đưa về đăng nhập. Link sai, hết hạn hoặc đã dùng cho yêu cầu thư mới. Phân biệt thư OAuth và đổi email theo luồng bên dưới |
| 3 | `/auth/login` · [Login](../../../design/screens/Login.dc.html) | Hai nút Google và Facebook cùng hàng, email, mật khẩu, quên mật khẩu, đăng ký và đổi ngôn ngữ. Bỏ số liệu học mẫu và “ghi nhớ” vì API chưa có tuỳ chọn. Với lỗi chung, hiện “Kiểm tra email và mật khẩu” cùng link gửi lại thư nếu chưa xác minh. Không suy ra trạng thái tài khoản từ 401 |
| 4 | `/auth/2fa` · dựng mới | Thẻ “Xác thực hai bước”, một trường OTP hiển thị 6 ô, cho dán cả mã, nút xác nhận. Chuyển sang trường văn bản cho mã dự phòng, giữ nguyên chữ hoa/thường. Xoá mã khi đổi chế độ. Luôn có đường đăng nhập lại nếu thiếu hoặc hết cookie chờ |
| 5 | `/auth/forgot-password` · [ResetPassword](../../../design/screens/ResetPassword.dc.html) | Một ô email và nút gửi. Cùng thông báo “Nếu địa chỉ này phù hợp, bạn sẽ nhận được thư” cho tài khoản có hoặc không tồn tại. Có trạng thái gửi lỗi, thử lại và về đăng nhập |
| 6 | `/reset-password` · cùng mẫu | Mật khẩu mới và xác nhận, cảnh báo đăng xuất mọi phiên, lưu rồi đến đăng nhập. Thiếu hoặc token không hợp lệ, tải lại sau khi đã xoá fragment, link hết hạn hay đã dùng đều có đường xin link mới |
| 7 | `/account` · [Account](../../../design/screens/Account.dc.html) | Tên hiển thị, kỳ thi, mục tiêu, ngày thi, múi giờ và hai lựa chọn ngôn ngữ riêng. Sửa, huỷ, lưu, báo lỗi tại trường. Dùng ngày đầy đủ vì API nhận ngày, không tự suy ra ngày từ tháng |
| 8 | `/account/security` · mở rộng Account | Các hàng mật khẩu, email, 2FA, phương thức đăng nhập và phiên. Mở từng form trong dialog hoặc sheet trên mobile. Mỗi form có tiêu đề, hệ quả, trường xác nhận cần thiết, Huỷ và hành động chính. Danh sách phiên có nhãn “Phiên này”, thiết bị, ngày tạo, hết hạn, thu hồi từng phiên hoặc tất cả |
| 9 | `/admin/users` · [AdminUsers](../../../design/screens/AdminUsers.dc.html) | Bảng tên, trạng thái, vai trò, ngày tạo và phân trang. Mở hộp thoại nêu rõ tài khoản, role và thao tác, xác nhận từng thay đổi. Không suy đoán email, gói, mục tiêu hay lần hoạt động cuối từ dữ liệu thiếu |
| + | Menu · [Sidebar](../../../design/screens/Sidebar.dc.html) | Mở từ avatar cả khi thanh bên thu gọn. Có Hồ sơ, Bảo mật, ngôn ngữ, đăng xuất và mục quản lý người dùng khi có quyền. Không gắn link tới trang chưa dựng |

### Quy ước cho phần tự dựng

- Dùng [token đã duyệt](../../../design/system/tokens.css), [quy tắc hiển thị](../../../design/system/README.md) và primitive shadcn trong repo. Chuyển bố cục sang React, không chạy bundle demo hoặc nhúng HTML thiết kế. Logo màu trên nền sáng, Bu chỉ ở lời chào hoặc kết quả, tối đa một hình mỗi màn.
- Desktop dùng panel hồng `brand` và form tối đa 420px của Login. Màn xác nhận dùng thẻ trắng `radius-lg`, đệm `space-6`, bóng `shadow-sm`. Tiêu đề Baloo 2, nội dung Nunito, icon Lucide 20px. Nút pill cao 44px, hành động chính `primary` và `shadow-pop`, link `brand-text`. Thao tác thu hồi cần xác nhận.
- Mobile ưu tiên form một cột, rút gọn panel chào, xếp nút OAuth dọc nếu thiếu chỗ. Phiên và user chuyển thành hàng xếp dọc. Kiểm ở 360px và 1440px. Tab theo thứ tự nhìn thấy, nhãn thật, focus vào lỗi đầu, trả focus khi đóng dialog, đọc trạng thái qua vùng live, tôn trọng giảm chuyển động.
- Mọi chuỗi, tiêu đề trang và thông báo có `vi` và `en`. Ví dụ “Gửi lại thư” / “Resend email”, “Dùng mã dự phòng” / “Use a backup code”. Hiển thị chờ, rỗng, lỗi và thử lại khi phù hợp. Khoá gửi lặp, không tự gửi lại thao tác ghi.

## Hợp đồng và trường hợp dễ nhầm

Theo [kiến trúc đích](../../architecture/target.md), [ADR-002](../../adr/002-session.md) và [hợp đồng auth](../../../auth/README.md). Đường dẫn auth bên dưới tính từ `/api/auth`, Spring từ `/api/v1`. Trình duyệt dùng cùng origin với cookie, POST auth gửi JSON. Spring dùng Axios của BAND-18 và `X-XSRF-TOKEN` cho ghi. SSR chỉ chuyển cookie cần thiết tới đích nội bộ đã cấu hình, không cache trang cá nhân hoặc quyền giữa các request.

### Tạo phiên và quay lại từ thư

1. `POST /sign-up/email` nhận `name` đã trim 1–128 ký tự, email và mật khẩu theo [policy](../../../auth/src/security/password-policy.ts) 8–128 ký tự. `POST /send-verification-email` gửi lại. Link `GET /verify-email` có hạn 24 giờ, không tự đăng nhập. Không đưa email lên URL.
2. `POST /sign-in/email` hoặc `POST /sign-in/social` với `provider` là `google` hoặc `facebook`. Chỉ điều hướng đến URL OAuth do auth cấp. `GET /callback/{provider}` có thể yêu cầu xác minh email, 2FA hoặc hoàn tất. Nếu `emailVerificationRequired`, về `/auth/verify-email?result=provider-pending`, hướng dẫn mở thư trong cùng trình duyệt trong 10 phút. `GET /verify-provider` tiếp tục luồng. Hết hạn thì khởi động lại OAuth. Xử lý cả huỷ, thiếu email và provider chưa cấu hình.
3. Nếu `twoFactorRequired`, chuyển tới màn 4. `POST /two-factor/verify` nhận `{code}` với cookie chờ 5 phút. Chưa cấp quyền mới cho tới khi thành công. Kiểm cả TOTP sai, mã dự phòng dùng lại và hết phiên chờ.
4. [Gateway](../../../auth/src/http/gateway.ts) chỉ chuyển hướng bốn nhóm GET `verify-email`, `confirm-email`, `verify-provider`, `callback/{provider}` khi Accept có `text/html`. Giữ nguyên kiểm proof, state, ràng buộc phiên và audit theo kết quả gốc. Giữ từng `Set-Cookie`, `no-store` và `no-referrer`. JSON mặc định cho API. Đích lấy từ danh sách cố định trên origin cấu hình, không nhận URL từ query. Chỉ mang mã kết quả hữu hạn, không chuyển tiếp query cũ, token, proof, code OAuth, state hay lỗi thô.
5. Kết quả thư về màn 2 với `result` thuộc tập `verified`, `change-pending`, `changed`, `invalid`. Không dùng giá trị khác để suy ra thành công. OAuth về màn 2, 4, tài khoản hoặc đăng nhập kèm lý do an toàn. Lỗi dịch vụ có hướng thử lại từ đầu. Không tin mã URL để cấp quyền. Đọc lại `GET /auth/me` của Spring rồi hồ sơ khi đã có phiên. Khi liên kết, tải lại danh sách phương thức từ server để xác nhận.
6. `POST /request-password-reset` gửi link theo [hook hiện tại](../../../auth/src/account/hooks.ts). Đọc fragment một lần ở client rồi gọi `history.replaceState` ngay, trước khi chờ mạng. Chỉ giữ token trong bộ nhớ của form, tránh mất token khi React chạy effect lần hai. Gửi trong body `POST /reset-password` cùng `newPassword` trong 30 phút. Xoá khi xong hoặc rời form. Không lưu bí mật vào URL mới, store, cache truy vấn, log hay ảnh test. Sau reset, mọi phiên cũ mất quyền.

### Hồ sơ, bảo mật và phiên

- `GET /profile` → `PUT /profile` thay đủ sáu trường, kể cả khi chỉ chỉnh mục tiêu. Giữ các giá trị còn lại. `displayName` 1–128 sau trim, không ký tự điều khiển. `targetExam` và `targetLevel` cùng null hoặc VSTEP B1/B2/C1, IELTS 1.0–9.0 bước 0.5. `examDate` null hoặc ngày ISO năm 2000–2100, cho phép ngày đã qua. `timezone` IANA. `explanationLocale` vi/en. Ánh xạ `INVALID_PROFILE` theo `details.field`.
- `uiLocale` chỉ ghi qua `PUT /profile/ui-locale`. Theo BAND-18, khách dùng lựa chọn hiện tại, mặc định vi. Sau đăng nhập hồ sơ ưu tiên, nếu null thì giữ và đồng bộ lựa chọn hiện tại. Khi lỗi lưu phải báo và không giả thành công. Đổi ngôn ngữ giao diện không đổi ngôn ngữ AI.
- `POST /manage/list` trả `providers`, `twoFactor` và `sessions`. Theo [điều kiện từng thao tác](../../../auth/src/account/manage.ts), khi cần xác minh lại dùng mật khẩu hiện tại nếu có, nếu chỉ có OAuth thì yêu cầu đăng nhập trong 5 phút gần nhất. Khi đã bật 2FA thêm mã cho đổi mật khẩu, đổi email, gỡ liên kết và tắt 2FA.
- `/manage/password` đặt hoặc đổi mật khẩu. `/link-social` cần phiên có hiệu lực, đi qua cùng callback và thử thách. `/manage/unlink` không được gỡ cách đăng nhập cuối. Chỉ cho đổi email khi phương thức duy nhất là `credential`. `/manage/email` yêu cầu xác nhận ở cả hai hộp thư trong 30 phút. `/confirm-email` trả `completed: false` khi còn chờ, `true` khi đổi xong và thu hồi mọi phiên.
- `/manage/enroll` → tạo QR cục bộ từ URI, không gửi tới dịch vụ ngoài → `/manage/enable` với TOTP trong 5 phút → hiện 10 mã dự phòng một lần và nhắc lưu. `/manage/regenerate` cần mã, thay toàn bộ mã cũ. `/manage/disable` cần xác minh lại. Xoá QR, mã và mật khẩu khi đóng. Đổi mật khẩu, bật/tắt 2FA hoặc cấp lại mã giữ phiên hiện tại và thu hồi các phiên khác.
- `POST /sign-out`, `/manage/revoke` với `id`, `/manage/revoke-all` với `{}`. Thu hồi phiên khác chỉ làm mới danh sách. Khi phiên hiện tại mất hiệu lực, huỷ truy vấn đang chạy, xoá dữ liệu cá nhân, reset lựa chọn locale theo BAND-18 và về đăng nhập. Báo tab cùng origin mà không truyền thông tin phiên. Kiểm lại khi focus, quay lại bằng Back hoặc có request mới. Không hứa đẩy sự kiện tới thiết bị khác. Server từ chối ngay request tiếp theo. Lỗi mạng lúc đăng xuất phải báo chưa xác nhận.
- Không còn hook v1 ở HEAD của BAND-38. Dọn đúng khoá `user` cũ một lần khi khởi tạo client, không đọc giá trị, không xoá `bandup.workspace-preferences`. Không sao chép user, session hoặc quyền vào localStorage hay Zustand.

### Quyền và lỗi

Trang admin kiểm `user:manage` từ `GET /auth/me` trên server trước khi render và Spring kiểm từng API. `adminAccess` giải thích cách khắc phục. `MFA_REQUIRED` dẫn đến bảo mật, `REAUTH_REQUIRED` yêu cầu đăng nhập lại sau 12 giờ, `NONE` từ chối truy cập. Vẫn dùng được khu vực học. Khi không xác minh được, không trả dữ liệu quản trị.

`GET /admin/users?page=0&size=20` dùng `meta.total`. `PUT` hoặc `DELETE /admin/users/{userId}/roles/{role}` cho `USER`, `CONTENT_REVIEWER`, `ADMIN`. Không tự sửa role của mình. Xử lý 409 `OWN_ROLE_CHANGE`, 404 và mất quyền khi dialog đang mở. Làm mới dữ liệu sau thay đổi.

| Phản hồi | UI và cách phục hồi |
|---|---|
| 401 | Sai thông tin đăng nhập, mã hoặc xác nhận nhạy cảm thì báo tại form. Chỉ kết thúc phiên khi server xác nhận phiên mất hiệu lực. Nếu mơ hồ, kiểm lại `/auth/me` |
| 403 | Báo từ chối theo ngữ cảnh tài khoản, quyền hoặc yêu cầu bị từ chối. Không lặp redirect hay tự đăng xuất người học chỉ vì thiếu quyền admin |
| 429 | Đọc `X-Retry-After` của auth theo giây hoặc `Retry-After` khi có, khoá gửi đến hạn và thông báo lúc thử lại. Nếu thiếu dùng thông báo chung |
| 503 hoặc mất mạng | Thông báo tạm gián đoạn, giữ dữ liệu form không nhạy cảm, cho thử lại có chủ đích. Không cấp quyền từ dữ liệu cũ hay kết luận sai mật khẩu |

## Nghiệm thu

Chạy từng luồng trong [ma trận kiểm thử](../plans/2026-12-22-band-36-identity-screens.md#ma-trận-nghiệm-thu) bằng trình duyệt thật qua proxy cho cả vi và en. Chứng minh mất quyền bằng request thật sau đăng xuất và thu hồi, kiểm URL ngay sau đọc token và khi Back. Đối chiếu desktop/mobile với mẫu và quy ước màn thiếu. Báo riêng luồng OAuth thật chưa chạy. Kaneo giữ trạng thái và bằng chứng nghiệm thu, owner review và merge.
