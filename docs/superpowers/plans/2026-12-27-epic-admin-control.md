# Epic Bảng điều khiển admin: bàn giao

**27/12/2026 · BAND-104 + BAND-98 · nhánh `feature/band-104-admin-control` · PR vào `main` của `namdang-fdp/bandup`.**

**Mục tiêu:** owner tự bật, tắt, giới hạn từng tính năng và nhìn được tiền ra, tiền vào ngay trên web. Không sửa biến môi trường, không deploy lại.

**Vì sao làm bây giờ:** mọi công tắc đang nằm trong `deploy/compose.prod.yaml`. Azure Speech miễn phí chỉ nghe một người cùng lúc, 5 giờ mỗi tháng, nên owner cần mở phòng nói **cho riêng mình**. Epic này phải xong trước khi đón người dùng.

## Bước đầu: dừng để owner duyệt

Viết spec (tiếng Việt, `docs/superpowers/specs/`) và bản vẽ màn hình. **Chưa code cho tới khi owner duyệt cả hai.** Đọc trước: `AGENTS.md`, `backend/AGENTS.md`, `frontend/README.md`, mô tả BAND-104 và BAND-98 trên Kaneo, [ADR-002](../../adr/002-session.md), [ADR-005](../../adr/005-ai.md), [ADR-014](../../adr/014-study-rooms.md), `design/screens/AdminOverview.dc.html`.

## Đã có sẵn (kiểm lại với code)

- `RoomSwitchPolicy`: mọi controller phòng học hỏi nó qua `@PreAuthorize`. Đọc `ROOM_ENABLED`, `ROOM_VIDEO_ENABLED`. Web hỏi `/rooms/features`, nhớ 10 phút.
- `ROOM_VIDEO_CAP_GB` (900) và `ROOM_AUDIO_CAP_GB` (980) mỗi tháng. Cloudflare cho miễn phí 1.000 GB.
- Phòng nói và các tính năng AI khác **chưa có công tắc** trên web.
- `ai-service`: sổ chi phí từng lượt, `GET /costs?from=&to=` trả tổng theo tính năng, nhà cung cấp, model (có `unconfirmedCost`). Spring chưa gọi API này. Chưa có số theo ngày, theo người, hay số lượt lỗi.
- Cảnh báo Discord khi chạm `AI_MONTHLY_ALERT_USD`, tháng tính theo UTC, không chặn lượt nào.
- `billing`: đơn, hoàn tiền, gói, lượt đã dùng, trang `/admin/orders`. Tháng theo giờ Việt Nam.
- Quyền `user:manage` chỉ có ở ADMIN, kèm MFA và phiên đăng nhập dưới 12 giờ.

## Phải làm

**A. Công tắc và giới hạn (BAND-104)**
1. Mỗi tính năng có ba mức: **tắt, chỉ admin, mọi người**. Tối thiểu: phòng học, cuộc gọi, phòng nói, từng tính năng AI. Có một nút tắt hết AI.
2. Chỉnh được hai trần GB và ngưỡng cảnh báo tiền AI.
3. Có hiệu lực trong vài giây, còn nguyên sau khi khởi động lại. Ghi lại ai đổi, đổi gì, lúc nào, và xem được lịch sử đó.
4. Tắt thì menu ẩn, API và WebSocket đều từ chối. Mức "chỉ admin": người khác không thấy và không gọi được.
5. Server là nơi chặn. Web chỉ ẩn cho gọn.

**B. Tiền và chi phí (BAND-98)**
1. Chi phí AI hôm nay, tháng này, theo ngày, theo tính năng, so với ngưỡng. Số lượt lỗi. Ai dùng nhiều nhất.
2. Tiền thu theo tháng, hoàn tiền, số người theo gói, thu trừ chi phí AI. Ghi rõ tỷ giá đang dùng.
3. Mức dùng các gói miễn phí: GB cuộc gọi và số giờ Azure Speech của tháng.

Một nơi lưu cấu hình, một khu admin cho cả A và B.

## Chỗ dễ sai

- **`CallClockJob` và `StudyClockJob` chỉ chạy nếu công tắc đã bật lúc backend khởi động.** Bật từ web khi đang chạy thì không có gì đếm GB, và trần không có tác dụng: có thể phát sinh tiền Cloudflare. Phải sửa và có test.
- Phòng nói là WebSocket thẳng vào `ai-service`, không qua Spring. Chặn ở chỗ Spring cấp vé vào phòng, và xét buổi đang chạy.
- Đọc cấu hình lỗi thì không được tự mở tính năng tốn tiền.
- Tắt một tính năng AI khi đang có việc trong hàng đợi: người học không mất bài, không mất lượt.
- Số chi phí của ai-service theo UTC, `billing` theo giờ Việt Nam. Cộng thẳng hai số là sai ở đầu và cuối tháng.
- Hiện "ai dùng nhiều nhất" nhưng không hiện nội dung bài làm.

## Chốt trong spec, kèm đề xuất

- Tắt giữa chừng thì ngắt ngay hay cho làm nốt. Đề xuất: phòng nói làm nốt, cuộc gọi ngắt ngay.
- Có trần cứng tiền AI mỗi tháng không. Đề xuất: có, kèm vài mốc cảnh báo.
- Biến môi trường còn vai trò gì. Đề xuất: chỉ là giá trị ban đầu.
- Cấu hình nằm ở module nào. Module mới thì cần ADR và một schema mới trên production, ghi bước tạo vào `deploy/README.md`.
- Tháng tính theo giờ nào. Quyền dùng trang: dùng quyền có sẵn hay thêm quyền mới.
- Rà mọi biến môi trường, liệt kê biến nào đưa lên trang. Khoá bí mật ở lại SOPS: không hiện, không sửa trên web.

## Môi trường và khoá

Worktree `BAND-104-admin-control` đã có `.env`, cổng 40400 đến 40408 (web qua proxy: `http://localhost:40404`).

**Không cần xin khoá nào.** `.env` chép đủ từ bản gốc nên có sẵn khoá thật của payOS và Cloudflare. Vì vậy:

- Giữ `AI_PROVIDER=fake`. Không tạo đơn payOS. Số liệu tiền lấy từ dữ liệu tự tạo trong database.
- Cuộc gọi **không có nhà cung cấp giả ngoài test**. Kiểm bộ đếm GB và hai trần bằng test với provider giả. Trên trình duyệt chỉ gọi thử ngắn, vì cuộc gọi đi qua Cloudflare thật và tính vào 1.000 GB.
- Không in giá trị trong `.env`. Nhớ là `docker compose config` cũng in ra giá trị.
- Bản build nặng chạy qua `flock ~/.cache/bandup-heavy.lock <lệnh>`. Máy có 14 GB RAM.

## Ranh giới với epic Thi thử (đang chạy trên cloud)

| | Admin (bạn) | Thi thử |
|---|---|---|
| Migration | `identity` từ V11, `billing` từ V6, `room` từ V6, hoặc schema mới | `practice` từ V11 |
| Không đụng | `practice/attempt`, màn thi, migration của `practice` | module `intake`, `deploy/` |

- Phần chặn phòng nói nằm trong `practice/speaking`: sửa ít nhất có thể, vì Thi thử cũng gọi vào đó. Phòng nói bị tắt phải trả lỗi mà bên gọi hiểu được.
- Cả hai cùng sửa `openapi.json`, `schema.d.ts`, `vi.json`, `en.json`, thanh bên. PR merge sau kéo `main` về rồi sinh lại, không gộp tay file sinh tự động.

## Nghiệm thu

- Đổi công tắc trên trình duyệt: tài khoản thường và admin thấy đúng theo ba mức, trong vài giây.
- Bật cuộc gọi lúc backend đang chạy thì đếm GB và hai trần hoạt động.
- Người không có quyền không thấy và không gọi được API nào.
- Số trên trang khớp với sổ chi phí và bảng đơn. Có test, gồm cả ngày giáp tháng.
- Biểu đồ dùng shadcn/recharts. Đủ `vi` và `en`, bàn phím, rộng 390 px.

## Luật chung

1. Một PR cho cả epic. Luôn chỉ rõ repo: `gh pr create --repo namdang-fdp/bandup --base main`. Không push upstream, không merge, không push `main`, không tag.
2. GitHub viết tiếng Anh, `docs/` viết tiếng Việt. Commit nhỏ, kiểu conventional, có mã `BAND-104` hoặc `BAND-98`.
3. JPA, không SQL thô trong code Java. SQL migration nhiều dòng, từ khoá viết hoa. Không sửa migration đã có trong `main`.
4. Kiểm trước khi báo xong: `sh mvnw verify` ở `backend`; `lint`, `check-types`, `test`, `build` ở `frontend`; test của `ai-service` nếu có sửa. Không in được bằng chứng nào thì ghi rõ là chưa kiểm.

**Xong khi:** PR xanh CI, có ảnh màn hình, danh sách điểm đã chốt, các bước cần làm trên VPS và phần chưa kiểm.
