# BAND-13 — Better Auth và xác minh phiên trong Spring

**Owner đã duyệt spec và plan · 21/12/2026** · [Kaneo BAND-13](https://kaneo.dorriss.com/dashboard/workspace/L2xwoDH5loB5xcW8pEwbZ3zmA3uZALpN/project/qiwtlv5jjfkwisvajnkvunxy/task/qtuqryjugou9i5gl3wz1u6wv) · [Kế hoạch triển khai](../plans/2026-12-21-band-13-better-auth-session.md)

BAND-4, 11, 12 đã Done. Owner đã chọn phương án cho 24 câu hỏi. Bản này ghi lại phạm vi mở rộng so với Kaneo và đề xuất cách triển khai. Owner duyệt phần xác minh phiên của [ADR-002](../../adr/002-session.md) tại Q14. Trạng thái Proposed của D7 về Speaking giữ nguyên.

## Kết quả cần đạt và ranh giới

Người dùng đăng ký công khai, đăng nhập bằng mật khẩu, Google, Facebook hoặc GitHub. Sau khi hoàn tất các bước xác thực, người dùng gọi được `GET /api/v1/auth/me`. Hai request đầu tiên đồng thời phải trả cùng một ID nghiệp vụ. Sau logout, cùng cookie đó phải bị từ chối ngay.

| Phạm vi | Trách nhiệm |
|---|---|
| BAND-13 · Q1 B, Q13 A, Q18 B | Auth standalone, migration, proxy, phiên, email, OAuth, 2FA, audit, adapter Spring, tạo tối thiểu app_user, kiểm trạng thái và /me |
| [BAND-19](https://kaneo.dorriss.com/dashboard/workspace/L2xwoDH5loB5xcW8pEwbZ3zmA3uZALpN/project/qiwtlv5jjfkwisvajnkvunxy/task/lz6icvo5uazzsf38h76lsdld) | Dùng lại ánh xạ đã có, bổ sung hồ sơ, locale, quyền, bootstrap admin và chính sách phiên admin. Kiểm thử lại đăng nhập đồng thời |
| Các task sau | UI hoàn chỉnh, trang quản trị, bảo vệ route Next, vé Speaking, rate limiting, vòng đời xóa dữ liệu và triển khai VPS |

Theo [thiết kế v2](2026-12-19-bandup-v2-vstep-design.md), [kiến trúc đích](../../architecture/target.md), [ADR-001](../../adr/001-modules.md) và [ADR-011](../../adr/011-web.md). Q10 chỉ chốt proxy cùng origin cho auth. Không đổi trạng thái các quyết định frontend còn lại.

## Đăng nhập và bảo vệ tài khoản

### Email và mật khẩu · Q5 B, Q8 A, Q16 C, Q17 C

- Mật khẩu 8–128 ký tự, hỗ trợ Unicode, khoảng trắng và trình quản lý mật khẩu. Chặn mật khẩu phổ biến bằng danh sách có nguồn và giấy phép phù hợp. Không bắt buộc phối hợp loại ký tự hay đổi định kỳ. Không cắt ngắn đầu vào.
- Email/password cần xác minh trước khi cấp phiên. Link xác minh 24 giờ, reset 30 phút, tiêu thụ một lần. Yêu cầu quên mật khẩu trả cùng phản hồi dù email có tồn tại hay không. Reset không bỏ qua 2FA.
- Tài khoản chỉ có OAuth được đặt mật khẩu lần đầu sau xác thực lại. Đổi email yêu cầu có mật khẩu, chủ động gỡ provider không tương thích, xác nhận cả email cũ lẫn mới và xác minh 2FA nếu đã bật. Gắn hai xác nhận vào cùng yêu cầu, kiểm tra lại tính duy nhất và các liên kết khi hoàn tất. Khi thiếu một xác nhận, giữ nguyên email. Thành công giữ nguyên ID, thu hồi mọi phiên.
- Resend trên production, Mailpit ở local. Template React Email vi/en trong Git. Trước BAND-19 dùng lựa chọn ngôn ngữ hợp lệ của request, mặc định vi. Gửi xác minh, reset, thông báo đổi mật khẩu/email, liên kết/gỡ OAuth, bật/tắt/reset 2FA, thiết bị mới và khóa/mở khóa. Kiểm thử gửi lỗi và gửi lại, tránh lộ URL chứa token trong log.
- Hoãn rate limiting kể cả đăng nhập, TOTP và gửi mail. Kiểm kê giới hạn mặc định của thư viện khi chốt phiên bản. Không đưa các ngưỡng từng đề xuất vào tiêu chí nghiệm thu. Đăng ký công khai có rủi ro dò mã và lạm dụng mail cần đánh giá trước khi mở production.

### OAuth và 2FA · Q2 C, Q3 B, Q23 A

Chỉ dùng định danh ổn định của provider để nhận biết liên kết đã có. Khi liên kết mới, yêu cầu email trùng và cả hai bên đã xác minh. Không tin provider chỉ vì tên. Thiếu email thì từ chối và hướng dẫn phương thức khác. Nếu không có bằng chứng email đã xác minh, đề xuất yêu cầu xác minh qua BandUp trước khi tiếp tục, không tự nhập hai tài khoản. Không tạo user thứ hai khi email đã tồn tại. Cho phép cả ba provider cùng mật khẩu, cấm gỡ phương thức cuối cùng kể cả khi hai yêu cầu gỡ chạy song song.

| Trạng thái sau bước xác thực đầu | Kết quả được phép |
|---|---|
| Email hợp lệ, chưa bật 2FA | Hoàn tất liên kết đủ điều kiện và cấp phiên |
| Đã bật 2FA, kể cả OAuth cũ hoặc mới | Chỉ tạo yêu cầu tạm thời. Chưa ghi liên kết mới, chưa tạo phiên đăng nhập |
| Sai mã, hết hạn, khác trình duyệt, đã dùng hoặc trạng thái tài khoản thay đổi | Từ chối, không cấp phiên hoặc ghi liên kết |
| TOTP hoặc backup code đúng | Tiêu thụ yêu cầu một lần, hoàn tất liên kết nếu có và cấp phiên |

Yêu cầu tạm sống **5 phút**. Đề xuất dùng cookie HttpOnly chứa giá trị ngẫu nhiên, lưu băm phía server, gắn với user, trình duyệt, mục đích và provider cụ thể. Không đưa giá trị này vào URL. Kiểm tra OAuth state và redirect đích. Kiểm tra lại điều kiện liên kết, chống phát lại và tranh chấp trong transaction. Chỉ gửi cookie phiên sau commit. Với thao tác liên kết chủ động, phiên hiện tại không thay thế bước xác minh thêm. Không lưu token provider thô vào audit hoặc dữ liệu chờ.

2FA tự nguyện cho người học, áp dụng mỗi lần đăng nhập sau khi bật. Cả tài khoản OAuth-only được đăng ký sau khi xác thực lại. Xác nhận TOTP trước khi bật. Mã 6 số, chu kỳ 30 giây, 10 backup codes mã hóa dùng một lần, tạo lại làm mất hiệu lực bộ cũ. Không có OTP qua email/SMS hoặc ghi nhớ thiết bị để bỏ qua 2FA. Kiểm tra mọi đường cấp phiên, kể cả sau xác minh email và phục hồi.

**Điểm cần chứng minh trước khi xây phần còn lại.** Cấu hình RoleCue chỉ yêu cầu TOTP khi đăng nhập mật khẩu. Cần chứng minh trên bản Better Auth được ghim rằng có thể trì hoãn cả việc tạo phiên lẫn ghi liên kết OAuth. Test phải quan sát DB ngay trước TOTP. Nếu API mở rộng không đủ, trình thiết kế luồng riêng để review. Không sửa node_modules hoặc cấp phiên trước rồi ẩn cookie.

### Phiên, khóa và khôi phục · Q4 B, Q6 B, Q7 B, Q11 A, Q12 C, Q15 C

| Sự kiện | Hiệu lực |
|---|---|
| Đăng nhập bình thường | Phiên 30 ngày, gia hạn khi có hoạt động sau 24 giờ, không hồi sinh phiên hết hạn. Hỗ trợ nhiều thiết bị không giới hạn, không thêm Remember me |
| Quản lý thiết bị | Xem phiên của chính mình, thu hồi từng phiên, phiên hiện tại hoặc tất cả. Không trả token trong danh sách |
| Đổi mật khẩu, bật/tắt 2FA | Giữ phiên hiện tại, thu hồi các phiên khác ở server |
| Quên mật khẩu và reset thành công, đổi email, khóa, reset 2FA | Thu hồi toàn bộ phiên. Mở khóa không khôi phục phiên |
| Tự xóa tài khoản | Tắt endpoint. Giữ dữ liệu học tập, Spring từ chối SUSPENDED và DELETED |

BAND-13 chuẩn bị hợp đồng nội bộ thu hồi phiên, khóa/mở khóa và reset 2FA. Chỉ service được xác thực mới gọi được, không qua proxy công khai. Chưa mở thao tác quản trị cho người dùng khi chưa có RBAC. Khi tích hợp, Spring kiểm quyền và yêu cầu admin xác thực lại 2FA, xác minh danh tính người yêu cầu, ghi lý do, thu hồi cả backup codes, gửi thông báo và buộc đăng ký lại trước khi cấp quyền sử dụng bình thường. Admin không xem được secret hay mã dự phòng. Admin duy nhất tự giữ backup codes, không có CLI hoặc đường khôi phục đặc biệt.

BAND-19 chỉ cấp ADMIN lần đầu cho email đã xác minh khớp `INITIAL_ADMIN_EMAIL`. Cần dấu vết bootstrap bền vững và thao tác nguyên tử để không cấp lại sau thu hồi. Production bắt buộc MFA cho admin, local có thể tắt. Cho phép thiết lập bảo mật trước khi mở quyền quản trị. Phiên admin 12 giờ. Đề xuất Spring kiểm tuổi phiên từ lúc đăng nhập, không dùng thời điểm gia hạn, và yêu cầu đăng nhập mới khi quá hạn. Auth không tự quyết role.

## Proxy và Spring · Q10 A, Q14 A, Q18 B

| Môi trường | Origin công khai | Proxy |
|---|---|---|
| Local | http://localhost:3000 | Caddy giữ cổng 3000, frontend dùng cổng nội bộ |
| Production | https://bandup.dorriss.com | core_nginx sau Cloudflare Tunnel |

Proxy định tuyến `/api/auth/*` đến Better Auth, `/api/v1/*` đến Spring và phần còn lại đến frontend. Callback trên mỗi origin là `/api/auth/callback/google`, `/api/auth/callback/facebook`, `/api/auth/callback/github`. Chỉ bật provider có đủ cấu hình. Cặp cấu hình thiếu một nửa phải báo lỗi. Chỉ nhận forwarded headers từ proxy tin cậy. Chặn route quản trị nội bộ, loại header giả danh user, role và service.

Cookie prefix `bandup`, host-only, Path=/, HttpOnly, SameSite=Lax, Secure trên HTTPS. Không lưu token đăng nhập trong localStorage. Kiểm Origin chính xác và chống CSRF trên request ghi dùng cookie ở cả hai service. Kiểm riêng state cho callback OAuth. Đề xuất Spring phát token CSRF qua cookie riêng cho client gửi lại bằng header. Cookie phiên vẫn HttpOnly.

1. Spring lấy đúng cookie phiên, bỏ cookie khác và không chuyển tiếp header trình duyệt tùy ý. Trên mỗi request cần xác thực, gọi get-session qua đích nội bộ cố định `http://auth:3001/api/auth/get-session` trên mạng riêng, xác thực service, giới hạn thời gian, không theo redirect, tắt cache ở cả hai phía. Không dùng JWT hay HttpSession để thay thế lần kiểm tra sau.
2. Chỉ nhận danh tính đã xác minh và hoàn thành MFA khi cần. Adapter chỉ giữ ID, tên hiển thị, bằng chứng email/MFA cần thiết và mốc thời gian phiên. Không đưa response thô vào principal. Chỉ chuyển Set-Cookie gia hạn/xóa hợp lệ của đúng cookie phiên, kiểm thuộc tính và domain. Không xóa cookie khi upstream lỗi.
3. Sau khi gọi mạng mới truy cập database identity. Dùng [UNIQUE có sẵn](../../../backend/src/main/resources/db/migration/identity/V1__baseline.sql) trên auth_user_id. **Owner đổi ngày 22/12/2026:** dùng JPA/Hibernate thay cho SQL thuần. **Đề xuất chờ review:** không bọc transaction ngoài (lỗi insert làm hỏng cả transaction Postgres). Đọc theo auth_user_id, chưa có thì lưu. Nếu request khác lưu trước thì bắt lỗi trùng khóa rồi đọc lại. ID mới là UUID v7, tên từ phiên hoặc “Người học”, trạng thái ACTIVE, ghi cả hai timestamp. Không cập nhật đè tên, quyền hay trạng thái khi gặp bản ghi cũ. Không tự tạo profile hoặc role.
4. Chỉ cho phép health và route được khai báo rõ. Giữ deny-by-default và method security. Đề xuất đặt bộ lọc phối hợp trong identity, dùng cổng xác minh khai báo ở common và adapter HTTP tại infrastructure. Cấu hình Spring nhận bộ lọc qua interface, tránh import modules từ common hoặc infrastructure. Không đăng ký bộ lọc hai lần.

Hợp đồng đề xuất cho `GET /api/v1/auth/me` trả Cache-Control no-store. ID là UUID nghiệp vụ. Không trả ID phiên, email, token hay quyền giả.

```json
{"success":true,"data":{"id":"00000000-0000-4000-8000-000000000001","displayName":"Người học"}}
```

| Tình huống | HTTP và error.code theo envelope BAND-11 |
|---|---|
| Thiếu cookie, phiên sai, đã thu hồi, hết hạn, chưa hoàn tất xác thực | 401 UNAUTHORIZED |
| Tài khoản bị đình chỉ/xóa, thiếu quyền, sai Origin hoặc CSRF | 403 FORBIDDEN |
| Auth timeout, lỗi mạng, 5xx, phản hồi không hợp lệ, lỗi xác thực service | 503 AUTH_UNAVAILABLE (mã đề xuất) |

Phân biệt phản hồi không có phiên hợp lệ theo hợp đồng với lỗi giải mã. Không cấp quyền hay tạo app_user khi không xác minh được. Header giả không thay đổi kết quả.

## Dữ liệu và vận hành · Q9 B, Q19 A, Q20 B, Q21 B, Q22 B

- Bun, TypeScript strict, Better Auth, pg, Zod, Vitest, ESLint, Prettier, Docker multi-stage. Chọn lọc logic và test RoleCue. Không phụ thuộc đường dẫn máy cá nhân, bảng cũ hoặc role riêng của RoleCue.
- Cùng PostgreSQL 18 và database bandup. Role bandup_app (dùng chung với Spring) sở hữu schema auth. Migration SQL có version, history và checksum riêng trong auth, chạy bằng lệnh riêng trước rollout. Không tự migrate khi khởi động production. [auth.sql](../../architecture/db/auth.sql) chỉ tham khảo. Không FK xuyên schema hoặc sửa V1 Flyway.
- [Compose hiện tại](../../../compose.yml) dùng chung PG_USER. Tách tài khoản quản trị khởi tạo DB khỏi một role ứng dụng `bandup_app` cho cả Spring và auth. **Owner đổi ngày 22/12/2026:** bỏ role `bandup_auth` riêng vì thấy thừa. Hệ quả: thông tin đăng nhập DB của Spring đọc ghi được hash mật khẩu, token phiên và secret TOTP (đã mã hóa) trong schema auth. Spring vẫn cần quyền chạy chín migration theo [BAND-12](2026-12-21-band-12-flyway-v1-design.md). Không cho runtime quyền superuser. Kiểm tra cả DB có sẵn và DB mới.
- Bảng auth gồm user, account, session, verification, dữ liệu 2FA, yêu cầu tạm và audit_log. Chốt DDL khi đối chiếu phiên bản thư viện. Audit lưu id UUID, user_id tùy chọn, event_type, outcome, reason dạng mã, ip_address, user_agent giới hạn độ dài, provider, email_hash HMAC khi cần và created_at. Chỉ ghi trường cho phép. Giới hạn truy cập dữ liệu IP/thiết bị, không sao chép ra log ứng dụng.
- Ghi thành công/thất bại của đăng ký, đăng nhập, logout, thu hồi phiên, xác minh/đổi email, quên/reset/đổi mật khẩu, gắn/gỡ OAuth, mọi thay đổi và xác minh 2FA, tạo lại backup codes, khóa/mở khóa. Không lưu email thô, mật khẩu, cookie, token, TOTP hay backup codes trong audit. Auth dọn theo lô hằng ngày với `AUTH_AUDIT_RETENTION_DAYS=90`, chống chạy trùng, có index thời gian. Không dùng JobRunr.
- /healthz kiểm tiến trình, /readyz kiểm DB và migration. Đóng pool khi dừng. Secret chỉ qua môi trường local hoặc SOPS khi deploy. Không đưa vào Git, log, fixture, Bruno hay CI artifact.

## Nghiệm thu · Q24 B

Kiểm thử độc lập và xuyên service qua proxy với PostgreSQL 18 thật, mock OAuth, Mailpit và CI. Chi tiết từng ca trong [plan](../plans/2026-12-21-band-13-better-auth-session.md). Không dựng UI tạm. Ghi riêng kết quả OAuth thật khi owner cấu hình app. Mock không chứng minh cấu hình callback thật.

**Đã review** cách xử lý provider thiếu bằng chứng email, hợp đồng /me, phân quyền DB và cơ chế giới hạn phiên admin ở BAND-19. Đây là các chi tiết triển khai đề xuất. Việc chuyển ánh xạ từ BAND-19, mở rộng provider và phạm vi test đã được đồng bộ trên Kaneo.
