# BAND-34 — Admin khóa tài khoản và đặt lại 2FA hộ người dùng

**Owner đã duyệt · 23/12/2026** · [Kaneo BAND-34](https://kaneo.dorriss.com/dashboard/workspace/L2xwoDH5loB5xcW8pEwbZ3zmA3uZALpN/project/qiwtlv5jjfkwisvajnkvunxy/task/eanuk42qqmct07b26z1pe5rq) · [Kế hoạch triển khai](../plans/2026-12-23-band-34-admin-lock.md)

BAND-19 đã Done. Mẫu email của BAND-48 đã có trên main.

## Task này làm gì

Admin làm được bốn việc với tài khoản của người khác:

| Việc | Kết quả với người bị tác động |
|---|---|
| Khóa | Văng khỏi mọi thiết bị, không đăng nhập lại được |
| Mở khóa | Đăng nhập lại được. Phiên cũ không sống lại |
| Đăng xuất mọi thiết bị | Mất mọi phiên, đăng nhập lại bình thường |
| Đặt lại 2FA | Mất mọi phiên, mất mã cũ và mã dự phòng. Lần đăng nhập sau phải cài lại 2FA rồi mới vào học được |

Mỗi lần làm, admin nhập một mã 2FA của chính mình. Người bị tác động nhận email, hệ thống ghi audit log.

## Hiện trạng

- `administer()` trong [internal.ts](../../../auth/src/admin/internal.ts) đã xử lý đủ bốn việc và ghi audit, nhưng chưa có route vì thiếu bước xác thực lại admin.
- Đang có hai cờ rời nhau. `auth.user.locked` chặn đăng nhập. `identity.app_user.status` làm Spring trả 403 và hiện ở danh sách user, nhưng chưa có code nào ghi `SUSPENDED`.
- **Lỗi kẹt sau khi đặt lại 2FA.** Người dùng đăng nhập đúng mật khẩu, auth cấp phiên bị giới hạn, Spring trả 401, giao diện đưa về trang đăng nhập, cứ thế lặp lại. Chưa có màn hình nào để cài lại 2FA. Mở API đặt lại mà không sửa chỗ này thì người dùng mất đường vào.

## Quyết định của owner

Owner duyệt cột "Đề xuất" cho cả tám câu ngày 23/12/2026. Cột cuối giữ lại phương án đã loại.

| # | Câu hỏi | Đề xuất | Nếu chọn khác |
|---|---|---|---|
| Q1 | Admin xác thực lại bằng cách nào | Gửi mã 2FA kèm ngay trong thao tác. Auth kiểm mã và thực hiện trong một transaction (phương án A bên dưới) | Phương án B: thêm bước xin bằng chứng. Sửa Task 1, 2, 4 |
| Q2 | Cờ khóa nào là chuẩn | `auth.user.locked` quyết định. `app_user.status` là bản sao Spring ghi sau để hiện danh sách và chặn thêm một lớp | Bỏ một trong hai cờ. Sửa Task 2 |
| Q3 | Màn cài lại 2FA có thuộc task này không | Có, vì thiếu nó thì đặt lại 2FA làm người dùng kẹt | Bỏ việc đặt lại 2FA khỏi task. Bỏ Task 3, thu hẹp Task 1, 2, 4 |
| Q4 | Có làm giao diện admin không? Kaneo chỉ nhắc API | Có, thêm menu vào màn Người dùng và quyền | Chỉ dùng qua Bruno. Bỏ Task 4 |
| Q5 | Tránh đặt lại 2FA nhầm người thế nào? Danh sách chỉ có tên hiển thị, mà tên thì ai cũng đặt được | Riêng thao tác này, admin phải gõ email của người đó. Auth so với email thật, không khớp thì từ chối | Ô tick "đã xác minh danh tính". Sửa Task 1, 4 |
| Q6 | Admin này có khóa được admin khác không | Không khóa thẳng. Phải gỡ role ADMIN trước, áp dụng cho cả bốn việc. Nhờ vậy luôn còn một admin | Cho phép, và thêm cách chống hai admin khóa nhau cùng lúc. Sửa Task 2 |
| Q7 | Đăng xuất mọi thiết bị hiện không gửi email | Thêm mẫu email, để người dùng hiểu vì sao bị văng | Giữ im lặng. Bỏ một mục ở Task 1 |
| Q8 | Màn cài lại 2FA có hỏi lại mật khẩu không | Không, nếu vừa đăng nhập dưới 5 phút. Người dùng mới gõ mật khẩu xong. Áp dụng đúng luật đang có cho tài khoản chỉ dùng Google, GitHub, Facebook | Hỏi lại mật khẩu, an toàn hơn nếu cookie bị trộm trong 5 phút đó. Sửa Task 3 |

## Hướng làm

| Phương án | Đánh giá |
|---|---|
| **A. Mã 2FA đi kèm thao tác** (đề xuất) | Một request. Mã, admin, hành động và người bị tác động nằm chung nên không thể tách ra dùng việc khác. Mã được kiểm ngay lúc làm, chặt hơn mốc 5 phút của Kaneo. Mã 2FA đi qua Spring, Spring không lưu và không log |
| B. Auth cấp bằng chứng dùng một lần, sống 5 phút | Đúng chữ của Kaneo hơn và mã không đi qua Spring. Tốn hai request, thêm route công khai, thêm trạng thái chờ, và trình duyệt phải mô tả thao tác hai lần |
| C. Bắt admin đăng nhập lại trong 5 phút | Gần như không thêm code, nhưng một lần đăng nhập mở được mọi thao tác, không gắn với hành động nào. Không đạt nghiệm thu |

```mermaid
sequenceDiagram
    participant W as Admin UI
    participant S as Spring
    participant A as Auth
    W->>S: action, reason, code
    S->>S: check user:manage, target
    S->>A: internal call + service key
    A->>A: check code, apply, audit
    A-->>S: ok
    S->>S: write status
    S-->>W: updated user
    A-)A: send email
```

### Vì sao không dùng admin plugin của Better Auth

Plugin có `banUser`, `unbanUser`, `revokeUserSessions`. Đã đọc mã nguồn bản 1.7.7. Đề xuất giữ `administer()` có từ BAND-13, vì:

- **Quyền nằm sai chỗ.** Plugin kiểm `user.role` trong DB của auth, hoặc danh sách ID khai sẵn trong cấu hình. BAND-19 đã chốt role nằm ở Spring và auth không quyết role.
- **Không chặn được đăng nhập hiện tại.** Plugin chặn bằng hook lúc Better Auth tạo phiên. [session.ts](../../../auth/src/login/session.ts) tự ghi phiên bằng SQL, để kiểm 2FA và tạo phiên trong một transaction, nên hook không chạy. Vẫn phải tự kiểm cờ.
- **Thiếu phần chính của task.** Plugin không hỏi lại 2FA, không đặt lại 2FA, không ghi audit, không gửi email.
- **Cần migration.** Thêm bốn cột ở `user` và một cột ở `session`, trong khi `locked` đã có. Bản phát hành có migration auth thì không lùi lại được.

Điểm hơn của plugin là khóa có thời hạn, hiện ngoài phạm vi.

**Chia trách nhiệm.** Spring quyết ai được làm, vì auth không biết role. Auth quyết mã có đúng không, vì Spring không giữ bí mật 2FA. Spring đổi `app_user.id` sang `auth_user_id` cho cả admin và người bị tác động. Trình duyệt không thấy ID của auth.

### API công khai

`POST /api/v1/admin/users/{userId}/security-actions`, quyền `user:manage` (đã gồm 2FA và phiên dưới 12 giờ), cần Origin và `X-XSRF-TOKEN` như mọi request ghi.

```json
{"action":"RESET_TWO_FACTOR","reason":"Mất điện thoại","code":"123456","email":"nguoi.dung@example.com"}
```

| Trường | Giá trị |
|---|---|
| `action` | `LOCK`, `UNLOCK`, `REVOKE_SESSIONS`, `RESET_TWO_FACTOR` |
| `reason` | Admin tự gõ, tối đa 200 ký tự. Lưu vào audit, không gửi cho người bị tác động |
| `code` | Mã 6 số hoặc một mã dự phòng của admin, tối đa 64 ký tự |
| `email` | Bắt buộc với `RESET_TWO_FACTOR`, bỏ trống với việc khác |

Thành công trả `UserResponse` với `status` mới.

| Lỗi | HTTP | Khi nào |
|---|---|---|
| `INVALID_CODE` | 403 | Mã sai, đã dùng hoặc hết hạn. Không dùng 401 vì giao diện hiểu 401 là hết phiên |
| `OWN_ACCOUNT` | 409 | Admin tự thao tác lên mình |
| `TARGET_IS_ADMIN` | 409 | Người bị tác động đang có role ADMIN (Q6) |
| `EMAIL_MISMATCH` | 409 | Email gõ vào không khớp (Q5) |
| `NO_TWO_FACTOR` | 409 | Đặt lại 2FA cho người chưa bật, và cũng không đang chờ cài lại |
| `NOT_FOUND` | 404 | Không có user, hoặc user đã `DELETED` |
| `RATE_LIMITED` | 429 | Quá 5 thao tác một phút hoặc 50 một ngày với mỗi admin |
| `AUTH_UNAVAILABLE` | 503 | Auth lỗi, quá hạn chờ, hoặc trả lời lạ |

### Route nội bộ của auth

`POST /internal/admin` ở cổng 3001, bắt buộc `X-Auth-Service`. Route nằm ngoài `/api/auth/` nên không đi qua proxy công khai: Caddy đã trả 404 cho `/internal/*`. Cấu hình `core_nginx` không nằm trong repo nên **chưa kiểm được**. Trước khi deploy cần xác nhận hai điều: nginx không chuyển `/internal/*` tới auth, và không log body của `/api/v1/admin/*`, vì mã 2FA của admin đi qua đó.

Trong một transaction:

1. Khóa dòng của admin và người bị tác động, theo thứ tự ID để không deadlock.
2. Kiểm điều kiện (email khớp, có 2FA để đặt lại). Lỗi ở đây không tốn mã của admin.
3. Kiểm mã bằng `checkFactor` sẵn có. Mã 6 số chỉ dùng một lần nhờ `last_step`, mã dự phòng bị xóa sau khi dùng. Mã sai thì transaction hủy, rồi ghi riêng một dòng audit thất bại.
4. Thực hiện, xóa mọi phiên và yêu cầu đang chờ, ghi audit thành công.

**Chống dò mã.** Spring dùng `RateLimiter` sẵn có, tính theo admin, trước khi gọi auth. Giới hạn theo IP của auth không áp dụng cho lời gọi từ Spring. Bộ đếm nằm trong bộ nhớ nên khởi động lại backend là về 0, chấp nhận được với 50 lần thử trên một triệu mã.

Email gửi sau commit và không chờ kết quả. Gửi email có thể mất 5 giây trong khi Spring chỉ chờ 3 giây, nên nếu chờ thì một lần khóa thành công có thể bị báo 503. Ngôn ngữ email lấy từ `ui_locale` của người nhận, trống thì `vi`.

### Hai cờ khóa (Q2)

Spring gọi auth trước, không giữ kết nối DB trong lúc chờ, rồi mới ghi `app_user.status`. Người dùng chỉ vào được khi **cả hai** cờ đều mở, nên hỏng giữa chừng luôn nghiêng về phía chặn.

| Hỏng ở đâu | Tình trạng | Cách sửa |
|---|---|---|
| Khóa: auth xong, Spring chưa ghi | Đã bị chặn, danh sách vẫn hiện Hoạt động | Bấm khóa lại |
| Mở khóa: auth xong, Spring chưa ghi | Vẫn bị chặn 403, danh sách hiện Đã khóa | Bấm mở khóa lại |
| Auth quá hạn chờ, không rõ kết quả | Admin nhận 503 | Bấm lại với mã mới |

Làm lặp lại là an toàn, kể cả đặt lại 2FA: tài khoản đang chờ cài lại thì trả thành công. Email khóa, mở khóa và đặt lại chỉ gửi khi trạng thái thật sự đổi. Spring chỉ đổi `ACTIVE` sang `SUSPENDED` và ngược lại, không bao giờ đụng `DELETED`.

### Cài lại 2FA (Q3)

- Khi tài khoản đang chờ cài lại, đăng nhập trả thêm `twoFactorSetupRequired: true`. Đăng nhập bằng Google, GitHub, Facebook chuyển tới cùng trang.
- Trang mới `/auth/2fa/setup` giải thích lý do và mở hộp thoại bật 2FA đang có ở phần Bảo mật.
- Phiên đang chờ cài lại và dưới 5 phút tuổi được bật 2FA mà không hỏi lại mật khẩu (Q8). Quá 5 phút thì trang mời đăng nhập lại. Các việc khác vẫn bị chặn.
- Cài xong thì vào thẳng `/account`. Bỏ dở thì lần đăng nhập sau quay lại trang này.

### Giao diện admin (Q4)

Nút Sửa ở mỗi dòng của màn Người dùng và quyền thành menu:

```text
Lan Anh    Hoạt động   Người học     [⋯]  Sửa quyền
                                          Khóa tài khoản
                                          Đăng xuất mọi thiết bị
                                          Đặt lại 2FA
```

Mỗi mục mở một hộp thoại: một câu nói rõ hậu quả, lý do, mã 2FA. Đặt lại 2FA có thêm ô email. Gõ đủ 6 số thì tự gửi. Dòng của admin khác chỉ còn mục Sửa quyền. Hộp thoại nhắc rằng mã vừa dùng để đăng nhập không dùng lại được, cần đợi mã kế tiếp.

## Dữ liệu

Không thêm bảng, cột hay migration. Nhờ vậy bản phát hành này lùi lại được, vì auth không khởi động được khi DB có migration nó không biết.

## Giới hạn đã biết

- Người đăng ký nhưng chưa từng vào app chưa có `app_user`, nên không hiện trong danh sách và chưa khóa được.
- Người bị khóa thấy cùng thông báo như sai mật khẩu. Họ biết lý do qua email. Giữ vậy để không lộ trạng thái tài khoản.
- Admin duy nhất mất cả thiết bị lẫn mã dự phòng thì không có đường cứu, đúng quyết định ở [BAND-13](2026-12-21-band-13-better-auth-session-design.md).
- Muốn thao tác, admin phải bật 2FA kể cả khi local đặt `ADMIN_MFA_REQUIRED=false`.
- Audit nằm ở DB và tự xóa sau 90 ngày. Chưa có màn xem.

## Ngoài phạm vi

Xóa tài khoản, khóa có thời hạn, khóa hàng loạt, tìm kiếm user, hiện email trong danh sách, màn xem audit.

## Nghiệm thu

| Tiêu chí Kaneo | Bằng chứng tự động |
|---|---|
| Admin không tự thao tác lên mình | Spring trả 409, auth cũng từ chối khi hai ID trùng |
| Bằng chứng sai, hết hạn, dùng lại bị từ chối | Test auth: mã sai, mã của chu kỳ trước, mã vừa dùng, mã dự phòng đã dùng. Test Spring: lần gọi thứ sáu trong một phút nhận 429 |
| Bằng chứng gắn đúng admin, hành động, người | Mã nằm trong cùng request. Mã của admin khác bị từ chối. Hai request song song cùng một mã: đúng một cái thành công |
| Khóa và đặt lại 2FA làm mất mọi phiên | Test xuyên dịch vụ: hai phiên thật đều nhận 401 sau thao tác |
| Audit log và email | Kiểm dòng audit có `actor_id`, `reason`. Kiểm email trong Mailpit |
| Anonymous, thiếu quyền, được phép | 401, 403, 200 trên route mới |
| Bruno và OpenAPI khớp | Thêm file Bruno, sinh lại `openapi.json` và kiểu frontend |
| Không kẹt sau khi đặt lại (bổ sung) | Đăng nhập lại, cài 2FA, vào được `/account`, cả mật khẩu lẫn OAuth |

Khi deploy, cập nhật auth trước backend. Backend mới gặp auth cũ thì chỉ route này trả 503, phần còn lại chạy bình thường.
