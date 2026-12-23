# BAND-37 — Rate limit cho API Spring

**Owner đã duyệt · 23/12/2026** · [Kaneo BAND-37](https://kaneo.dorriss.com/dashboard/workspace/L2xwoDH5loB5xcW8pEwbZ3zmA3uZALpN/project/qiwtlv5jjfkwisvajnkvunxy/task/ola9qdug6at811wdocdr3fo0) · [Kế hoạch triển khai](../plans/2026-12-23-band-37-api-rate-limit.md)

Task này chặn BAND-24 (chấm AI và phiên nói).

## Task này làm gì

Chặn gọi API dồn dập, cho mọi route `/api/v1`, kể cả route mà BAND-22 và BAND-49 sắp thêm. Người gọi quá nhanh nhận 429 kèm số giây phải chờ. Đây không phải hạn mức gói học (BAND-23) và không trừ lượt của ai.

## Hiện trạng

- **Đã có từ BAND-20.** [RateLimiter](../../../backend/src/main/java/com/bandup/infrastructure/ratelimit/RateLimiter.java) dùng Bucket4j 8.23.0 và Caffeine, đếm theo người dùng, theo phút và theo ngày. Hai chỗ đang dùng: xin form tải file (20/phút, 30/ngày) và thao tác bảo mật của admin (5/phút, 50/ngày). Frontend đã hiện thông báo kèm số giây.
- **Còn thiếu.** Các route khác chưa có giới hạn. Request không có phiên cũng chưa có.
- **Spring chưa nhận được IP của khách.** [Caddyfile](../../../auth/Caddyfile) xóa `X-Bandup-Client-Ip` cho toàn site rồi chỉ đặt lại ở `/api/auth/*`. nginx production thì đã đặt đúng cho cả domain (xem [Proxy](#proxy)).
- **Không có route `/api/v1` nào mở cho khách.** Request ẩn danh luôn nhận 401. Nhưng request mang cookie giả vẫn làm Spring gọi sang auth, nên phải chặn trước bước đó.
- **Next gọi thẳng Spring** khi dựng trang `admin/users`, qua mạng nội bộ, không kèm IP của khách.

## Quyết định của owner

Owner duyệt ngày 23/12/2026. Cột cuối giữ lại phương án đã loại.

| # | Câu hỏi | Quyết định | Nếu chọn khác |
|---|---|---|---|
| Q1 | Bộ đếm lưu ở đâu | Giữ trong bộ nhớ. Production chạy một backend và backend chưa nối Redis. Cái giá: mỗi lần deploy, bộ đếm về 0. Redis để dành cho đợt nâng cấp hạ tầng, sau khi xong tính năng | Redis: thêm module Bucket4j Redis, cấu hình ở compose và SOPS, và phải chọn cho qua hay chặn khi Redis lỗi. Sửa Task 1 |
| Q2 | Ngưỡng chung | Mỗi người 600/phút và 50.000/ngày, tính mọi lượt gọi API. Owner yêu cầu nâng từ 300/phút để autosave không bị chặn oan. Mỗi IP không có phiên 120/phút và 10.000/ngày. Các con số là ước lượng, chưa đo | Đổi số trong `application.yml` |
| Q3 | "Cấu hình theo nhóm API" làm thế nào | Hai ngưỡng chung nằm trong `application.yml`, ghi đè được bằng biến môi trường. Ngưỡng của việc đắt do module sở hữu khai trong code, như hiện nay | Gom hết vào `application.yml`. Phải sửa service content mà BAND-49 đang làm |
| Q4 | Request không có header IP | Bỏ qua giới hạn theo IP, vẫn giới hạn theo người dùng. Chỉ lời gọi nội bộ của Next rơi vào đây | Đếm theo địa chỉ kết nối: mọi khách sẽ chung một hạn mức và khóa lẫn nhau |
| Q5 | Có thêm header `Retry-After` không | Không. Body đã có `retryAfterSeconds` và frontend đang đọc nó | Thêm một dòng ở filter và một dòng ở `GlobalExceptionHandler` |
| Q6 | `get-session` của auth đang công khai và không giới hạn | Làm luôn trong task này: chỉ nhận request có `X-Auth-Service` đúng, còn lại trả 403. Chỉ Spring dùng route này, frontend hỏi `/api/v1/auth/me` | Rate limit theo IP: vẫn để hở một route không ai cần |

Với Q1, câu "kho đếm lỗi thì cho qua hay chặn" không còn đặt ra, vì không có kho bên ngoài để lỗi. Chuyển sang Redis khi chạy backend thứ hai. Tiền AI không dựa vào bộ đếm này: BAND-23 giữ lượt dùng trong database.

## Hướng làm

| Phương án | Đánh giá |
|---|---|
| **A. Thêm vào `SessionFilter`** (đề xuất) | Một chỗ phủ mọi route, cả route sau này. Chặn được cookie giả trước khi gọi auth. Không sửa controller hay service nào |
| B. Annotation trên từng route | Ngưỡng nằm cạnh route, nhưng phải sửa 27 route, dễ quên route mới, và chạy sau khi đã gọi auth |
| C. `bucket4j-spring-boot-starter` | Thêm dependency và một khung thứ hai bên cạnh `RateLimiter`. Quy tắc "trả lại lượt nếu có phiên" bên dưới vẫn phải tự viết |
| D. `limit_req` của nginx | Không cần code, nhưng không biết người dùng là ai và cấu hình nằm ngoài repo, ngoài test |

### Thứ tự kiểm tra

```mermaid
flowchart TD
    A[Request /api] --> B{IP còn lượt?}
    B -->|Không| X[429]
    B -->|Còn, trừ 1| C[Kiểm Origin và phiên]
    C -->|Không có phiên| Y[401, 403, 503]
    C -->|Có phiên| D[Trả lượt cho IP]
    D --> E{Người dùng còn lượt?}
    E -->|Không| X
    E -->|Còn, trừ 1| F[Vào route]
```

Lượt của IP bị trừ trước rồi mới trả lại. Nếu chỉ xem trước rồi trừ sau, một loạt request song song sẽ cùng lọt qua. Nhờ bước trả lại, hai người dùng chung wifi không tiêu lượt của nhau.

Ngưỡng của từng việc vẫn giữ và cộng thêm lên trên ngưỡng chung. BAND-24 khai `RateLimit` riêng cho chấm AI và phiên nói.

### Nhận IP

- Chỉ đọc `X-Bandup-Client-Ip`, cùng header auth đang dùng. Không đọc `X-Forwarded-For`.
- Caddy đặt header này cho cả `/api/v1/*`, ghi đè giá trị client gửi.
- IPv6 gộp theo /64, vì một nhà thường được cấp cả dải /64 và đổi địa chỉ thoải mái.
- Giá trị không phải địa chỉ IP được xử lý như không có header.

### Lỗi trả về

HTTP 429, cùng khuôn đang dùng, nên frontend không cần sửa code:

```json
{"success":false,"error":{"code":"RATE_LIMITED","message":"Too many requests","details":{"retryAfterSeconds":12}}}
```

OpenAPI khai 429 cho mọi route ở một chỗ chung, rồi sinh lại `openapi.json` và kiểu frontend. Không có route mới nên không thêm file Bruno.

## Proxy

Đã đọc cấu hình `core_nginx` ngày 23/12/2026, không sửa gì. Server `bandup.dorriss.com` ghi đè `X-Bandup-Client-Ip` bằng `CF-Connecting-IP` và xóa `X-Auth-Service` cho mọi đường dẫn, nên không cần đổi trên VPS. Chỉ Caddy ở local thiếu header cho `/api/v1/*`.

Kiểm sau deploy: gửi 130 request không cookie tới `/api/v1/auth/me`, mỗi request tự đặt một IP khác nhau, phải thấy 429. `GET /api/auth/get-session` phải trả 403.

## Giới hạn đã biết

- Người khác cùng IP có thể nhận 429 oan, vì Spring chưa biết ai là ai trước khi hỏi auth. Có ba trường hợp:
  - Ai đó gọi dồn dập mà không có phiên. Dừng lại thì vài giây sau IP có lượt trở lại.
  - Ai đó gọi liên tục khoảng 90 phút và làm cạn 10.000 lượt trong ngày. Sau đó IP chỉ hồi khoảng 7 lượt mỗi phút, nên người đã đăng nhập cùng IP bị chặn chập chờn lâu hơn nhiều.
  - Hơn 120 request từ một IP cùng chờ auth một lúc, hoặc auth sập. Request nhận 503 cũng tính lượt.
- Muốn ghi đè ngưỡng bằng biến môi trường ở production thì phải thêm biến đó vào `deploy/compose.prod.yaml`.
- Trang Next gọi Spring không kèm IP, nên ai mở trang đó liên tục bằng cookie giả thì không bị giới hạn theo IP.
- Request sai CSRF bị từ chối trước filter này nên không bị đếm. Nó không gọi auth hay database.

## Ngoài phạm vi

Redis, hạn mức gói học, ngưỡng cho chấm AI (BAND-24), đổi ngưỡng rate limit của auth, sửa nginx trên VPS.

## Nghiệm thu

| Tiêu chí Kaneo | Bằng chứng tự động |
|---|---|
| Vượt ngưỡng trả 429 theo khuôn chung kèm thời gian chờ | Test HTTP cho cả ngưỡng IP lẫn ngưỡng người dùng |
| Hai người dùng không ảnh hưởng nhau | Hai người cùng IP: người A bị 429, người B vẫn 200 |
| Request đồng thời không vượt ngưỡng | 40 request song song mang cookie giả, ngưỡng 5: đúng 5 lần gọi sang bước xác minh phiên |
| Client không giả được IP | `test:cross` qua Caddy thật: đổi header mỗi request vẫn bị 429 |
| `get-session` không còn công khai (bổ sung) | Test auth: thiếu khóa hoặc sai khóa nhận 403. `test:cross`: gọi qua proxy nhận 403, đăng nhập và `/api/v1/auth/me` vẫn chạy |
| OpenAPI và Bruno khớp | `OpenApiSpecTest`, kiểu frontend sinh lại, không có route mới |
