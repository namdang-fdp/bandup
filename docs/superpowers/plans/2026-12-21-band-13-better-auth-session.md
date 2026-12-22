# BAND-13 — Kế hoạch triển khai Better Auth và Spring Session Adapter

**Owner đã duyệt · 21/12/2026** · [Spec và 24 quyết định](../specs/2026-12-21-band-13-better-auth-session-design.md) · [Kaneo](https://kaneo.dorriss.com/dashboard/workspace/L2xwoDH5loB5xcW8pEwbZ3zmA3uZALpN/project/qiwtlv5jjfkwisvajnkvunxy/task/qtuqryjugou9i5gl3wz1u6wv)

Một nhánh `feature/band-13-better-auth-session`, một PR tiếng Anh. Các đường dẫn dưới đây tính từ gốc repo. Thư mục auth/ và lệnh Bun dưới đây là đầu ra dự kiến. Xem [hướng dẫn chạy](../../../auth/README.md) và bằng chứng trên Kaneo.

## 0. Chốt phạm vi

- [ ] Đọc lại comment và dependency BAND-13/19. Sau review, đồng bộ trên Kaneo phần mở rộng OAuth, /me, ánh xạ đồng thời chuyển sang BAND-13 và phạm vi còn lại của BAND-19. Ghi các việc hoãn, đặc biệt rate limiting trước khi phát hành công khai.
- [ ] Cập nhật [ADR-002](../../adr/002-session.md) và [mục lục ADR](../../adr/README.md) phân biệt phần phiên đã duyệt với D7 chưa duyệt. Đồng bộ [target](../../architecture/target.md) và [database](../../architecture/database.md) cùng thay đổi ranh giới. Không sửa legacy hoặc mở rộng sang UI.
- [ ] Mỗi bước viết test thấy lỗi trước khi triển khai, sau đó chạy lại và ghi bằng chứng đã lọc secret. Mỗi commit xử lý một thay đổi, thông điệp tiếng Anh có BAND-13. Tuân thủ [backend/AGENTS.md](../../../backend/AGENTS.md), chạy `cd backend && sh mvnw spotless:apply` trước mỗi commit triển khai, kiểm tra diff trước khi stage.

## 1. Chứng minh khả năng trì hoãn OAuth trước khi port RoleCue

- [ ] Tạo auth/package.json, bun.lock, tsconfig strict và cấu hình Vitest. Ghim phiên bản Bun, Better Auth và pg sau kiểm tra tương thích.
- [ ] Dựng fixture PostgreSQL 18 và provider giả trong auth/tests/integration. Tạo user đã bật TOTP, chạy callback cho cả liên kết đã có và liên kết mới cùng email. Tạm dừng trước TOTP rồi kiểm trực tiếp session/account bằng role test của auth và gọi get-session qua HTTP.
- [ ] Chứng minh chưa có session mới hoặc liên kết mới. Sau mã hợp lệ chỉ có một phiên và đúng liên kết. Thử lại với hai lần hoàn tất đồng thời, callback phát lại, sai state, sai trình duyệt, quá 5 phút và user bị khóa trong lúc chờ.
- [ ] Kiểm tra cả OAuth-only enrollment, đường tự đăng nhập sau xác minh email, API link trực tiếp và khả năng chuyển tiếp cookie gia hạn. Nếu không thể trì hoãn cả hai lần ghi qua API hỗ trợ, ghi kết quả và trình phương án thay thế trước khi tiếp tục phần phụ thuộc. Không vá thư viện hoặc hạ yêu cầu Q23.

## 2. Schema, quyền và runtime

- [ ] Tách credentials trong [compose.yml](../../../compose.yml), bổ sung bước cấp quyền có thể chạy lại trên volume mới và volume BAND-12. Tạo schema auth trước khi khởi động Spring. Kiểm tra quyền mặc định PUBLIC và search_path. Không đổi V1 hay dùng tài khoản khởi tạo DB làm runtime.
- [ ] Tạo auth/migrations/ và lệnh `bun run db:migrate`. Khóa khi migrate, kiểm version/checksum, rollback khi lỗi. Đối chiếu schema sinh từ cấu hình plugin với SQL đã review. Test DB sạch, chạy lại, nâng phiên bản từ fixture trước, checksum sai, hai migrator đồng thời.
- [ ] Một role `bandup_app` cho cả hai service (owner đổi ngày 22/12/2026). Spring vẫn migrate chín schema. Chạy lại test BAND-12 với schema auth tồn tại, giữ kiểm đếm 63 bảng nghiệp vụ.
- [ ] Tạo auth/src/env.ts, server.ts, handler.ts, auth.ts, options.ts, .env.example và Dockerfile. Kiểm startup khi thiếu secret/cặp OAuth, DB mất kết nối, migration chậm phiên bản, health/readiness và SIGTERM. Dùng dữ liệu giả, không sao chép .env hoặc cert RoleCue.

## 3. Email, audit và phiên cơ bản

- [ ] Tạo auth/src/email/, audit-log.ts và tác vụ dọn hằng ngày. Dùng Mailpit bắt email vi/en, mock lỗi Resend, kiểm URL origin, escape nội dung và giới hạn trường audit. Test retention ngay hai phía mốc 90 ngày, chạy lặp và song song.
- [ ] Thực hiện đăng ký, xác minh, đăng nhập, quên/reset và đổi mật khẩu. Test độ dài 7/8/128/129, Unicode, email chưa xác minh, link hết hạn/dùng lại, phản hồi quên mật khẩu đồng nhất. Kiểm tra token không xuất hiện trong audit, log hoặc báo lỗi.
- [ ] Dùng đồng hồ kiểm soát được để kiểm phiên 30 ngày, gia hạn sau 24 giờ, không hồi sinh sau hết hạn. Mở hai trình duyệt độc lập, xem/thu hồi phiên của mình, thử thu hồi phiên người khác. Kiểm ma trận giữ hoặc hủy phiên theo spec, kể cả khi client yêu cầu bỏ qua thu hồi.

## 4. OAuth, 2FA và quản lý tài khoản

- [ ] Áp dụng kết quả bước 1 cho Google, Facebook và GitHub. Chạy cùng bộ ca cho ba provider với email khớp, khác, thiếu, chưa xác minh, tài khoản local chưa xác minh, trùng email và hai callback đồng thời. Kiểm tra không gắn nhầm user, không tạo bản sao.
- [ ] Triển khai yêu cầu tạm một lần, TOTP và backup codes. Test mật khẩu lẫn OAuth, mã sai/hết hạn, tái dùng mã dự phòng, tạo lại bộ mã, bật/tắt 2FA, cố bỏ qua qua endpoint mặc định. Kiểm tra không có cookie phiên mới trước xác minh.
- [ ] Test đặt mật khẩu lần đầu, gỡ phương thức cuối cùng kể cả hai request song song, đổi email khi còn provider cũ, thiếu một xác nhận, đổi đích giữa chừng, trùng email và xác nhận đủ hai phía kèm MFA. Xác nhận giữ ID và thu hồi phiên.
- [ ] Chuẩn bị thao tác nội bộ khóa/mở khóa, thu hồi và reset 2FA. Test thiếu danh tính service, thiếu bằng chứng admin xác thực lại, reset thiếu lý do, session cũ và backup codes cũ vô hiệu. Giữ đường gọi quản trị đóng đến BAND-19. Tắt tự xóa và kiểm tra không có đường reset đặc biệt cho admin duy nhất.

## 5. Spring và identity

- [ ] Dưới backend/src/main/java/com/bandup, bổ sung cổng xác minh ở common/security, HTTP adapter ở infrastructure và luồng xử lý tại modules/identity. Dùng RestClient có timeout, không theo redirect. Test upstream giả ghi nhận đúng một cookie, không nhận header giả, JWT hay cookie khác. Test response null, JSON lỗi, timeout, 5xx và Set-Cookie bất hợp lệ.
- [ ] Mở rộng [SecurityConfiguration](../../../backend/src/main/java/com/bandup/common/security/SecurityConfiguration.java) và CommonError, giữ envelope và deny-by-default. Test 401/403/503, health, route lạ, Origin sai, thiếu hoặc sai CSRF trên endpoint ghi trong fixture test. Chạy lại bộ contract BAND-11.
- [ ] Dùng JPA/Hibernate trong repository identity (owner đổi ngày 22/12/2026, thay cho JDBC). Đề xuất chờ review: `ddl-auto=validate` sau khi Flyway chạy xong, không bọc transaction ngoài ở service.impl. Hai request đầu song song cùng auth_user_id phải trả cùng UUID và chỉ một hàng. Kiểm tên trống, tên đã sửa, SUSPENDED, DELETED, lỗi DB, không tự sinh role/profile. Không giữ transaction khi gọi HTTP.
- [ ] Bổ sung controller /api/v1/auth/me, DTO record, OpenAPI và [Bruno](../../../backend/bruno/). Kiểm response chính xác, no-store và không lộ dữ liệu phiên. Kiểm Lombok, constructor injection, import và ranh giới qua Modulith/ArchUnit.

## 6. Proxy, kiểm thử xuyên service và CI

- [ ] Bổ sung Caddy local, Mailpit, auth, migration và cấu hình mạng trong Compose. Chuyển cổng host 3000 sang Caddy, giữ frontend ở mạng nội bộ. Ghi hướng dẫn core_nginx, biến môi trường và sáu callback. Không chạy script deploy.
- [ ] Tạo `bun run test:cross` trong auth/ chạy qua Caddy với auth, Spring, PostgreSQL 18 và Mailpit thật. Dùng cookie jar độc lập. Luồng chính phải chạy được khi chưa có app OAuth thật.

| Ca nghiệm thu | Bằng chứng tự động |
|---|---|
| Đăng ký → xác minh → login → /me hai lần | 200 cùng UUID, một app_user, không cache kết quả xác minh |
| Logout, gửi lại cookie cũ, hết hạn | 401 ở request kế tiếp, không cấp lại phiên |
| Dừng auth với cookie còn hạn, khởi động lại | 503 không xóa cookie, sau phục hồi /me trả 200 |
| Giả header user, role, service hoặc đổi Origin | Không cookie trả 401 trên /me, có cookie chỉ nhận đúng user, ghi trái phép trả 403 |
| Phiên hợp lệ nhưng app_user bị đình chỉ/xóa | 403 và trạng thái DB không đổi |
| OAuth giả → chờ TOTP → hoàn tất | /me trả 401 rồi 200, không ghi liên kết sớm, chỉ một lần hoàn tất thành công |
| Gia hạn qua Spring | Cookie mới giữ đúng thuộc tính, không chuyển cookie ngoài danh sách |

- [ ] Cập nhật [CI](../../../.github/workflows/ci.yml) gồm bộ lọc đường dẫn, job auth, cross-service và job tổng hợp. Thay đổi auth, backend, Compose, proxy hoặc workflow phải kích hoạt đúng job liên quan. Không yêu cầu secret production. Kiểm cả PR chỉ sửa docs và trường hợp job bắt buộc lỗi.
- [ ] Từ auth/ chạy `bun install --frozen-lockfile`, `bun run lint`, `bun run typecheck`, `bun run test:unit`, `bun run test:integration`, `bun run build` và `bun run test:cross`. Từ backend/ chạy `sh mvnw -B verify`. Kiểm Compose bằng `docker compose config --quiet`, build image và chạy lại từ DB test sạch.

## 7. Bàn giao

- [ ] README tiếng Anh hướng dẫn local, migration, cấu hình provider, phục hồi và rollback. Nếu migration lỗi, dừng rollout, kiểm history và sửa bằng migration tiếp theo. Thử restore trước thay đổi phá tương thích. Chỉ rollback image khi schema còn tương thích.
- [ ] Khi có app thật, kiểm riêng từng provider với callback đã đăng ký, từ chối consent, email thiếu, liên kết và MFA. Ghi rõ từng ca chưa chạy nếu thiếu credentials. Không đưa secret vào PR.
- [ ] Kiểm link, đường dẫn, staged diff và secret. Ghi bằng chứng trên Kaneo và PR tiếng Anh với phạm vi BAND-13/19, hạn chế, quyết định còn mở và kết quả từng suite. Chỉ push nhánh task lên fork origin khi được yêu cầu. Owner review và merge.
