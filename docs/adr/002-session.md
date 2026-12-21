# ADR-002 — Xác minh phiên và cấp quyền nói live

Xác minh phiên **Accepted** (BAND-13, Q14) · D7 **Proposed** · 2026-12-21 · BAND-4

## Bối cảnh

JWT tự quản ở backend cũ không giải quyết phân quyền. JWT/JWKS giảm lượt gọi nhưng thêm cơ chế đồng bộ thu hồi. Cookie trên socket buộc ai-service hiểu phiên đăng nhập và vẫn cần kiểm gói.

## Quyết định

Better Auth standalone sở hữu schema auth. Spring chuyển riêng cookie phiên tới endpoint get-session nội bộ qua kênh tin cậy. Lấy user.id từ phiên hợp lệ, ánh xạ duy nhất qua identity.app_user.auth_user_id, kiểm trạng thái tài khoản, RBAC và quyền sở hữu ở backend. Không tin header user/role từ trình duyệt. Kiểm Origin và CSRF cho thao tác ghi dùng cookie. Ban đầu xác minh mỗi request. BAND-13 không cache. Nếu sau này có số liệu và owner duyệt, cache kết quả dương theo băm token tối đa 30 giây và không quá hạn phiên, bỏ qua cache cho admin, thanh toán và cấp vé. Phiên sai trả 401, thiếu quyền 403, auth lỗi trả 503.

**D7** — Chọn vé opaque một lần, TTL 30 giây. Spring kiểm phiên và gói rồi lưu băm vé gắn user, phiên, speaking session và scope vào Redis. Client gửi vé trong frame đầu qua WSS sau kiểm Origin. AI đổi vé qua API nội bộ Spring có xác thực service, Spring tiêu thụ nguyên tử. Không đưa vé vào URL/log. Không nhận audio trước khi đổi vé. Mỗi 60 giây kiểm lại phiên và gói qua Spring, đóng khi mất quyền hoặc không xác minh được. Kết nối lại cần vé mới.

## Hệ quả và kiểm chứng

Spring là điểm kiểm quyền duy nhất cho AI. Tăng độ trễ và phụ thuộc auth. Test hai lần đổi đồng thời chỉ một lần thành công, sai phòng, hết hạn, logout và hết gói giữa cuộc gọi.
