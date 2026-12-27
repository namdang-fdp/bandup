# ADR-002 — Xác minh phiên và cấp quyền nói live

Xác minh phiên **Accepted** (BAND-13, Q14) · Quyền admin **Accepted** (BAND-19) · Khóa tài khoản **Accepted** (BAND-34) · Token cho máy **Accepted** (BAND-100) · D7 **Accepted** (BAND-76) · 2026-12-21 · BAND-4

## Bối cảnh

JWT tự quản ở backend cũ không giải quyết phân quyền. JWT/JWKS giảm lượt gọi nhưng thêm cơ chế đồng bộ thu hồi. Cookie trên socket buộc ai-service hiểu phiên đăng nhập và vẫn cần kiểm gói.

## Quyết định

Better Auth standalone sở hữu schema auth. Spring chuyển riêng cookie phiên tới endpoint get-session nội bộ qua kênh tin cậy. Lấy user.id từ phiên hợp lệ, ánh xạ duy nhất qua identity.app_user.auth_user_id, kiểm trạng thái tài khoản, RBAC và quyền sở hữu ở backend. Không tin header user/role từ trình duyệt. Kiểm Origin và CSRF cho thao tác ghi dùng cookie. Ban đầu xác minh mỗi request. BAND-13 không cache. Nếu sau này có số liệu và owner duyệt, cache kết quả dương theo băm token tối đa 30 giây và không quá hạn phiên, bỏ qua cache cho admin, thanh toán và cấp vé. Phiên sai trả 401, thiếu quyền 403, auth lỗi trả 503.

**Quyền (BAND-19)** — Spring đọc role và permission từ schema identity ở mỗi request, không cache. `@PreAuthorize` kiểm permission, không kiểm tên role. Role ADMIN chỉ dùng được khi tài khoản đã bật 2FA và phiên đăng nhập chưa quá 12 giờ. Khi không đủ, chỉ mất quyền từ ADMIN, tài khoản vẫn học bình thường. `INITIAL_ADMIN_EMAIL` nhận ADMIN đúng một lần, ghi dấu ở `identity.role.bootstrapped_at`. Chi tiết trong [spec BAND-19](../superpowers/specs/2026-12-22-band-19-identity-rbac-design.md).

**Giới hạn tần suất (BAND-37)** — `SessionFilter` trừ một lượt của IP trước khi xác minh phiên, trả lại khi phiên hợp lệ, rồi trừ một lượt của người dùng. Trừ trước để request song song mang cookie giả không cùng lọt sang auth. Trả lại để những người chung một IP không tiêu lượt của nhau. `get-session` chỉ nhận request có `X-Auth-Service` đúng. Bộ đếm nằm trong bộ nhớ, chuyển sang Redis trước khi chạy backend thứ hai. Chi tiết trong [spec BAND-37](../superpowers/specs/2026-12-23-band-37-api-rate-limit-design.md).

**Quyền nội dung (BAND-21)** — Mọi tài khoản có role `USER` được `content:write`: soạn, nhập và gửi duyệt đề của chính mình. `content:review` đọc đề đã gửi và trả về, `content:publish` xuất bản và gỡ. Đề của người khác trả 404 như ID không tồn tại. Chi tiết trong [spec BAND-21](../superpowers/specs/2026-12-23-band-21-content-admin-design.md).

**Khóa tài khoản và đặt lại 2FA (BAND-34)** — Mã 2FA của admin đi kèm từng thao tác. Auth kiểm mã, thực hiện và ghi audit trong một transaction, Spring không tự xác minh mã. `auth.user.locked` là nguồn quyết định, `identity.app_user.status` là bản sao Spring ghi sau khi auth thành công. Nếu Spring ghi lỗi, tài khoản vẫn bị khóa ở auth và gọi lại là an toàn. Không thao tác được trên tài khoản đang giữ ADMIN hoặc của chính mình. Sau khi đặt lại 2FA, phiên mới chỉ dùng được để cài lại. Không dùng admin plugin của Better Auth. Chi tiết trong [spec BAND-34](../superpowers/specs/2026-12-23-band-34-admin-lock-design.md).

**Token cho máy (BAND-100)** — Script và agent gửi `Authorization: Bearer bup_…`. Database chỉ giữ SHA-256 của token: token là 32 byte ngẫu nhiên nên không cần băm chậm. Token chỉ mở `/api/v1/intake/**` và `/api/v1/mcp` (BAND-103), và chỉ có quyền `intake:send`, không mang quyền nào của người tạo. Mọi route khác trả 401.

`TokenFilter` đứng trước lớp CSRF. Request có header này được miễn kiểm `Origin` và CSRF, vì trình duyệt không tự gửi header đó, và cookie đi kèm bị bỏ qua: token sai không rơi xuống phiên đăng nhập. Lượt của IP bị trừ trước khi tra token và trả lại khi token đúng, như với phiên. Token mức nạp lớn chỉ tạo được trong phiên admin đã qua 2FA. Lúc dùng không có phiên nào, nên role ADMIN được đọc lại từ database ở mỗi request. Tài khoản bị khóa thì token hết tác dụng ngay.

**D7** (owner duyệt ngày 26/12/2026) — Chọn vé opaque một lần, TTL 30 giây. Spring kiểm phiên và gói rồi lưu băm vé gắn user, phiên, speaking session và scope vào Postgres. Client gửi vé trong frame đầu qua WSS sau kiểm Origin. AI đổi vé qua API nội bộ Spring có xác thực service, Spring tiêu thụ nguyên tử. Không đưa vé vào URL/log. Không nhận audio trước khi đổi vé. Mỗi 60 giây kiểm lại phiên và gói qua Spring, đóng khi mất quyền hoặc không xác minh được. Kết nối lại cần vé mới. Bản đầu ghi Redis. Backend chưa nối Redis trên production nên BAND-76 dùng Postgres, tiêu thụ vé bằng một `UPDATE` có điều kiện. Database chỉ giữ ID phiên đăng nhập, không giữ cookie: Spring hỏi auth theo ID đó. Hai lần liền không hỏi được thì đóng và trả lượt. Chi tiết trong [spec BAND-76](../superpowers/specs/2026-12-26-band-76-speaking-room-design.md).

## Hệ quả và kiểm chứng

Spring là điểm kiểm quyền duy nhất cho AI. Tăng độ trễ và phụ thuộc auth. Test hai lần đổi đồng thời chỉ một lần thành công, sai phòng, hết hạn, logout và hết gói giữa cuộc gọi.
