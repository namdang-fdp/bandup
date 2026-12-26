# BAND-23 — Gói, hạn mức AI và thanh toán payOS

**Đã duyệt · 24/12/2026** · Kaneo BAND-23 · [Kế hoạch triển khai](../plans/2026-12-24-band-23-billing-payos.md)

BAND-22 đã xong. BAND-23 đang chặn BAND-24 (chấm AI và phiên nói).

## Task này làm gì

Chấm Viết và giám khảo Nói bằng AI tốn tiền theo từng lần dùng, mà ai cũng đăng ký được. Trước khi BAND-24 bật AI, hệ thống phải biết ai được dùng, còn bao nhiêu lượt, và thu tiền thế nào.

Sau BAND-23:

- Mỗi tài khoản có gói rõ ràng. Ba gói trả tiền theo tháng, mỗi gói một hạn mức. Tài khoản thường có một ít lượt AI miễn phí.
- BAND-24 có sẵn API nội bộ để giữ lượt trước khi gọi AI, rồi chốt hoặc trả lại lượt. Hai yêu cầu tranh lượt cuối thì chỉ một được.
- Mua gói bằng QR ngân hàng qua payOS. Đơn nằm trong Postgres. Webhook gửi lặp, gửi muộn hay bị giả đều không cấp sai gói.
- Admin cấp gói tay, gồm PRO trọn đời, và ghi nhận hoàn tiền.

## Owner đã chốt (24/12/2026)

- Làm luôn payOS trong task này, thay câu "không thu phí ở v2".
- Ba gói theo tháng: **79.000đ, 99.000đ, 129.000đ**, mỗi gói một hạn mức riêng.
- **Không bán trọn đời.** Chỉ admin bật cho một số tài khoản thử nghiệm, qua API.

## Các quyết định đã duyệt

| # | Câu hỏi | Đã duyệt |
|---|---|---|
| Q1 | Số lượt từng gói? | Theo bảng ở [phần gói](#gói-và-số-lượt), như đã trình khi bàn giá |
| Q2 | Tài khoản thường có AI không? | **Có, ít:** 2 bài Viết mỗi tháng và một phần Nói 4 phút, một lần duy nhất. Phải liên kết Google. Có trần mỗi ngày cho cả hệ thống, tương đương khoảng 500.000đ/tháng |
| Q3 | Mở bán khi nào? | **Khi BAND-24 chạy thật.** Hôm nay gói trả tiền chưa mở khoá được gì. Code thanh toán vẫn làm và kiểm đủ, chỉ để gói ở trạng thái chưa bán |
| Q4 | Hoàn tiền? | **Trong 7 ngày, nếu chưa dùng lượt AI nào từ lúc mua.** Không thấy API hoàn tiền trong tài liệu payOS, nên owner chuyển khoản tay rồi ghi nhận qua API |
| Q5 | Có làm màn hình trong PR này không? | **Không, tách task mới.** BAND-49 đang sửa sidebar và `use-account.ts`, làm cùng lúc sẽ đụng nhau. Tiền lệ: BAND-22 làm API, BAND-52 làm màn hình |
| Q6 | Cho thử bằng tiền thật không? | **Owner tự thử khi test.** payOS không có môi trường thử |
| Q7 | Tài khoản thường có cần một dòng `subscription` không? | **Không**, nhưng owner từng chọn cách rõ ràng ở BAND-19 (mỗi tài khoản có một dòng role `USER`), nên cần owner quyết. Đề xuất: `FREE` là dòng thật trong bảng `plan`, API luôn trả `FREE`, còn `subscription` chỉ có khi được cấp hoặc đã mua. Nếu muốn mỗi người một dòng: tạo ở lần gọi billing đầu tiên, thêm nguồn `DEFAULT`, và mỗi lần mua hoặc hết hạn phải thay dòng |
| Q8 | Practice báo billing chốt lượt bằng cách nào? | **Practice nghe event của chính nó rồi gọi billing.** Billing không nghe event của practice được, vì practice đã gọi billing để giữ lượt, thêm chiều ngược lại là phụ thuộc vòng tròn. Chi tiết ở [phần giữ lượt](#giữ-chốt-và-trả-lượt) |
| Q9 | Đổi gói giữa chừng? | **Mua lại hay lên gói đều đầy lượt ngay**, ngày còn lại không mất (lên gói thì quy đổi theo giá). **Không xuống gói** khi gói cao hơn còn hạn. Owner đổi ngày 24/12/2026, bỏ luật mang lượt đã dùng sang gói mới |

## Hướng làm

### Nối với payOS

| Phương án | Đánh giá |
|---|---|
| **A. SDK chính thức `vn.payos:payos-java` 2.0.2**, bọc trong `infrastructure/payment` (owner chọn) | Có sẵn tạo link, xem đơn, kiểm chữ ký trên đúng dữ liệu nhận được và so sánh thời gian cố định. Dùng chung OkHttp 5 đang có. Kéo theo Jackson 2, chỉ dùng bên trong SDK |
| B. Tự viết bằng `RestClient` | Không thêm thư viện, nhưng phải tự viết và tự giữ phần chữ ký |

### Giữ lượt

| Phương án | Đánh giá |
|---|---|
| **A. Giữ lượt theo mã yêu cầu, thêm bảng `feature_hold`** (đề xuất) | Job chạy lại không trừ hai lần, trả lượt gọi lặp được, tìm được lượt treo. Đúng yêu cầu ở [target.md](../../architecture/target.md) mục 3. Thêm một bảng |
| B. Chỉ cộng `feature_usage.used_count` | Không thêm bảng. Không biết lượt nào đã trừ cho yêu cầu nào, nên chạy lại là trừ hai lần |
| C. Đếm lại số bài đã chấm | Billing phải đọc dữ liệu của practice, ngược chiều phụ thuộc |

## Gói và số lượt

Chi phí ước tính cho một lần dùng, theo đơn giá đã ghi ở [BAND-39](2026-12-23-band-39-foundry-speech-design.md). Tôi giả định gói Azure Speech trả tiền (S0) và 26.000đ/USD:

| | Giả định | USD | VND |
|---|---|---|---|
| Chấm một bài Viết | 3.000 token vào, 2.500 token ra, dư ra cho gọi lại | 0,02 | 520 |
| Một buổi Nói 12 phút | 6 phút nghe (0,10), 4.000 ký tự đọc (0,06), hội thoại (0,036), chấm (0,02) | 0,22 | 5.700 |
| Một phần Nói 4 phút | Một phần ba buổi | 0,07 | 1.900 |

| Mã gói | Giá mỗi tháng | Chấm Viết | Buổi Nói 12 phút | Chi phí nếu dùng hết | Còn lại |
|---|---|---|---|---|---|
| `FREE` | 0 | 2/tháng | một phần 4 phút, một lần | khoảng 1.000đ, tháng đầu 2.900đ | |
| `PRO_LITE` | 79.000đ | 20/tháng | 5/tháng | 39.000đ | 40.000đ |
| `PRO` | 99.000đ | 35/tháng | 7/tháng | 58.000đ | 41.000đ |
| `PRO_MAX` | 129.000đ | 60/tháng | 10/tháng | 88.000đ | 41.000đ |
| `PRO_LIFETIME` | không bán, admin bật | 100/tháng | 40/tháng | 281.000đ | |

- Mã gói là tên trong code. Tên hiển thị chốt ở task màn hình.
- "Còn lại" chưa trừ phí payOS, thuế, máy chủ, và chưa tính lượt AI sửa câu và bổ sung từ.
- **AI sửa câu và bổ sung từ chưa có task nào làm**, nên chưa có dòng hạn mức. Mức đã bàn là 30 lượt/tháng cho `FREE` và 300 đến 500 lượt cho gói trả tiền. Chốt khi làm tính năng đó.
- **Không gói nào vô hạn lượt.** Cột hạn mức không cho phép trống.
- **Hạn mức Nói đếm theo buổi, còn chi phí theo phút.** BAND-24 phải tự kết thúc buổi ở 12 phút và phần thử ở 4 phút, nếu không số lượt không giới hạn được chi phí.
- ADR-005 cho tối đa 6 lần gọi tốn tiền cho một yêu cầu. Bảng trên chưa tính trường hợp xấu đó.
- `PRO_LIFETIME` nhiều lượt vì thiết kế v2 tính khoảng 150 buổi Nói đến tháng 3 cho hai người, tức 25 buổi mỗi người mỗi tháng.
- Số thật chỉ biết khi BAND-24 chạy. Vì Q3, còn kịp chỉnh số lượt trước khi bán.

> [!NOTE]
> Trang chủ payOS ghi ưu đãi 1.000 giao dịch/năm miễn phí, áp dụng đến 31/12/2026. Tôi không tìm thấy phí sau đó. Owner xem trong my.payos.vn trước khi chốt giá.

## Lượt AI miễn phí

Free user vẫn dùng không giới hạn mọi thứ không gọi AI. Lượt AI thì có ba lớp chặn, vì không cách nào cấm hẳn một người tạo nhiều tài khoản:

1. **Phải liên kết Google.** Hiện đăng ký chỉ cần xác minh email, nên email tạm hoặc `ten+1@gmail.com` đều tạo được tài khoản mới.
2. **Mỗi tài khoản Google nhận một lần**, cho một tài khoản BandUp. Gỡ liên kết rồi gắn sang tài khoản khác cũng không nhận thêm được.
3. **Trần mỗi ngày cho cả hệ thống:** 20 bài Viết và 3 phần Nói, khoảng 16.000đ/ngày. Hết thì báo quay lại hôm sau. Hai số này nằm trong cấu hình.

Lớp 3 là lớp giữ tiền: dù hai lớp kia bị qua mặt, số tiền mất vẫn có trần. Đổi lại, vào ngày bị bào thì người dùng thật cũng hết suất.

Người học bấm nhận lượt một lần. Backend hỏi auth qua một endpoint nội bộ mới, kèm cookie phiên. Auth trả mã băm của tài khoản Google đang liên kết, hoặc báo chưa liên kết. Billing lưu mã băm đó, không lưu email hay mã gốc. Gói trả tiền không cần bước này.

## Ai làm được gì

| Việc | Học viên | Người duyệt | Admin |
|---|---|---|---|
| Xem gói đang bán, gói và lượt của mình | ✓ | ✓ | ✓ |
| Nhận lượt AI miễn phí, mua gói, xem đơn **của mình** | ✓ | ✓ | ✓ |
| Dùng AI | theo gói | theo gói | theo gói |
| Xem mọi đơn, cấp và thu gói, ghi nhận hoàn tiền | | | ✓ |

- Admin cần quyền mới `billing:manage`, gắn cho role `ADMIN`. Quyền này theo cùng luật 2FA và phiên 12 giờ như `user:manage`.
- Admin tự cấp gói cho mình được, vì hiện chỉ có một admin.
- Có role cao không tự có AI. Đơn của người khác trả 404, giống hệt ID lạ.

## Quy tắc gói

- **Hết hạn tính lúc đọc.** Gói có `ends_at` đã qua thì coi như `FREE` ngay, không chờ job.
- **payOS chỉ thu một lần.** Không tự gia hạn, không trừ tiền định kỳ.
- **Mua lại cùng gói khi còn hạn** thì đầy lượt ngay: dòng cũ thành `CANCELLED`, dòng mới dài một tháng cộng số ngày còn lại. Người hết lượt trả tiền là dùng tiếp được, không phải chờ.
- **Mua khi đã hết hạn** thì dòng cũ thành `EXPIRED` và có dòng mới.
- **Lên gói** cũng vậy, nhưng ngày còn lại quy đổi theo giá. Ví dụ còn 20 ngày gói 79.000đ thành khoảng 16 ngày gói 99.000đ (20 × 79 / 99).
- **Xuống gói** khi gói cao hơn còn hạn thì bị từ chối (`PLAN_DOWNGRADE`). Người học chờ hết hạn rồi mua.
- **Tiền đã nhận thì luôn có giá trị.** Nếu một đơn gói thấp được trả sau khi đã lên gói cao, tiền đó đổi thành thời gian của gói cao theo cùng công thức.
- **Đang có `PRO_LIFETIME`** thì không mua được (`PLAN_NOT_NEEDED`). Nếu lỡ có đơn trả tiền sau khi được bật trọn đời, đơn vẫn ghi `PAID`, gói trọn đời giữ nguyên, và admin hoàn tiền.
- **Admin cấp gói** thay gói hiện tại: dòng cũ thành `CANCELLED`. Thu gói cũng vậy.

**Tháng hạn mức:**

- Gói trả tiền và trọn đời tính từ lúc bắt đầu gói, theo giờ Việt Nam. Tính theo tháng dương lịch thì người mua ngày 25 được hai lần hạn mức trong một tháng tiền.
- `FREE` không có ngày bắt đầu nên tính theo tháng dương lịch.
- Phần Nói thử tính một lần, không làm mới.
- Lượt không dùng thì không cộng sang tháng sau.

**Cái giá của việc đầy lượt ngay:** mỗi lần mua mở một hạn mức mới, và những ngày cộng thêm có hạn mức riêng của chúng. Nếu người mua dùng cạn mọi lượt thì mua liền ba gói trong một ngày tốn khoảng 361.000đ trên 307.000đ đã thu, và mua `PRO_MAX` hai lần liền tốn khoảng 264.000đ trên 258.000đ. Đổi lại, người vừa trả tiền luôn thấy đầy lượt. Owner xác nhận ngày 24/12/2026 rằng mua lại cùng gói cũng đầy lượt ngay. Xem lại khi BAND-24 có chi phí thật.

**Màn hình phải cảnh báo trước khi trả tiền** (owner chốt ngày 24/12/2026): người còn lượt của gói cũ mà mua gói mới thì mất số lượt đó, vì lượt không cộng dồn. Màn hình nêu rõ còn bao nhiêu lượt sẽ mất và bao nhiêu ngày được giữ, rồi người mua mới xác nhận. Áp dụng cho cả lên gói lẫn mua lại cùng gói. Chỉ ghi trong trang chính sách là không đủ, vì ít người đọc trước khi gặp chuyện. Số lượt còn lại đã có trong `GET /api/v1/billing/me`.

**Hoàn tiền** chỉ trừ thời gian, không trả lại số lượt đã dùng trước lúc mua. Người mua lại rồi được hoàn tiền vì thế vẫn giữ hạn mức mới trong những ngày còn lại. Admin thấy có người lợi dụng thì thu gói.

## Giữ, chốt và trả lượt

`BillingApi` cho module tầng trên. Mã yêu cầu là UUID do bên gọi tạo, ví dụ ID của bài chấm hoặc của buổi Nói.

| Hàm | Ý nghĩa |
|---|---|
| `access(userId, feature)` | Trả gói có mở tính năng không, còn thiếu bước nhận lượt miễn phí không, tổng lượt, đã dùng, ngày làm mới. Dùng để hiển thị và để kiểm lại gói mỗi 60 giây trong phiên nói ([ADR-002](../../adr/002-session.md)) |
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

Thứ tự trong practice (BAND-24 làm):

```mermaid
sequenceDiagram
    participant P as Practice
    participant B as Billing
    P->>B: hold, gọi thẳng
    P->>P: Ghi việc chờ
    P->>P: AI trả kết quả
    P->>P: Lưu kết quả và phát event, cùng transaction
    P->>P: Listener của practice nhận event
    P->>B: commit hoặc release
```

- `hold` gọi thẳng vì phải biết ngay còn lượt hay không. Ghi việc chờ thất bại thì gọi `release`.
- Server sập sau khi lưu kết quả thì event còn trong DB và được gửi lại, nên không mất lượt nào. `commit` gọi lặp vô hại.
- Billing không biết practice tồn tại, nên không có phụ thuộc vòng tròn.

Với `FREE`, `hold` còn kiểm đã nhận lượt miễn phí chưa và trừ vào trần ngày. Trả lượt không hoàn lại trần ngày, vì lần gọi hỏng vẫn có thể đã tốn tiền.

**Tạo dòng khi chưa có.** Dòng đếm, trần ngày, lượt giữ và sự kiện webhook đều có thể được hai request tạo cùng lúc. Tất cả dùng câu `insert ... on conflict do nothing` của HQL (Hibernate 7), nên vẫn là JPA, không phải native query. Repo chưa có chỗ nào dùng kiểu này, nên test đồng thời của bước 2 là chỗ kiểm chứng. Nếu không chạy được, tôi hỏi owner trước khi dùng native query.

## Thanh toán

```mermaid
sequenceDiagram
    participant N as Người học
    participant B as Backend
    participant P as payOS
    N->>B: Mua gói PRO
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
- payOS báo chưa trả hoặc không biết đơn này (mã `101`), và đơn đã quá hạn hơn 5 phút: ghi `EXPIRED`. Nhờ vậy đơn bị kẹt do server sập giữa chừng không bị hỏi mãi. Tiền đến muộn vẫn được cấp gói qua webhook.
- Còn lại, hoặc payOS lỗi, thì để lượt sau.

Hai đơn khác nhau của người chưa có gói được trả cùng lúc thì một bên có thể đụng ràng buộc một gói `ACTIVE`. Đơn đó được thử lại ngay một lần, thời hạn cộng dồn.

Job này cũng cho phép thử ở máy dev, nơi payOS không gọi webhook tới được. Nếu webhook hỏng, người mua chờ thêm khoảng một đến hai phút.

Quay về `/account/plan/orders/{id}` của BandUp, trang này thuộc task màn hình. Tham số payOS gắn vào URL quay về không đáng tin. Màn hình quay về chỉ hỏi backend trạng thái đơn.

### Hoàn tiền

1. Người mua liên hệ. Owner xem đơn và số lượt đã dùng, rồi chuyển khoản tay.
2. Admin ghi nhận: đơn `PAID` thành `REFUNDED`, `ends_at` lùi phần thời gian ứng với số tiền của đơn theo giá gói hiện tại. Đơn cùng gói là một tháng. Nếu vì vậy mà hết hạn thì gói thành `CANCELLED`.

Hệ thống không tự kiểm điều kiện 7 ngày, để owner còn xử lý được ngoại lệ. Gói trọn đời không bị ảnh hưởng.

## API

| Route `/api/v1/billing` | Ai | Nội dung |
|---|---|---|
| `GET /plans` | Đã đăng nhập | Gói đang bán. Chưa mở bán thì rỗng |
| `GET /me` | Đã đăng nhập | Gói của tôi, ngày hết hạn, từng tính năng: tổng lượt, đã dùng, ngày làm mới |
| `POST /free-ai` | Đã đăng nhập | Nhận lượt AI miễn phí. Gọi lặp không đổi gì |
| `POST /orders` | Đã đăng nhập | Gửi `planCode`, nhận `id`, `checkoutUrl`, `expiresAt` |
| `GET /orders`, `GET /orders/{id}` | Chủ đơn | Đơn của tôi |
| `POST /payos/webhook` | payOS | Như trên |

| Route `/api/v1/admin/billing` | Nội dung |
|---|---|
| `GET /orders` | Mọi đơn, mới nhất trước, lọc theo trạng thái |
| `POST /orders/{id}/refund` | Ghi nhận đã hoàn tiền |
| `GET /users/{userId}` | Gói và lượt của một người |
| `PUT /users/{userId}/plan` | Cấp gói. Bật trọn đời: `{"planCode": "PRO_LIFETIME"}`. Gói khác thì kèm `endsAt` |
| `DELETE /users/{userId}/plan` | Thu gói, về `FREE` |

Billing không gọi identity (hai module cùng tầng), nên cấp gói không kiểm `userId` có tồn tại. Màn hình admin luôn chọn từ danh sách người dùng.

| Mã lỗi | HTTP | Khi nào |
|---|---|---|
| `PLAN_NOT_FOR_SALE` | 409 | Gói không tồn tại hoặc chưa mở bán |
| `PLAN_NOT_NEEDED` | 409 | Đã có gói trọn đời |
| `PLAN_DOWNGRADE` | 409 | Mua gói thấp hơn khi gói hiện tại còn hạn |
| `GOOGLE_REQUIRED` | 409 | Nhận lượt miễn phí khi chưa liên kết Google |
| `FREE_AI_TAKEN` | 409 | Tài khoản Google này đã nhận lượt ở nơi khác |
| `FREE_AI_NOT_CLAIMED` | 403 | Free user dùng AI khi chưa nhận lượt |
| `FREE_AI_SOLD_OUT` | 409 | Hết suất miễn phí của hôm nay |
| `PAYMENT_UNAVAILABLE` | 503 | payOS lỗi hoặc server chưa có khoá |
| `INVALID_SIGNATURE` | 400 | Webhook sai chữ ký |
| `ORDER_NOT_PAID` | 409 | Hoàn tiền cho đơn chưa trả |
| `FEATURE_LOCKED` | 403 | Gói không có tính năng này |
| `QUOTA_EXCEEDED` | 409 | Hết lượt. `details` có ngày làm mới |

## Dữ liệu

Billing `V2`, không sửa V1:

- Thêm bảng `feature_hold`: `request_id` duy nhất, `user_id`, `feature_code`, `period_start`, `status`, thời điểm. Có index cho lượt đang treo.
- Thêm bảng `free_ai_claim` (người dùng, mã băm Google, cả hai duy nhất) và `free_ai_day` (ngày, tính năng, đã dùng). Tổng số bảng từ 64 thành 67.
- `plan_feature`: `monthly_quota` đổi tên thành `quota` và không được trống, thêm `quota_period` là `MONTH` hoặc `ONCE`.
- `feature_usage.period_start` đổi từ ngày sang thời điểm, để lên gói trong cùng ngày có dòng đếm riêng. Bảng này chưa có dữ liệu ở đâu.
- Mã tính năng: `AI_WRITING_GRADING`, `AI_SPEAKING_LIVE` (buổi 12 phút), `AI_SPEAKING_TRIAL` (phần thử 4 phút).
- `payment_order`: thêm trạng thái `REFUNDED` và cột `refunded_at`. Có index theo `user_id` và theo đơn `PENDING`.
- Năm gói và số lượt ở bảng trên. `is_active` nghĩa là **đang bán**: tất cả là `false` cho tới khi mở bán (Q3). `FREE` và `PRO_LIFETIME` không bao giờ bán: có `CHECK` buộc gói giá 0 không được mở bán.

Identity `V4`: quyền `billing:manage` cho `ADMIN`.

Seed dev bỏ hai gói cũ, thay bằng mở bán ba gói trả tiền. Checksum của seed đổi, nên DB từng chạy profile `dev` phải tạo lại. DB chạy bằng Compose không bị ảnh hưởng.

**Owner đổi ngày 26/12/2026 (BAND-62):** billing V5 bỏ cột `is_active`, mọi gói tháng luôn được bán. Các chỗ nói "chưa mở bán" trong spec này là lịch sử.

## Cấu hình

| Biến | Ghi chú |
|---|---|
| `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` | Để trống thì app vẫn chạy, mua hàng trả 503, webhook bị từ chối |

- Thêm tên vào `.env.example` và `compose.yml`. Production bật sau: owner thêm ba khoá vào file SOPS và ba dòng vào `deploy/compose.prod.yaml` trong cùng một PR, vì `deploy/check.sh` từ chối tên biến chưa có trong file SOPS.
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
| Lượt miễn phí | Chưa liên kết Google, một Google cho hai tài khoản (cả khi gọi cùng lúc), gỡ rồi gắn lại, hết trần ngày với 8 yêu cầu cùng lúc, phần Nói thử không làm mới sang tháng sau |
| Đổi gói | Mua lại và lên gói đều đầy lượt ngay và giữ đúng số ngày còn lại, xuống gói bị chặn, đơn gói thấp trả muộn, hoàn tiền sau khi lên gói |
| Trọn đời | Không có trong danh sách bán, đặt đơn bị từ chối, DB từ chối mở bán, chỉ admin bật và tắt được |
| Giữ lượt an toàn khi chạy lại | Cùng một mã 8 lần cùng lúc: trừ một lượt. `release` hai lần trả một lượt. Lượt treo 48 giờ được trả |
| Đúng số tiền | Thiếu, thừa, sai tiền tệ, mã khác `00`: không cấp, sự kiện còn đó |
| Chỉ webhook được mở | Đường dẫn khác, phương thức khác, thêm `/` cuối: vẫn 401 hoặc 403 |
| Thời hạn | Cộng dồn, mua lại sau khi hết hạn, ngày 31, hết hạn không cần job, tháng hạn mức theo ngày mua |
| Phân quyền | Khách, học viên, người duyệt, admin thiếu 2FA, admin, trên từng route |
| Không lộ khoá và thông tin ngân hàng | Đặt chuỗi bí mật vào payload và lỗi giả, soi log, response và DB |
| Tiền thật (Q6), owner làm | Một đơn nhỏ trên kênh thử, sau khi sửa giá và mở bán gói **chỉ trong DB dev**: link, QR, webhook thật qua một tunnel tạm, hoàn tiền |

Chạy `mvnw verify`, OpenAPI, type cho frontend, Bruno cho từng route và Gitleaks.

## Tài liệu sửa cùng PR

- Thiết kế v2: dòng "Không thu phí ở v2", mục "Gói Pro" (còn ghi `PREMIUM`, `isLifeTime`) và "nạp tiền (VNPay có sẵn)".
- `target.md`: ghi rõ listener nằm trong practice và gọi billing (Q8).
- `database.md`, `db/billing.sql`: bảng và cột mới.
- `audit/frontend.md`, `audit/backend.md`: giữ nguyên, vì là ghi chép tại thời điểm audit.

## Không làm

- Màn hình (Q5). Task mới cần: gói của tôi, trang quay về sau thanh toán, bảng gói, cấp gói và hoàn tiền trong AdminUsers, chữ mới cho ProLocked (đang ghi "chưa mở nạp tiền").
- Gọi AI thật và chặn trong practice (BAND-24).
- Gói 3 tháng và gói năm, mã giảm giá, tự gia hạn, email nhắc hết hạn, hoá đơn, đổi số lượt bằng giao diện, nút huỷ đơn.
- Mục "biến ý thành câu", bổ sung từ và sinh đề: thêm mã tính năng khi có task gọi AI cho chúng.

## Thứ tự làm

1. Migration, năm gói, đọc gói hiện tại và số lượt.
2. `BillingApi`: giữ, chốt, trả lượt, job lượt treo.
3. Lượt AI miễn phí: endpoint nội bộ ở auth, nhận lượt, trần ngày.
4. Cấp và thu gói của admin, quyền `billing:manage`.
5. Adapter payOS và chữ ký.
6. Tạo đơn, đổi gói, webhook, mở đúng một đường dẫn, đối soát.
7. Hoàn tiền, danh sách đơn.
8. Cấu hình, tài liệu, Bruno, OpenAPI. Sau đó thử tiền thật nếu Q6 được duyệt.

Bước 1–7 không cần khoá payOS.

## Rủi ro

- **Giá dựa trên ước tính**, chưa có lần chấm thật nào. Xem lại trước khi mở bán.
- **Giả định về tài khoản ngân hàng.** payOS ghi rằng với tài khoản liên kết VietQR Pro, chuyển sai số tiền sẽ bị ngân hàng từ chối hoặc hoàn lại. Loại tài khoản khác thì tiền có thể vào mà đơn không được xác nhận, admin phải xem log.
- **Thuế và quy định bán hàng online** cho cá nhân: tôi chưa tra. Owner nên kiểm trước khi mở bán.
- **BAND-51 (chính sách riêng tư)** cần thêm mục thanh toán qua payOS và mã băm tài khoản Google.
- **Task lớn hơn bản đầu** vì có lượt miễn phí và đổi gói, và chạm cả service auth. Nếu PR quá dài, tách bước 3 thành PR riêng, nhưng phải xong trước khi BAND-24 bật AI thật.

## Nguồn

Đọc ngày 24/12/2026: [API payOS](https://payos.vn/docs/api/), [webhook](https://payos.vn/docs/du-lieu-tra-ve/webhook/), [chữ ký](https://payos.vn/docs/tich-hop-webhook/kiem-tra-du-lieu-voi-signature/), [URL quay về](https://payos.vn/docs/du-lieu-tra-ve/return-url), [môi trường test](https://payos.vn/docs/moi-truong-test), [câu hỏi thường gặp](https://payos.vn/docs/cau-hoi-thuong-gap), [trạng thái đơn trong SDK Java](https://github.com/payOSHQ/payos-lib-java/blob/main/src/main/java/vn/payos/model/v2/paymentRequests/PaymentLinkStatus.java).
