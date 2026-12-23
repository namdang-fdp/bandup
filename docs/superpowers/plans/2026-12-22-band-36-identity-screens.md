# BAND-36 — Kế hoạch triển khai màn hình tài khoản

**Owner đã duyệt Q1–Q3 trong [spec](../specs/2026-12-22-band-36-identity-screens-design.md) · 22/12/2026** · [Kaneo BAND-36](https://kaneo.dorriss.com/dashboard/workspace/L2xwoDH5loB5xcW8pEwbZ3zmA3uZALpN/project/qiwtlv5jjfkwisvajnkvunxy/task/hpaip3ljk6pe8i1bguv0zdxc)

Một nhánh `feature/band-36-identity-screens`, một PR trên fork. Các số dưới đây chỉ thứ tự làm và cách kiểm, trạng thái công việc theo Kaneo. Đường dẫn tính từ gốc repo.

## Hai đợt triển khai đã duyệt

**Đợt 1 · Giao diện trước.** Không chờ BAND-18. Dựng phần hiển thị và tương tác của bước 2–12, gồm cả admin. Dùng dữ liệu mẫu trong bộ nhớ, đánh dấu rõ chế độ xem thử. Chỉ mở khi chạy dev. Dùng bộ chuỗi vi/en tạm trong phạm vi tính năng. Không tạo phiên, gửi email, nhận token thật hay gọi API. Kiểm form, các trạng thái, điều hướng, bàn phím, desktop/mobile và bảo đảm production không phục vụ bản thử.

**Đợt 2 · Tích hợp sau BAND-18.** Làm bước 1, sau đó nối lần lượt các luồng đã dựng trong bước 2–12. Thay dữ liệu tạm và bộ chuỗi bằng hook và i18n thật. Thay cổng chặn development bằng kiểm tra phiên và quyền ở server trước khi mở route. Chạy đủ các mốc A–C và ma trận nghiệm thu. Kết quả xem thử không thay cho bằng chứng tích hợp.

## Trước khi nối API

1. Đọc lại comment và blockers của BAND-36. Kiểm tra [BAND-18](https://kaneo.dorriss.com/dashboard/workspace/L2xwoDH5loB5xcW8pEwbZ3zmA3uZALpN/project/qiwtlv5jjfkwisvajnkvunxy/task/ebbf6pmgx0pytplcvs75ifda) đã merge qua PR #21. Đồng bộ nhánh sau merge, rà thay đổi so với `55924db` (BAND-38), nhất là route, client, SSR, cookie, xử lý lỗi và test smoke.
2. Kiểm đường dẫn cùng origin tới Next, auth và Spring theo hướng dẫn mới của BAND-18. Proxy của worktree là `http://localhost:33604`, Mailpit `http://localhost:33602`. Dùng [Compose dev](../../../compose.dev.yml) theo [README](../../../frontend/README.md).
3. Dùng hai browser context độc lập, tài khoản thử và mailbox riêng. Kiểm các callback đã đăng ký cho Google và Facebook trên origin test. Cấu hình provider local còn trống khi lập kế hoạch. Không đưa khoá vào frontend, tài liệu hay log. Nếu chưa có môi trường OAuth thật, vẫn kiểm được callback bằng fixture cách ly. Ghi rõ phần chưa xác minh và để mở ca OAuth thật.
4. Theo [frontend/README](../../../frontend/README.md), giữ page mỏng ở `frontend/src/app`. Dùng chung `frontend/src/features/identity` với BAND-18. Đưa logic đặc thù vào `api/`, `components/`, `hooks/`, `schemas/` khi cần. Trang ghép các feature qua giao diện công khai. Không để component chung import feature.

## Thứ tự và điều kiện hoàn thành

Trong từng bước, viết test hành vi trước, thêm chuỗi vi/en cùng UI và chạy lại test liên quan. Dùng Vitest ở `frontend/tests/unit` theo cấu trúc source. Tên file mới có thể đổi để khớp BAND-18.

### A. Tạo và kết thúc phiên cơ bản

| Bước | Phạm vi | Kiểm tra trước khi đi tiếp |
|---|---|---|
| 1. Kết quả điều hướng | [Gateway](../../../auth/src/http/gateway.ts), helper mới trong `auth/src/http`, [test tích hợp](../../../auth/tests/integration/auth.test.ts), [test qua proxy](../../../auth/tests/cross.ts), [README](../../../auth/README.md). Ánh xạ kết quả Q3 sau khi audit, tách HTML và JSON bằng Accept | Test bốn GET, thành công, sai/hết proof, yêu cầu xác minh, 2FA, huỷ và lỗi dịch vụ. Kiểm 303, Location nội bộ, không mang query bí mật, đủ mọi cookie, no-store và no-referrer. API và Bruno vẫn nhận JSON. Không mở thêm endpoint |
| 2. Đăng nhập email | `frontend/src/app/(identity)/(auth)/auth/login`, layout, `features/identity` và bộ dịch BAND-18. Tạo khung dùng chung từ [Login](../../../design/screens/Login.dc.html) và [tokens](../../../design/system/tokens.css). Dùng React Hook Form, Zod và adapter fetch riêng cho JSON auth | Đúng thông tin đến nhánh phiên hoặc 2FA. Sai thông tin ở nguyên form. Test loading, gửi hai lần, lỗi 401/403/429/503, mạng, bàn phím, màn nhỏ và vi/en. Không ghi log body |
| 3. Tài khoản và đăng xuất | `(workspace)/account`, menu Sidebar, lối vào từ `(public)`, cơ chế phiên của BAND-18 và [smoke](../../../frontend/tests/smoke.ts). Dọn khoá v1, đọc `/auth/me` qua client Spring. TanStack Query giữ dữ liệu server. Khi mất phiên, huỷ và xoá truy vấn cá nhân, làm mới điều hướng và các tab | Khách không thấy nội dung riêng khi truy cập trực tiếp. Đăng xuất ở tab A, kiểm tab B, Back, refresh và API trả 401. Không làm mất preference sidebar. Smoke kiểm redirect của trang riêng bằng chế độ manual, tránh coi trang đăng nhập cuối chuỗi là 200 của trang riêng |

**Mốc A.** Dùng tài khoản đã xác minh qua proxy. Kiểm được vòng đăng nhập → tài khoản → đăng xuất bằng cả hai ngôn ngữ. Nếu SSR hay CSRF khác dự kiến, đối chiếu với BAND-18 trước khi mở rộng luồng.

### B. Đăng ký, khôi phục và mục tiêu

| Bước | Phạm vi | Kiểm tra trước khi đi tiếp |
|---|---|---|
| 4. Đăng ký và xác minh | Sau 1–3, thêm `(auth)/auth/register`, `verify-email`, form, schema và trạng thái thư trong `features/identity` | Mailpit nhận thư. Mở link không thấy JSON. Trình duyệt đã đăng ký vào thẳng trang mục tiêu, trình duyệt khác không có phiên. Thử gửi lại, link dùng hai lần, hết hạn, mở tab mới và đăng nhập sau xác minh |
| 5. Quên và đặt lại | Sau 2–3, thêm `(auth)/auth/forgot-password`, `(auth)/reset-password`, helper đọc fragment và hai form. Giữ URL thư do auth phát | Kiểm fragment biến mất trước request, kể cả React Strict Mode. Tải lại không khôi phục token. Kiểm link sai, dùng lại, mật khẩu không trùng, thành công và phiên cũ bị từ chối |
| 6. Hồ sơ và mục tiêu | Sau 3, hoàn thiện `(workspace)/account`, `account/goal`, dùng chung form và schema trong `features/identity`. Dùng hook hồ sơ và locale của BAND-18. Làm mới tên ở menu sau lưu | Thử bỏ qua, xoá mục tiêu, đổi VSTEP/IELTS, lỗi ngày hoặc múi giờ, huỷ và tải lại. Kiểm PUT đủ sáu trường, không kèm uiLocale. Hai phiên đổi locale không ghi đè khi lưu form cũ |

**Mốc B.** Tạo người học mới qua Mailpit, đăng nhập, chọn mục tiêu, đổi tiếng và khôi phục mật khẩu. So lại các màn tự dựng với [coverage](../../../design/coverage.md). Bước 5 và 6 độc lập sau khi có phiên cơ bản.

### C. Bảo mật, OAuth và quản trị

| Bước | Phạm vi | Kiểm tra trước khi đi tiếp |
|---|---|---|
| 7. Phiên | Sau 3, thêm `(workspace)/account/security`, API `manage/list`, danh sách phiên và dialog thu hồi trong `features/identity` | Hai context A/B. A thu hồi B, B mất quyền ở request sau, A vẫn dùng được. Thu hồi chính mình hoặc tất cả quay về đăng nhập. Không báo thành công khi lỗi |
| 8. Bật và kiểm 2FA | Sau 7, form enroll/enable, QR cục bộ, `(auth)/auth/2fa` và trường mã dùng chung. Nếu cần thư viện QR, kiểm giấy phép và cập nhật lockfile | Mã sai hoặc hết hạn không bật 2FA. Hiện đúng 10 mã khi thành công. Không có phiên mới trước khi vượt thử thách. Thử dán TOTP và dùng một mã dự phòng hai lần |
| 9. Quản lý yếu tố và mật khẩu | Sau 8, form xác minh lại, cấp lại mã, tắt 2FA, đặt/đổi mật khẩu. Làm mới trạng thái bảo mật và quyền sau thao tác | Mã cũ bị vô hiệu, phiên khác mất quyền khi xoay mã hoặc đổi mật khẩu. Sai mật khẩu xác minh không đẩy người dùng ra khỏi phiên hợp lệ |
| 10. Đổi email | Sau 1, 4 và 9, form email mới, mở rộng trang kết quả thư cho `completed` | Thử hai thứ tự xác nhận. Thư thứ nhất chưa đổi email. Sau thư thứ hai, mọi phiên cũ mất quyền. Link lặp, hết hạn và tài khoản còn liên kết OAuth có thông báo phù hợp |
| 11. OAuth | Sau 1, 4, 7 và 8, gắn nút trên đăng nhập, đăng ký, bảo mật và hoàn thiện callback. Dùng chung trạng thái chờ thư, 2FA và lỗi. Thêm fixture riêng cho Google/Facebook nếu cần | Kiểm từng provider, gồm huỷ, thiếu email, email chưa được xác nhận, khác trình duyệt, 2FA, link/unlink, bảo vệ phương thức cuối và yêu cầu đăng nhập OAuth gần đây. Phân biệt kiểm thử thật với fixture GitHub sẵn có |
| 12. Admin đã duyệt theo Q1 | Sau 3 và 8, thêm `(workspace)/admin/users`, kiểm quyền phía server, API danh sách, bảng và dialog trong `features/identity`. Dùng [hợp đồng hiện có](../../../backend/src/main/java/com/bandup/modules/identity/controller/AdminUserController.java) | Kiểm trực tiếp URL, HTML và API ở cả bốn trạng thái adminAccess. Test phân trang, danh sách rỗng, cấp/gỡ, tự sửa, mất quyền giữa lúc mở dialog, 403/404/409. Người học không mất phiên |

**Mốc C.** Chạy lại ma trận dưới đây trên bản build qua proxy. Không sửa Spring, schema, chính sách cấp phiên hoặc proxy để né lỗi kiểm thử. Nếu phát hiện lệch hợp đồng, ghi rõ bằng chứng và cập nhật spec trước khi đổi ranh giới.

## Ma trận nghiệm thu

Mỗi hàng chạy riêng cho **vi và en**. Dùng trình duyệt thật qua proxy, ghi kết quả theo mã ca, locale, trình duyệt, kích thước, commit và cách tạo điều kiện thử. Không đưa email thật, cookie, mã, QR hoặc link trong thư vào bằng chứng.

| Ca | Thao tác | Kết quả quan sát được |
|---|---|---|
| I1–I2 | Đăng ký, chờ, gửi lại, mở thư, thử lại link, đặt hoặc bỏ qua mục tiêu | Có trang kết quả, không tự cấp phiên, dữ liệu mục tiêu khớp sau đăng nhập và reload |
| I3 | Email đúng/sai/chưa xác minh. Đăng nhập và liên kết thật lần lượt với Google, Facebook, GitHub | Các nút khớp với provider đã cấu hình. Callback dẫn về UI, nhánh chờ thư và 2FA hoạt động, có thể huỷ và thử lại |
| I4 | Bật, xác minh TOTP, thử mã dự phòng, cấp lại, tắt 2FA | Chưa xác minh không vào được bằng phiên mới, mã đã dùng hoặc đã thay không dùng lại được |
| I5–I6 | Xin link, kiểm URL trước gửi form, Back, reload, quá hạn, dùng lại, đổi mật khẩu | Không còn fragment trong lịch sử trang vừa mở, token chỉ gửi trong body, phiên cũ bị từ chối, đăng nhập lại được |
| I7 | Sửa hồ sơ và đổi ngôn ngữ ở hai context, kể cả uiLocale null, lỗi lưu và SSR | Đúng hồ sơ sau tải lại, AI và UI độc lập, không chớp dữ liệu người trước hoặc sai ngôn ngữ |
| I8 | Đổi email, mật khẩu, liên kết và gỡ provider. Đăng xuất, thu hồi từng phiên và tất cả | Đúng điều kiện xác minh. Kiểm ngay `GET /api/v1/auth/me` của phiên vừa mất trả 401, phiên được giữ trả 200. Không còn dữ liệu riêng sau Back |
| I9 | URL admin và API với khách, USER, người duyệt đề, ADMIN thiếu 2FA, quá 12 giờ và đủ điều kiện | Không lộ bảng khi thiếu quyền. Đúng người mới thay được role, mất quyền có hiệu lực ở request tiếp theo |
| I+ | Kích hoạt 401, 403, 429, 503 và offline. Kiểm menu, bàn phím, màn 360px và 1440px | Có thông báo đúng ngữ cảnh, hạn gửi lại đúng, không tự gửi lại, không tràn chữ. Ghi rõ lỗi nào được mô phỏng |

## Lệnh kiểm tra và bàn giao

Chạy từ gốc sau khi triển khai với Bun, Node 24, JDK 25 và Docker. Kiểm kiểu sinh và chạy proxy theo BAND-18.

```sh
(cd frontend && bun install --frozen-lockfile && bun run lint && bun run check-types && bun run test && bun run build && bun run test:smoke)
(cd auth && bun install --frozen-lockfile && bun run lint && bun run format:check && bun run typecheck && bun run test:unit && bun run build)
(cd backend && sh mvnw -B verify)
(cd auth && bun run test:cross)
(cd frontend && bun run api:types && git diff --exit-code src/lib/api/schema.d.ts)
docker compose build migrate backend
docker compose -f compose.yml -f compose.dev.yml up -d --no-build proxy frontend
# Khi bản build đã chạy sau proxy của worktree
(cd frontend && SMOKE_URL=http://localhost:33604 bun run test:smoke)
git diff --cached --check
git diff --cached --stat
```

[Cross-test](../../../auth/tests/stack.sh) dùng stack cách ly và cần JAR backend. Smoke chỉ kiểm HTTP. Hai bộ này không thay thế ma trận trình duyệt. Rà link, đường dẫn, toàn bộ staged diff, dữ liệu cá nhân và bí mật trước commit. Không stage file môi trường. Ghi quyết định đã duyệt và khác biệt design vào Git, cập nhật bằng chứng tiến độ trên Kaneo. Khi được yêu cầu, chỉ push nhánh task lên `origin` của `namdang-fdp/bandup`. PR tiếng Anh ghi BAND-36, phạm vi, kiểm tra đã chạy, hạn chế và điểm còn chờ duyệt. Owner review và merge.
