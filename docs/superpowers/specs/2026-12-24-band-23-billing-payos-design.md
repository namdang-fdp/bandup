# BAND-23 — Gói, hạn mức AI và thanh toán payOS

**Chờ owner duyệt · 24/12/2026** · Kaneo BAND-23 · Kế hoạch triển khai viết sau khi chốt Q1–Q8

BAND-22 đã xong. BAND-23 đang chặn BAND-24 (chấm AI và phiên nói).

## Task này làm gì

Chấm Viết và giám khảo Nói bằng AI tốn tiền theo từng lần dùng, mà ai cũng đăng ký được. Trước khi BAND-24 bật AI, hệ thống phải biết ai được dùng, còn bao nhiêu lượt, và thu tiền thế nào.

Sau BAND-23:

- Mỗi tài khoản có gói rõ ràng. Gói PRO có số lượt AI mỗi tháng.
- BAND-24 có sẵn API nội bộ để giữ lượt trước khi gọi AI, rồi chốt hoặc trả lại lượt. Hai yêu cầu tranh lượt cuối thì chỉ một được.
- Mua PRO bằng QR ngân hàng qua payOS. Đơn nằm trong Postgres. Webhook gửi lặp, gửi muộn hay bị giả đều không cấp sai gói.
- Admin cấp gói tay, gồm PRO trọn đời, và ghi nhận hoàn tiền.

Owner đã chốt ngày 24/12/2026: làm luôn payOS trong task này. Quyết định này thay câu "không thu phí ở v2".

## Cần owner chốt

| # | Câu hỏi | Đề xuất |
|---|---|---|
| Q1 | Giá, thời hạn và số lượt? | **129.000đ/tháng** hoặc **1.290.000đ/năm** (trả 10 tháng dùng 12). Mỗi tháng 60 lượt chấm Viết, 12 buổi Nói. Người dùng hết lượt tốn khoảng 99.000đ/tháng, nên gói năm (107.500đ/tháng) lãi rất mỏng, chưa trừ phí payOS và các lần gọi lại. Cách tính ở [phần giá](#giá-và-số-lượt) |
| Q2 | Tài khoản thường có lượt AI miễn phí không? | **Không**, đúng thiết kế v2 và màn ProLocked. Seed dev đang ghi 3 lượt Viết, sẽ bỏ. Muốn cho thử thì thêm một dòng dữ liệu, không sửa code |
| Q3 | Mở bán khi nào? | **Khi BAND-24 chạy thật.** Hôm nay PRO chưa mở khoá được gì, bán ngay là thu tiền cho thứ chưa có. Code thanh toán vẫn làm và kiểm đủ, chỉ để gói ở trạng thái chưa bán |
| Q4 | Hoàn tiền? | **Trong 7 ngày, nếu chưa dùng lượt AI nào từ lúc mua.** Không thấy API hoàn tiền trong tài liệu payOS, nên owner chuyển khoản tay rồi bấm ghi nhận. Hệ thống trừ lại đúng thời hạn của đơn đó |
| Q5 | Có làm màn hình trong PR này không? | **Không, tách task mới.** Task này đã gồm API, webhook và đối soát. BAND-49 đang sửa sidebar và `use-account.ts`, làm cùng lúc sẽ đụng nhau. Tiền lệ: BAND-22 làm API, BAND-52 làm màn hình |
| Q6 | Cho thử bằng tiền thật không? | **Cần owner đồng ý.** payOS không có môi trường thử. Đề xuất một đơn 5.000đ, owner quét bằng app ngân hàng của mình, tiền về tài khoản của owner. Đồng ý ở đây gồm cả mở một tunnel tạm tới máy dev và đăng ký URL đó trên kênh payOS thử |
| Q7 | Tài khoản thường có cần một dòng `subscription` không? | **Không**, nhưng owner từng chọn cách rõ ràng ở BAND-19 (mỗi tài khoản có một dòng role `USER`), nên cần owner quyết. Đề xuất: `FREE` là dòng thật trong bảng `plan`, API luôn trả `FREE`, còn `subscription` chỉ có khi được cấp hoặc đã mua. Nếu muốn mỗi người một dòng: tạo ở lần gọi billing đầu tiên, thêm nguồn `DEFAULT`, và mỗi lần mua hoặc hết hạn phải thay dòng |
| Q8 | Practice báo billing chốt lượt bằng cách nào? | **Gọi thẳng `commit` hoặc `release`.** `target.md` đang ghi "phát event để billing chốt", nhưng [BAND-11](2026-12-21-band-11-module-boundaries-api-design.md) quy định billing không phụ thuộc module nào, nên không nghe được event của practice. Mất đi: event có sổ gửi lại, còn gọi thẳng thì server sập đúng lúc có thể bỏ sót. Khi đó lượt được trả sau 48 giờ, tức là người học được lợi một lượt |

## Hướng làm

### Nối với payOS

| Phương án | Đánh giá |
|---|---|
| **A. `PayOsAdapter` bằng `RestClient` trong `infrastructure`** (đề xuất) | Chỉ cần tạo link, xem đơn và kiểm chữ ký HMAC. Cùng kiểu với `BetterAuthAdapter`, không thêm thư viện. Phải tự viết khoảng 30 dòng kiểm chữ ký |
| B. SDK `vn.payos:payos-java` như bản cũ | Có sẵn hàm kiểm chữ ký. Kéo theo Jackson 2 và OkHttp 4, trong khi app dùng Jackson 3 |

### Giữ lượt

| Phương án | Đánh giá |
|---|---|
| **A. Giữ lượt theo mã yêu cầu, thêm bảng `feature_hold`** (đề xuất) | Job chạy lại không trừ hai lần, trả lượt gọi lặp được, tìm được lượt treo. Đúng yêu cầu ở [target.md](../../architecture/target.md) mục 3. Thêm một bảng |
| B. Chỉ cộng `feature_usage.used_count` | Không thêm bảng. Không biết lượt nào đã trừ cho yêu cầu nào, nên chạy lại là trừ hai lần |
| C. Đếm lại số bài đã chấm | Billing phải đọc dữ liệu của practice, ngược chiều phụ thuộc |

## Giá và số lượt

Chi phí ước tính cho một lần dùng, theo đơn giá đã ghi ở [BAND-39](2026-12-23-band-39-foundry-speech-design.md). Tôi giả định gói Azure Speech trả tiền (S0) và 26.000đ/USD:

| | Giả định | USD |
|---|---|---|
| Chấm một bài Viết | 3.000 token vào, 2.500 token ra, dư ra cho gọi lại | 0,02 |
| Một buổi Nói 12 phút | 6 phút nghe (0,10), 4.000 ký tự đọc (0,06), hội thoại (0,036), chấm (0,02) | 0,22 |

| Gói | Giá | Viết / tháng | Nói / tháng | Chi phí nếu dùng hết, mỗi tháng |
|---|---|---|---|---|
| `FREE` | 0 | khoá | khoá | 0 |
| `PRO_MONTH` | 129.000đ | 60 | 12 | 3,8 USD, khoảng 99.000đ |
| `PRO_YEAR` | 1.290.000đ (107.500đ/tháng) | 60 | 12 | như trên |
| `PRO_LIFETIME` | không bán, admin cấp | 100 | 40 | 10,8 USD, khoảng 280.000đ |

- **Hạn mức Nói đếm theo buổi, còn chi phí theo phút.** BAND-24 phải tự kết thúc buổi ở 12 phút, nếu không số lượt không giới hạn được chi phí.
- ADR-005 cho tối đa 6 lần gọi tốn tiền cho một yêu cầu. Bảng trên chưa tính trường hợp xấu đó.
- Số thật chỉ biết khi BAND-24 chạy và sổ chi phí có dữ liệu. Vì Q3, còn kịp chỉnh giá và số lượt trước khi bán.
- Không gói nào vô hạn lượt. Seed dev đang để PRO vô hạn lượt Viết, sẽ bỏ.
- Không bán trọn đời: chi phí phát sinh mãi, tiền chỉ thu một lần. Bản cũ bán 2.600.000đ.
- `PRO_LIFETIME` nhiều lượt hơn vì thiết kế v2 tính khoảng 150 buổi Nói đến tháng 3 cho hai người, tức 25 buổi mỗi người mỗi tháng.
- Bản cũ có gói 3 tháng giá 395.000đ. DB chỉ có `MONTH`, `YEAR`, `LIFETIME`, và tôi không thêm.

> [!NOTE]
> Trang chủ payOS ghi ưu đãi 1.000 giao dịch/năm miễn phí, áp dụng đến 31/12/2026. Tôi không tìm thấy phí sau đó. Owner xem trong my.payos.vn trước khi chốt giá.

## Ai làm được gì

| Việc | Học viên | Người duyệt | Admin |
|---|---|---|---|
| Xem gói đang bán, gói và lượt của mình | ✓ | ✓ | ✓ |
| Mua gói, xem đơn **của mình** | ✓ | ✓ | ✓ |
| Dùng AI | theo gói | theo gói | theo gói |
| Xem mọi đơn, cấp và thu gói, ghi nhận hoàn tiền | | | ✓ |

- Admin cần quyền mới `billing:manage`, gắn cho role `ADMIN`. Quyền này theo cùng luật 2FA và phiên 12 giờ như `user:manage`.
- Admin tự cấp gói cho mình được, vì hiện chỉ có một admin.
- Có role cao không tự có AI. Đơn của người khác trả 404, giống hệt ID lạ.

## Quy tắc gói

- **Hết hạn tính lúc đọc.** Gói có `ends_at` đã qua thì coi như `FREE` ngay, không chờ job.
- **payOS chỉ thu một lần.** Không tự gia hạn, không trừ tiền định kỳ.
- **Mua khi còn hạn thì cộng dồn.** Thời hạn mới nối vào `ends_at` cũ, không mất ngày nào. Dòng gói trỏ tới đơn mới nhất, lịch sử nằm ở các đơn.
- **Mua khi đã hết hạn** thì dòng cũ thành `EXPIRED` và có dòng mới.
- **Đang có `PRO_LIFETIME`** thì không mua được (`PLAN_NOT_NEEDED`). Nếu lỡ có đơn trả tiền sau khi được cấp trọn đời, đơn vẫn ghi `PAID`, gói trọn đời giữ nguyên, và admin hoàn tiền.
- **Admin cấp gói** thay gói hiện tại: dòng cũ thành `CANCELLED`. Thu gói cũng vậy.

**Tháng hạn mức tính từ ngày bắt đầu gói**, theo giờ Việt Nam, không theo tháng dương lịch. Tính theo tháng dương lịch thì người mua ngày 25 được hai lần hạn mức trong một tháng tiền. Lượt không dùng thì không cộng sang tháng sau.

## Giữ, chốt và trả lượt

`BillingApi` cho module tầng trên. Mã yêu cầu là UUID do bên gọi tạo, ví dụ ID của bài chấm hoặc của buổi Nói.

| Hàm | Ý nghĩa |
|---|---|
| `access(userId, feature)` | Trả gói có mở tính năng không, tổng lượt, đã dùng, ngày làm mới. Dùng để hiển thị và để kiểm lại gói mỗi 60 giây trong phiên nói ([ADR-002](../../adr/002-session.md)) |
| `hold(requestId, userId, feature)` | Giữ một lượt. Gọi lại cùng mã thì không trừ thêm |
| `commit(requestId)` | AI đã trả kết quả, lượt tính là đã dùng |
| `release(requestId)` | AI hỏng hoặc bên gọi ghi thất bại, trả lại lượt |

```mermaid
stateDiagram-v2
    [*] --> HELD: hold
    HELD --> COMMITTED: commit
    HELD --> RELEASED: release
    HELD --> RELEASED: treo quá 48 giờ
    COMMITTED --> [*]
    RELEASED --> [*]
```

- Lượt bị trừ ngay khi giữ. `used_count` gồm cả lượt đang giữ và đã chốt.
- **Tranh lượt cuối:** tạo sẵn dòng đếm nếu chưa có, rồi chạy một lệnh `UPDATE ... SET used_count = used_count + 1 WHERE ... AND used_count < hạn mức`. Postgres xếp hàng hai lệnh, lệnh thứ hai không sửa được dòng nào và nhận `QUOTA_EXCEEDED`.
- `commit` và `release` gọi lặp không đổi gì thêm. `release` sau `commit` không trả lượt. `commit` sau `release` không trừ lại, chỉ ghi log: người học được lợi một lượt.
- Dùng lại mã đã trả lượt, hoặc mã của người khác, là lỗi lập trình và ném lỗi 500.
- `release` trả vào đúng tháng đã giữ, kể cả khi đã sang tháng mới.
- Gói hết hạn sau khi giữ thì lượt đó vẫn dùng được.
- Lượt treo quá 48 giờ được job mỗi giờ trả lại. Mốc này dài hơn chuỗi thử lại mặc định của JobRunr. BAND-24 chỉnh nếu cần.

Thứ tự trong practice: `hold`, rồi ghi việc chờ trong transaction của mình (ghi thất bại thì `release`). Khi AI trả kết quả: lưu kết quả, commit xong mới gọi `commit`. Billing không nghe sự kiện của module nào.

**Tạo dòng khi chưa có.** Dòng đếm, lượt giữ và sự kiện webhook đều có thể được hai request tạo cùng lúc. Cả ba dùng câu `insert ... on conflict do nothing` của HQL (Hibernate 7), nên vẫn là JPA, không phải native query. Repo chưa có chỗ nào dùng kiểu này, nên test đồng thời của bước 2 là chỗ kiểm chứng. Nếu không chạy được, tôi hỏi owner trước khi dùng native query.

## Thanh toán

```mermaid
sequenceDiagram
    participant N as Người học
    participant B as Backend
    participant P as payOS
    N->>B: Mua PRO_MONTH
    B->>B: Lưu đơn PENDING
    B->>P: Tạo link, hạn 15 phút
    P-->>B: checkoutUrl
    B-->>N: checkoutUrl
    N->>P: Quét QR, chuyển khoản
    P->>B: Webhook có chữ ký
    B->>B: Khoá đơn, PAID, cấp gói
    N->>B: Hỏi trạng thái đơn
```

### Tạo đơn

- Client chỉ gửi mã gói. Giá lấy từ DB và chép vào đơn, nên đổi giá sau đó không ảnh hưởng đơn cũ.
- Lưu đơn trước, gọi payOS sau, ngoài transaction. payOS lỗi thì đơn thành `FAILED` và trả 503.
- Còn đơn `PENDING` cùng gói, cùng giá và chưa hết hạn thì trả lại link đó.
- Mã đơn là số ngẫu nhiên tới 2^53 − 1. Bản cũ dùng giây hiện tại nên hai người mua cùng giây là trùng.
- Nội dung chuyển khoản là `BANDUP`. payOS giới hạn 9 ký tự với tài khoản chưa liên kết qua họ.
- Giới hạn 5 đơn mỗi phút, 30 đơn mỗi ngày cho một người.

### Webhook

URL production: `https://bandup.dorriss.com/api/v1/billing/payos/webhook`. Đi qua proxy và nginx sẵn có, không thêm route.

Hiện mọi POST không có `Origin` của trang đều bị chặn, và mọi route cần đăng nhập. Task này mở **đúng một đường dẫn, đúng phương thức POST** khỏi kiểm phiên, `Origin` và CSRF. Giới hạn theo địa chỉ IP vẫn áp dụng.

| Tình huống | Trả | Làm gì |
|---|---|---|
| Chữ ký sai, thiếu, hoặc server chưa có khoá | 400 | Không lưu, không cấp. Log cảnh báo, không ghi nội dung |
| Mã đơn lạ, gồm gói tin mẫu khi đăng ký webhook | 200 | Lưu sự kiện, không cấp |
| Đúng đơn, `data.code` là `00`, `data.amount` đúng giá, `data.currency` là VND | 200 | Đơn thành `PAID`, cấp gói, trong một transaction |
| Đúng đơn nhưng sai số tiền, sai tiền tệ hoặc mã khác `00` | 200 | Lưu sự kiện, `processed_at` trống, log lỗi, không cấp |
| Gửi lặp | 200 | Không đổi gì |
| Đến sau khi đơn đã `EXPIRED`, `CANCELLED`, `FAILED` | 200 | Vẫn cấp: **tiền đã nhận thì luôn thắng** |
| Đơn đã `REFUNDED` | 200 | Không cấp lại |

- Chữ ký kiểm trên mọi khoá trong `data` đúng như nhận được, không qua DTO, để payOS thêm trường mới không làm hỏng. `code` và `success` ở ngoài `data` không nằm trong chữ ký, nên không dùng để quyết định. So sánh bằng hàm thời gian cố định.
- Chống cấp trùng nằm ở **khoá dòng đơn và trạng thái đơn**. Bảng sự kiện chỉ để tra cứu.
- payOS không có mã sự kiện, nên `provider_event_id` là `paymentLinkId:reference`.
- Sự kiện chỉ lưu mã đơn, số tiền, tiền tệ, mã giao dịch, thời điểm và mã kết quả. **Không lưu tên và số tài khoản người chuyển.**

### Đối soát

Tài liệu payOS không ghi chính sách gửi lại webhook, nên không thể chỉ dựa vào webhook. Mỗi phút, một job hỏi payOS về các đơn `PENDING` cũ hơn một phút, tối đa 50 đơn mỗi lượt:

- `PAID` và đủ tiền thì đi qua đúng hàm cấp gói của webhook.
- `CANCELLED`, `EXPIRED`, `FAILED` thì ghi vào đơn.
- payOS báo chưa trả hoặc không biết đơn này, và đơn đã quá hạn hơn 5 phút: ghi `EXPIRED`. Nhờ vậy đơn bị kẹt do server sập giữa chừng không bị hỏi mãi. Tiền đến muộn vẫn được cấp gói qua webhook.
- Còn lại, hoặc payOS lỗi, thì để lượt sau.

Hai đơn khác nhau của người chưa có gói được trả cùng lúc thì một bên có thể đụng ràng buộc một gói `ACTIVE`. Đơn đó giữ `PENDING` và job này cấp ở phút sau, thời hạn cộng dồn.

Job này cũng cho phép thử ở máy dev, nơi payOS không gọi webhook tới được. Nếu webhook hỏng, người mua chờ thêm khoảng một đến hai phút.

Tham số payOS gắn vào URL quay về không đáng tin. Màn hình quay về chỉ hỏi backend trạng thái đơn.

### Hoàn tiền

1. Người mua liên hệ. Owner xem đơn và số lượt đã dùng, rồi chuyển khoản tay.
2. Admin ghi nhận: đơn `PAID` thành `REFUNDED`, `ends_at` lùi đúng một kỳ của đơn. Nếu vì vậy mà hết hạn thì gói thành `CANCELLED`.

Hệ thống không tự kiểm điều kiện 7 ngày, để owner còn xử lý được ngoại lệ. Gói do admin cấp không bị ảnh hưởng.

## API

| Route `/api/v1/billing` | Ai | Nội dung |
|---|---|---|
| `GET /plans` | Đã đăng nhập | Gói đang bán. Chưa mở bán thì rỗng |
| `GET /me` | Đã đăng nhập | Gói của tôi, ngày hết hạn, từng tính năng: tổng lượt, đã dùng, ngày làm mới |
| `POST /orders` | Đã đăng nhập | Gửi `planCode`, nhận `id`, `checkoutUrl`, `expiresAt` |
| `GET /orders`, `GET /orders/{id}` | Chủ đơn | Đơn của tôi |
| `POST /payos/webhook` | payOS | Như trên |

| Route `/api/v1/admin/billing` | Nội dung |
|---|---|
| `GET /orders` | Mọi đơn, mới nhất trước, lọc theo trạng thái |
| `POST /orders/{id}/refund` | Ghi nhận đã hoàn tiền |
| `GET /users/{userId}` | Gói và lượt của một người |
| `PUT /users/{userId}/plan` | Cấp gói: `planCode`, và `endsAt` nếu không phải trọn đời |
| `DELETE /users/{userId}/plan` | Thu gói, về `FREE` |

Billing không gọi identity (hai module cùng tầng), nên cấp gói không kiểm `userId` có tồn tại. Màn hình admin luôn chọn từ danh sách người dùng.

| Mã lỗi | HTTP | Khi nào |
|---|---|---|
| `PLAN_NOT_FOR_SALE` | 409 | Gói không tồn tại hoặc chưa mở bán |
| `PLAN_NOT_NEEDED` | 409 | Đã có gói trọn đời |
| `PAYMENT_UNAVAILABLE` | 503 | payOS lỗi hoặc server chưa có khoá |
| `INVALID_SIGNATURE` | 400 | Webhook sai chữ ký |
| `ORDER_NOT_PAID` | 409 | Hoàn tiền cho đơn chưa trả |
| `FEATURE_LOCKED` | 403 | Gói không có tính năng này |
| `QUOTA_EXCEEDED` | 409 | Hết lượt. `details` có ngày làm mới |

## Dữ liệu

Billing `V2`, không sửa V1:

- Thêm bảng `feature_hold`: `request_id` duy nhất, `user_id`, `feature_code`, `period_start`, `status`, thời điểm. Có index cho lượt đang treo. Tổng số bảng thành 65.
- `payment_order`: thêm trạng thái `REFUNDED` và cột `refunded_at`. Có index theo `user_id` và theo đơn `PENDING`.
- Bốn gói và số lượt ở bảng giá. `is_active` nghĩa là **đang bán**: cả bốn đều `false` cho tới khi mở bán (Q3).

Identity `V4`: quyền `billing:manage` cho `ADMIN`.

Seed dev bỏ hai gói cũ, thay bằng mở bán hai gói PRO. Checksum của seed đổi, nên DB từng chạy profile `dev` phải tạo lại. DB chạy bằng Compose không bị ảnh hưởng.

**Mở bán sau này** là một migration một dòng, làm cùng BAND-24 hoặc task màn hình.

## Cấu hình

| Biến | Ghi chú |
|---|---|
| `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` | Để trống thì app vẫn chạy, mua hàng trả 503, webhook bị từ chối |

- Thêm tên vào `.env.example`, `compose.yml` và `deploy/compose.prod.yaml`. Khoá production vào SOPS.
- **Dev và production nên là hai kênh thanh toán riêng trên payOS.** Mỗi kênh chỉ có một URL webhook, đăng ký URL thử sẽ đè URL thật.
- Đăng ký webhook là một lệnh gọi `confirm-webhook`, chạy tay sau khi deploy và chỉ khi owner đồng ý. Lúc đó cũng biết Cloudflare có chặn payOS không.

## Kiểm thử

"Test sandbox" trong nghiệm thu được hiểu là **webhook tự ký bằng khoá thử**, vì payOS không có sandbox. payOS giả là một server HTTP trong test, gọi qua đúng adapter thật.

| Nghiệm thu | Cách kiểm |
|---|---|
| Kaneo: webhook sai chữ ký | Sai, thiếu, ký bằng khoá khác, sửa số tiền sau khi ký, server không có khoá: 400, không có dòng nào thay đổi. Đối chiếu hàm ký với ví dụ trong tài liệu payOS |
| Kaneo: webhook lặp | Gửi 2 lần nối tiếp và 8 lần cùng lúc: một lần cấp, một thời hạn |
| Kaneo: đảo thứ tự | Webhook đến sau `EXPIRED` và `CANCELLED`: vẫn cấp. Đến sau `REFUNDED`: không cấp. Webhook và đối soát chạy cùng lúc: một lần cấp |
| Kaneo: tranh lượt cuối | Còn 1 lượt, 8 mã khác nhau cùng lúc: đúng một mã được. Chạy cả khi chưa có dòng đếm |
| Giữ lượt an toàn khi chạy lại | Cùng một mã 8 lần cùng lúc: trừ một lượt. `release` hai lần trả một lượt. Lượt treo 48 giờ được trả |
| Đúng số tiền | Thiếu, thừa, sai tiền tệ, mã khác `00`: không cấp, sự kiện còn đó |
| Chỉ webhook được mở | Đường dẫn khác, phương thức khác, thêm `/` cuối: vẫn 401 hoặc 403 |
| Thời hạn | Cộng dồn, mua lại sau khi hết hạn, ngày 31, hết hạn không cần job, tháng hạn mức theo ngày mua |
| Phân quyền | Khách, học viên, người duyệt, admin thiếu 2FA, admin, trên từng route |
| Không lộ khoá và thông tin ngân hàng | Đặt chuỗi bí mật vào payload và lỗi giả, soi log, response và DB |
| Tiền thật (Q6) | Một đơn 5.000đ trên kênh thử, sau khi sửa giá và mở bán gói **chỉ trong DB dev**: link, QR, webhook thật qua một tunnel tạm, hoàn tiền |

Chạy `mvnw verify`, OpenAPI, type cho frontend, Bruno cho từng route và Gitleaks.

## Tài liệu sửa cùng PR

- Thiết kế v2: dòng "Không thu phí ở v2", mục "Gói Pro" (còn ghi `PREMIUM`, `isLifeTime`) và "nạp tiền (VNPay có sẵn)".
- `target.md`: cách chốt lượt theo Q8.
- `database.md`, `db/billing.sql`: bảng và cột mới.
- `audit/frontend.md`, `audit/backend.md`: giữ nguyên, vì là ghi chép tại thời điểm audit.

## Không làm

- Màn hình (Q5). Task mới cần: gói của tôi, trang quay về sau thanh toán, bảng gói, cấp gói và hoàn tiền trong AdminUsers, chữ mới cho ProLocked (đang ghi "chưa mở nạp tiền").
- Gọi AI thật và chặn trong practice (BAND-24).
- Mã giảm giá, tự gia hạn, email nhắc hết hạn, hoá đơn, đổi số lượt bằng giao diện, nút huỷ đơn.
- Mục "biến ý thành câu", bổ sung từ và sinh đề: thêm mã tính năng khi có task gọi AI cho chúng.

## Thứ tự làm

1. Migration, bốn gói, đọc gói hiện tại và số lượt.
2. `BillingApi`: giữ, chốt, trả lượt, job lượt treo.
3. Cấp và thu gói của admin, quyền `billing:manage`.
4. Adapter payOS và chữ ký.
5. Tạo đơn, webhook, mở đúng một đường dẫn, đối soát.
6. Hoàn tiền, danh sách đơn.
7. Cấu hình, tài liệu, Bruno, OpenAPI. Sau đó thử tiền thật nếu Q6 được duyệt.

Bước 1–6 không cần khoá payOS.

## Rủi ro

- **Giá dựa trên ước tính**, chưa có lần chấm thật nào. Xem lại trước khi mở bán.
- **Giả định về tài khoản ngân hàng.** payOS ghi rằng với tài khoản liên kết VietQR Pro, chuyển sai số tiền sẽ bị ngân hàng từ chối hoặc hoàn lại. Loại tài khoản khác thì tiền có thể vào mà đơn không được xác nhận, admin phải xem log.
- **Thuế và quy định bán hàng online** cho cá nhân: tôi chưa tra. Owner nên kiểm trước khi mở bán.
- **BAND-51 (chính sách riêng tư)** cần thêm mục thanh toán qua payOS.

## Nguồn

Đọc ngày 24/12/2026: [API payOS](https://payos.vn/docs/api/), [webhook](https://payos.vn/docs/du-lieu-tra-ve/webhook/), [chữ ký](https://payos.vn/docs/tich-hop-webhook/kiem-tra-du-lieu-voi-signature/), [URL quay về](https://payos.vn/docs/du-lieu-tra-ve/return-url), [môi trường test](https://payos.vn/docs/moi-truong-test), [câu hỏi thường gặp](https://payos.vn/docs/cau-hoi-thuong-gap), [trạng thái đơn trong SDK Java](https://github.com/payOSHQ/payos-lib-java/blob/main/src/main/java/vn/payos/model/v2/paymentRequests/PaymentLinkStatus.java).
