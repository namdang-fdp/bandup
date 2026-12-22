# BAND-19 — Hồ sơ học, phân quyền và quyền admin

**Owner đã duyệt · 22/12/2026** · [Kaneo BAND-19](https://kaneo.dorriss.com/dashboard/workspace/L2xwoDH5loB5xcW8pEwbZ3zmA3uZALpN/project/qiwtlv5jjfkwisvajnkvunxy/task/lz6icvo5uazzsf38h76lsdld) · [Kế hoạch triển khai](../plans/2026-12-22-band-19-identity-rbac.md)

BAND-13 và BAND-14 đã Done. BAND-19 đang chặn BAND-20.

## Task này làm gì

Hiện đăng nhập xong, backend chỉ biết "đây là user X". Chưa có hồ sơ học và chưa ai có quyền gì. Sau BAND-19:

- Người học đọc và sửa được hồ sơ của mình: tên, kỳ thi, trình độ mục tiêu, ngày thi, múi giờ, ngôn ngữ. Đổi ngôn ngữ ở máy này thì máy khác thấy theo.
- Owner tự động thành admin ở lần gọi API đầu tiên sau đăng nhập, chỉ một lần, theo email cấu hình sẵn.
- Admin xem danh sách user, cấp hoặc gỡ quyền admin và người duyệt đề. Quyền này chỉ dùng được khi đã bật 2FA và đăng nhập chưa quá 12 giờ.
- Các module sau (BAND-20, BAND-21) kiểm quyền bằng một dòng `@PreAuthorize("hasAuthority('content:review')")`.

## Quyết định của owner

Owner duyệt cột "Đề xuất" cho cả bảy câu ngày 22/12/2026, và yêu cầu thêm role người học tường minh thay vì ngầm định. Cột cuối giữ lại phương án đã loại.

| # | Câu hỏi | Đề xuất | Nếu chọn khác |
|---|---|---|---|
| Q1 | Kaneo ghi "Nối frontend với hồ sơ thật", nhưng BAND-17 và BAND-18 chưa làm. Trang đăng nhập hiện vẫn gọi API cũ | BAND-19 chỉ làm API. BAND-18 nối thẳng API thật, không cần profile giả. Sửa mô tả hai task trên Kaneo | Để BAND-19 chờ BAND-17 và BAND-18, thêm task frontend vào plan |
| Q2 | User đổi ngôn ngữ khi chưa khai mục tiêu thi. DB hiện bắt buộc có `target_exam`, `target_level` | Cho hai cột này trống, nghĩa là "chưa khai" | Tự điền mục tiêu mặc định (dữ liệu sai lệch cho analytics), hoặc chặn đổi ngôn ngữ. Sửa Task 1, 3 |
| Q3 | Admin chưa bật 2FA hoặc quá 12 giờ thì xử lý sao | Chỉ mất quyền admin, vẫn học bình thường. Không bị văng giữa bài thi thử | Trả 401 cho mọi request. Sửa Task 2, 4 |
| Q4 | Màn admin tối thiểu gồm gì | Danh sách user, cấp/gỡ role | Bỏ cấp/gỡ thì phải thêm người duyệt đề bằng SQL. Bỏ Task 5 |
| Q5 | Khóa/mở khóa tài khoản, reset 2FA hộ người khác. Code auth ghi là chờ BAND-19, mô tả Kaneo thì không nhắc | Tách task riêng. Cần thêm luồng xác thực lại 2FA giữa Spring và auth, chưa cần khi mới có hai người dùng | Thêm giao thức xác thực lại vào spec trước khi code |
| Q6 | Người duyệt đề có được xuất bản không? Seed dev chỉ cho duyệt, [thiết kế v2](2026-12-19-bandup-v2-vstep-design.md) ghi "có quyền xuất bản mà không cần quyền admin" | Theo thiết kế v2: có cả `content:review` và `content:publish` | Bỏ một dòng trong migration ở Task 1 |
| Q7 | [ADR-007](../../adr/007-locale.md) (F1) còn Proposed | Duyệt riêng ý "`ui_locale` trong hồ sơ là chuẩn, tách khỏi `explanation_locale`". Trả `null` khi chưa chọn, để khách đã chọn `en` không bị đổi về `vi` ở lần đăng nhập đầu. Phần cookie và SSR để BAND-18 | Chờ duyệt cả ADR trước Task 3 |

Không mở lại các điểm đã duyệt ở [BAND-13](2026-12-21-band-13-better-auth-session-design.md): 12 giờ tính từ lúc đăng nhập, production bắt buộc 2FA cho admin, `INITIAL_ADMIN_EMAIL` chỉ cấp một lần, service auth không quyết role.

## Hướng làm

| Phương án | Đánh giá |
|---|---|
| **A. Spring đọc quyền từ schema identity ở mỗi request** (đề xuất) | Gỡ quyền có hiệu lực ngay. Dùng đúng bảng đã thiết kế. Thêm một truy vấn mỗi request |
| B. Ghi role vào phiên Better Auth | Bớt truy vấn nhưng trái quyết định "auth không quyết role", gỡ quyền phải thu hồi phiên |
| C. Khai admin bằng biến môi trường, không dùng bảng | Ít code nhất nhưng không cấp được người duyệt đề, bỏ phí bốn bảng đã chốt |

Không cache quyền, đúng ADR-002.

```mermaid
sequenceDiagram
    participant W as Client
    participant S as Spring
    participant A as Better Auth
    participant D as identity DB
    W->>S: Request + cookie
    S->>A: get-session
    A-->>S: id, email, createdAt, mfa
    S->>D: tìm hoặc tạo app_user
    S->>D: đọc role, permission
    S->>S: lọc quyền admin (2FA, 12 giờ)
    S-->>W: 200 hoặc 403
```

## API

Mọi route cần phiên đăng nhập và dùng envelope BAND-11. Request ghi cần đúng Origin và header `X-XSRF-TOKEN`.

| Route | Quyền | Nội dung |
|---|---|---|
| `GET /api/v1/auth/me` | Đăng nhập | Thêm `permissions` và `adminAccess` vào `id`, `displayName` |
| `GET /api/v1/profile` | Đăng nhập | Hồ sơ của chính mình. Chưa có thì trả mặc định, không ghi DB |
| `PUT /api/v1/profile` | Đăng nhập | Thay `displayName`, `targetExam`, `targetLevel`, `examDate`, `explanationLocale`, `timezone` |
| `PUT /api/v1/profile/ui-locale` | Đăng nhập | Chỉ đổi `uiLocale` |
| `GET /api/v1/admin/users?page=0&size=20` | `user:manage` | `id`, `displayName`, `status`, `roles`, `createdAt`. `meta` gồm `page`, `size`, `total`. `size` tối đa 100 |
| `PUT` và `DELETE /api/v1/admin/users/{userId}/roles/{role}` | `user:manage` | Cấp hoặc gỡ role. Gọi lặp cho cùng kết quả |

```json
{"success":true,"data":{"id":"…","displayName":"Nam","permissions":[],"adminAccess":"MFA_REQUIRED"}}
```

`adminAccess` nhận `NONE` (không phải admin), `MFA_REQUIRED`, `REAUTH_REQUIRED` (quá 12 giờ) hoặc `GRANTED`. Giao diện dựa vào đây để biết cần bật 2FA hay đăng nhập lại. Endpoint bị chặn vẫn trả 403 `FORBIDDEN`.

Hồ sơ không nhận ID user ở URL lẫn body, nên không có đường đọc hay sửa hồ sơ người khác. `uiLocale` có route riêng để form hồ sơ mở sẵn ở máy cũ không ghi đè ngôn ngữ vừa đổi ở máy mới.

### Kiểm dữ liệu hồ sơ

| Trường | Luật |
|---|---|
| `displayName` | 1 đến 128 ký tự sau khi cắt khoảng trắng, không có ký tự điều khiển |
| `targetExam`, `targetLevel` | Cùng trống hoặc cùng có. VSTEP: `B1`, `B2`, `C1`. IELTS: `1.0` đến `9.0`, bước 0.5 |
| `examDate` | Trống hoặc ngày ISO từ năm 2000 đến 2100. Cho phép ngày đã qua, vì sau khi thi vẫn phải sửa được hồ sơ |
| `uiLocale`, `explanationLocale` | `vi` hoặc `en` |
| `timezone` | Mã vùng IANA như `Asia/Ho_Chi_Minh` |

Khi chưa có hồ sơ: `explanationLocale` là `vi`, `timezone` là `Asia/Ho_Chi_Minh`, các trường còn lại `null`. `uiLocale` là `null` cho đến khi user chọn, lúc đó client giữ ngôn ngữ trong cookie và lưu lên hồ sơ. Sai định dạng trả 400 `INVALID_REQUEST`. Mục tiêu không khớp kỳ thi, ngày thi ngoài khoảng hoặc múi giờ lạ trả 400 `INVALID_PROFILE`, kèm tên trường trong `details.field`. Identity tự kiểm trình độ mục tiêu, vì tầng nền không được gọi ngược lên adapter kỳ thi của content.

## Role và quyền

| Role | Quyền |
|---|---|
| `ADMIN` | `user:manage`, `content:review`, `content:publish` |
| `CONTENT_REVIEWER` | `content:review`, `content:publish` |
| `USER` (người học) | Chưa có quyền riêng |

Mỗi tài khoản mới được ghi role `USER` trong cùng transaction tạo `app_user`. V2 bổ sung role này cho tài khoản đã có từ BAND-13. Code chỉ kiểm permission, không kiểm tên role, nên sau này thêm role mới chỉ cần thêm dữ liệu.

**Lọc quyền admin.** Khi role ADMIN chưa đủ điều kiện, bỏ các quyền đến từ ADMIN và giữ quyền đến từ role khác. Người duyệt đề không bị yêu cầu 2FA.

- *2FA:* gateway của auth trả thêm cờ `mfa` cho Spring, không trả secret. Cờ này chứng minh cả phiên, vì khi tài khoản đã bật 2FA thì phiên mới phải qua mã, còn lúc bật thì các phiên khác bị xóa ([session.ts](../../../auth/src/login/session.ts), [mfa.ts](../../../auth/src/account/mfa.ts)). Có test giữ điều này.
- *12 giờ:* tính từ `session.createdAt`. Better Auth 1.7.7 chỉ đổi `expiresAt` và `updatedAt` khi gia hạn.
- *Local:* `ADMIN_MFA_REQUIRED=false` để tắt. Đặt `false` khi `APP_URL` là HTTPS thì backend không khởi động.

**Cấp admin lần đầu.** Khi email phiên đã xác minh trùng `INITIAL_ADMIN_EMAIL` (không phân biệt hoa thường):

1. Khóa dòng role ADMIN.
2. Nếu `role.bootstrapped_at` còn trống thì ghi thời điểm và cấp role, trong cùng transaction.
3. Nếu đã có giá trị thì không làm gì, kể cả khi quyền từng bị gỡ.

Biến này để trống thì tính năng tắt.

**Cấp và gỡ.** Admin không tự đổi role của mình (409 `OWN_ROLE_CHANGE`), nên luôn còn ít nhất một admin. Thao tác cũng khóa dòng role ADMIN rồi kiểm lại người gọi, để hai admin gỡ nhau cùng lúc không làm hệ thống mất admin. User hoặc role không tồn tại trả 404. Lần cấp lưu ở `granted_by`, `granted_at`. Lần gỡ chỉ ghi log ứng dụng gồm ID và role, không có bảng lịch sử.

## Dữ liệu

Thêm `identity/V2__reference_data_and_optional_target.sql`, giữ nguyên 63 bảng:

- Ba role, ba permission và liên kết, dùng lại UUID của seed dev với `ON CONFLICT DO NOTHING`.
- `learner_profile`: bỏ NOT NULL ở `target_exam`, `target_level`, `ui_locale`, thêm CHECK hai cột mục tiêu cùng trống hoặc cùng có.
- `role`: thêm `bootstrapped_at timestamptz`.

> [!WARNING]
> DB trống chạy V2 trước seed, nên seed dev phải bỏ phần role và permission trùng. Checksum seed đổi, vì vậy DB local từng chạy profile `dev` sẽ báo lỗi khi khởi động và cần tạo lại. DB chạy bằng Compose không bị ảnh hưởng vì không bật profile này.

## Đối chiếu API cũ (ADR-012)

| Endpoint cũ | Xử lý |
|---|---|
| `POST /profile/update`, `GET /profile/me` | Thay bằng `/api/v1/profile`. Bỏ số điện thoại, địa chỉ, giới tính, ngày sinh theo [audit frontend](../../audit/frontend.md) |
| `GET /profile/accounts` (mở cho mọi người) | Thay bằng `/api/v1/admin/users`, có kiểm quyền |
| `/profile/avatar*`, `/profile/{userId}/avt-info` | Hoãn, cần MinIO ở BAND-15 |
| `/auth/*` | BAND-13 đã thay |

## Ngoài phạm vi

- Giao diện (Q1), trang quản trị, avatar, tự xóa tài khoản, rate limiting.
- Khóa tài khoản và reset 2FA hộ (Q5).
- Email của auth vẫn theo ngôn ngữ trình duyệt, chưa đọc `ui_locale`.
- API và event của identity cho module khác. Thêm khi có nơi dùng.

## Nghiệm thu

| Tiêu chí Kaneo | Bằng chứng tự động |
|---|---|
| Đăng nhập song song không trùng user | 8 request đầu tiên cùng lúc với email admin: một `app_user`, đúng hai role USER và ADMIN |
| Đổi locale qua thiết bị | Hai phiên thật qua Caddy: phiên A đổi `en`, phiên B đọc được `en` |
| Test admin | Đủ bốn trạng thái `adminAccess`, không cấp lại sau khi gỡ, hai admin gỡ nhau cùng lúc còn một |
| Truy cập chéo | Người học gọi route admin nhận 403. Gửi kèm `userId` của người khác chỉ sửa hồ sơ mình |
| Bruno và OpenAPI khớp | Test đọc các file Bruno, đối chiếu method và path với OpenAPI sinh ra |

Khi deploy, cập nhật auth trước backend. Backend mới trả 503 nếu auth cũ chưa gửi cờ `mfa`.
