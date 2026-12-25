# Epic Gói và thanh toán: BAND-62, BAND-99, BAND-63, BAND-61

**Owner duyệt 25/12/2026** · [Giao việc và chia đợt](../plans/2026-12-25-epic-plans-billing.md) · Nền: [spec BAND-23](2026-12-24-band-23-billing-payos-design.md)

## Mục đích

Người học xem được gói, mua được, biết mình còn gì và khi nào hết. Admin quản lý được đơn và gói. Quy tắc tiền giữ nguyên theo BAND-23. Epic này **không mở bán**.

## Đã có và còn thiếu

| Đã có | Còn thiếu |
|---|---|
| API xem gói, nhận lượt miễn phí, đặt đơn, xem đơn, webhook, đối soát | Xem trước khi mua, lọc theo mã đơn, gói của nhiều người cùng lúc |
| API admin: đơn, hoàn tiền, cấp và thu gói | Màn hình. `AdminOrderResponse` chỉ có `userId`, không có tên |
| Nút nhận lượt miễn phí ở màn chấm Viết (PR #73) | Bảng gói, gói của tôi, kết quả thanh toán |
| Email nhắc học đi qua `auth` | Đường đó chỉ nhận nội dung nhắc học, không dùng lại được cho gói |

Đọc lại đối chiếu với code, các chỗ API hiện tại chưa đủ cho màn hình:

1. **Bỏ ngang rồi mua lại thì kẹt.** Người mua bấm huỷ ở payOS nhưng đơn còn `PENDING` tới một, hai phút, chờ job đối soát. Đặt lại trong lúc đó thì nhận đúng link đã huỷ. Cần cho trang quay về hỏi payOS ngay.
2. **Người mua không thấy mã đơn.** `OrderResponse` không có `orderCode`, mà chính sách bảo họ gửi mã đơn.
3. **"Chưa dùng lượt nào từ lúc trả" chưa đếm được.** Số lượt của gói hiện tại sai khi người mua đã lên gói sau đơn đó. Phải đếm `feature_hold` từ `paid_at`.
4. **Ngừng bán không được giấu chính sách** với người đã mua.

## Phương án

**Công tắc mở bán cho trang công khai:**

| Phương án | Đánh đổi |
|---|---|
| **A. `plan.is_active` là công tắc duy nhất, `GET /plans` thành công khai** (chọn) | Mọi màn hình và trang tự ẩn, tự hiện theo một chỗ. Mở bán là một migration |
| B. Code trang chỉ merge vào ngày mở bán | Không kiểm được trên production, PR mở bán to |
| C. Thêm biến môi trường bật bán | Tắt nhanh hơn, nhưng thành hai công tắc có thể lệch nhau |

**Email nhắc hết hạn:** billing và identity cùng tầng nên billing không gọi identity được.

| Phương án | Đánh đổi |
|---|---|
| **A. Billing phát event, identity nghe rồi tạo job gửi qua `auth`** (chọn) | Đúng ADR-001 và `backend/AGENTS.md`. Thêm một route ở `auth` |
| B. Đặt trong `engagement` | Đường gửi có sẵn, nhưng epic này không được sửa module đó |
| C. Billing tự gọi `auth` | `auth` không biết mã người dùng của Spring, billing không biết mã của `auth` |

## Quyết định kỹ thuật

- Frontend không tự tính tiền hay ngày. Thêm API xem trước, dùng chung `PlanPolicy` với lúc cấp gói (BAND-62 đề xuất).
- Hiện đủ lượt Viết và Nói như trong bảng gói (owner chốt). Phòng nói chưa chạy khi viết spec này, owner chỉ mở bán khi đã có.
- `billing:manage` thấy và mua được gói trả tiền cả khi chưa bán (câu 2).
- Cảnh báo mất lượt chỉ khi đang có gói trả tiền còn hạn **và** còn lượt. Lượt miễn phí không tính là mất, vì hết gói lại dùng được.
- Khi chưa mở bán: ai đăng nhập cũng vào được "Gói của tôi" để xem lượt còn, nhận lượt miễn phí và liên kết Google. Không có bảng gói, giá hay nút mua. Lịch sử đơn hiện khi người đó có đơn, không phụ thuộc đang bán hay không.
- Thêm mã `AI_TEST_IMPORT` theo Q2 của [epic Nguồn đề](2026-12-25-epic-exam-sources-design.md): mỗi tháng `FREE` 1, `PRO_LITE` 2, `PRO` 4, `PRO_MAX` 6, `PRO_LIFETIME` 30, trần ngày cho tài khoản miễn phí là 3. Trang gói và cảnh báo mất lượt chỉ hiện tính năng đã có chữ, nên lượt này ẩn tới khi PR của epic đó thêm chữ.
- Tên gói giữ như DB: Pro Lite, Pro, Pro Max, Pro Lifetime, Free (hiện là "Miễn phí").

## Màn hình

![Màn hình rộng](2026-12-25-band-62-screens.jpg)

![Điện thoại 390 px](2026-12-25-band-62-phone.jpg)

Phác thảo để chốt bố cục và chữ. Bản thật dùng shadcn và token trong `design/system`.

| Trang | Ai | Nội dung |
|---|---|---|
| `/account/plan` | Đã đăng nhập | Gói hiện tại, ngày hết hạn, lượt còn, ngày làm mới. Gói miễn phí: nút nhận lượt, liên kết Google. Bảng gói khi đang bán. Lịch sử đơn khi có đơn |
| Hộp xác nhận trước khi trả | Người mua | Giá, hạn mới, ngày được giữ, lượt sẽ mất (ô phải tự đánh dấu), đường dẫn chính sách, "không tự trừ tiền" |
| `/account/plan/orders/{id}` | Chủ đơn | Mã đơn và trạng thái: đang chờ, đã trả, huỷ, hết hạn, lỗi, đã hoàn. Mở trang thì gọi `check` một lần, rồi hỏi backend mỗi 3 giây, sau 2 phút thì mỗi 15 giây. Không đọc tham số URL |
| `/admin/orders` | `billing:manage` | Lọc trạng thái, tìm theo mã đơn, ghi nhận hoàn tiền |
| `/admin/users` | `billing:manage` | Thêm cột Gói, hộp cấp và thu gói |
| `/purchase-policy` | Công khai | Chính sách, hiện khi đang bán, hoặc khi người xem là admin hay đã có đơn. Còn lại 404 |

- Hộp hoàn tiền ghi rõ: **nút này không chuyển tiền**. Hiện số ngày từ lúc trả và số lượt đã dùng từ lúc đó, cảnh báo khi ngoài điều kiện, vẫn cho ghi nhận.
- Đường vào "Gói của tôi": một mục trong menu tài khoản ở thanh bên, cho mọi người đã đăng nhập. Màn chấm Viết hết lượt hoặc bị khoá dẫn tới đó khi đang bán. Chữ cũ "Chưa mở nạp tiền" trong design không dùng.
- Footer trang chủ thêm đường dẫn chính sách khi đang bán.

## Hợp đồng API

| Thay đổi | Chi tiết |
|---|---|
| `GET /billing/plans` | Công khai. Trả gói đang bán; thêm gói tháng chưa bán nếu người gọi có `billing:manage` |
| `POST /billing/orders` | Người có `billing:manage` đặt được gói tháng chưa bán |
| `GET /billing/orders/preview?planCode=` | Mới. `{planCode, planName, priceVnd, endsAt, daysLeft, daysKept, lostUses:[{feature,left}]}`. `daysLeft` là ngày còn của gói cũ, `daysKept` là sau quy đổi. Lỗi giống đặt đơn |
| `POST /billing/orders/{id}/check` | Mới, chủ đơn. Đơn đang chờ thì hỏi payOS ngay, dùng chung code với job đối soát. payOS lỗi thì trả đơn như cũ. Tối đa 10 lần mỗi phút |
| `OrderResponse` | Thêm `orderCode`, `refundedAt` |
| `GET /admin/billing/orders` | Thêm lọc `orderCode`; `AdminOrderResponse` thêm `planName` |
| `GET /admin/billing/orders/{id}/refund-check` | Mới. `{daysSincePaid, usesSincePaid, withinPolicy}`. Lượt đã trả lại không tính |
| `GET /admin/billing/plans?userIds=` | Mới. `[{userId, planCode, planName, endsAt}]`, tối đa 100. Người dùng miễn phí cũng có dòng |
| `GET /admin/users?ids=` | Thêm lọc, để màn đơn hiện tên. Vẫn cần `user:manage` |

Không thêm mã lỗi. Bruno từ 420.

## Nhắc hết hạn (BAND-61)

```mermaid
flowchart TD
    A["billing: job mỗi giờ"] --> B["Gói đang chạy, còn dưới 3 ngày"]
    B --> C["Ghi billing.plan_notice và phát event"]
    C --> D["identity: listener tạo job"]
    D --> E["auth: /internal/plan-ending"]
    E --> F["Email"]
```

- Hai lần: khi còn dưới 3 ngày, và khi còn dưới 24 giờ. Nếu job lỡ lần đầu mà đã còn dưới 24 giờ thì chỉ gửi lần sau.
- Billing `V3`: index cho `feature_hold` theo người dùng, và bảng `plan_notice`, duy nhất theo `(subscription_id, stage, ends_at)`. Chạy lại không gửi trùng. Hoàn tiền làm đổi hạn thì tính theo hạn mới.
- Mua lại, lên gói, thu gói đóng dòng cũ, nên dòng cũ không còn được nhắc.
- Identity `V6`: bảng `plan_mail` có trạng thái, là chốt chống gửi trùng thật (khoá chống trùng của Resend chỉ giữ 24 giờ). Khoá chính là mã của `plan_notice`, nên event đến hai lần không tạo hai thư. Job bỏ qua nếu hạn đã qua, và bỏ thư "3 ngày" nếu chỉ còn dưới 24 giờ.
- Email vi và en theo ngôn ngữ người dùng, giờ Việt Nam. Một nút dẫn tới "Gói của tôi", nơi có nút mua khi đang bán.
- **Giới hạn biết trước:** nếu `auth` hỏng đúng lúc và người học mua lại trước khi job thử lại, họ có thể nhận một thư theo hạn cũ.
- Gửi mail lỗi không chạm gói hay đơn. Thư tính chung hạn 100 thư/ngày của Resend; số thư gói rất nhỏ so với trần 50 của nhắc học.
- Test event đến hai lần, muộn, sai thứ tự.

## Trang chính sách (BAND-63)

Dùng chung khung `PolicyPage` với `/privacy`. Giá và số lượt không chép vào trang. Bản en dịch từ bản vi dưới đây. `{...}` là chỗ lấy từ cấu hình; thiếu biến `SELLER_*` thì không hiện dòng người bán.

> ### Chính sách mua gói và hoàn tiền
>
> **Người bán.** {SELLER_NAME} · {SELLER_ADDRESS} · mã số thuế {SELLER_TAX_CODE} · {email}
>
> **Bạn mua gì.** Gói dùng trong một tháng, mở thêm lượt AI để chấm bài Viết và luyện Nói. Số lượt và giá từng gói hiện ở trang Gói của tôi trước khi bạn trả. Phần còn lại của BandUp vẫn miễn phí. Dùng trên trình duyệt ở máy tính hoặc điện thoại.
>
> **Thanh toán.** Chuyển khoản bằng mã QR qua payOS. Giá là toàn bộ số bạn trả. Trả một lần, không lưu thẻ, **không tự gia hạn, không tự trừ tiền**. Hết hạn thì tài khoản về gói miễn phí, bài làm của bạn còn nguyên. Đơn chưa trả hết hạn sau 15 phút.
>
> **Lượt dùng.** Mua xong là đủ lượt ngay. Lượt làm mới mỗi tháng tính từ ngày mua. Lượt chưa dùng không cộng dồn. AI chấm hỏng thì lượt được trả lại.
>
> **Mua lại và đổi gói.** Ngày còn lại được giữ. Ví dụ: ngày 10/3 bạn mua Pro, hạn đến 10/4. Ngày 1/4 bạn mua Pro lần nữa thì hạn mới là 10/5 (một tháng từ 1/4, cộng 9 ngày còn lại), và bạn có đủ lượt ngay, nhưng lượt cũ chưa dùng thì mất. Lên gói cao hơn thì ngày còn lại được quy đổi theo giá, nên ít ngày hơn. Không chuyển xuống gói thấp khi gói cao còn hạn.
>
> **Hoàn tiền.** Trong **7 ngày** kể từ lúc trả, nếu bạn **chưa dùng lượt AI nào** kể từ lúc đó. Ví dụ trả ngày 10/3 thì yêu cầu trước hết ngày 17/3. Gửi thư tới {email} kèm mã đơn (xem ở Gói của tôi). Chúng tôi trả lời trong 2 ngày làm việc và chuyển khoản tay trong 7 ngày làm việc sau khi nhận số tài khoản. Hoàn xong, thời gian đã mua được trừ lại.
>
> **Trả tiền mà chưa thấy gói, hoặc chuyển sai số tiền.** Chờ vài phút rồi xem lại đơn. Vẫn chưa được thì gửi {email} kèm mã đơn và ảnh giao dịch. Chúng tôi cấp gói hoặc hoàn lại số tiền đã nhận.
>
> **Khi lỗi do BandUp, hoặc BandUp ngừng bán.** Nếu tính năng AI hỏng liên tục quá 3 ngày, hoặc BandUp ngừng dịch vụ, bạn được hoàn phần tiền ứng với số ngày chưa dùng. Ngừng dịch vụ sẽ được báo trước ít nhất 30 ngày. Các quyền khác theo Luật Bảo vệ quyền lợi người tiêu dùng không bị chính sách này thu hẹp.
>
> **Đổi giá hoặc số lượt.** Không đổi gói bạn đang dùng: giá đã trả giữ nguyên, số lượt không bị giảm cho tới hết hạn. Giá mới áp dụng cho lần mua sau.
>
> **Người dưới 18 tuổi** cần được cha mẹ hoặc người giám hộ đồng ý trước khi mua.
>
> **Ngừng dùng và khiếu nại.** Bạn không cần huỷ gì, vì không có gì tự trừ. Muốn chấm dứt sớm, gửi thư tới {email}; hợp đồng chấm dứt khi chúng tôi nhận thư, tiền chỉ được hoàn theo hai mục trên. Khiếu nại cũng gửi tới đó: trả lời trong 2 ngày làm việc (như ở trang quyền riêng tư), giải quyết trong 15 ngày.
>
> **Lượt AI miễn phí.** Cần liên kết Google, mỗi tài khoản Google nhận một lần, có giới hạn mỗi ngày cho cả hệ thống.

Câu nào do người làm tay: thời hạn trả lời, chuyển khoản hoàn tiền, hoàn khi lỗi hoặc ngừng bán, không giảm lượt (code áp số lượt mới ngay, nên khi đổi chỉ được tăng hoặc tạo mã gói mới). Còn lại lấy từ code theo BAND-23.

## Mục thêm ở `/privacy`

Phụ lục của BAND-51 chỉ có một dòng "thanh toán qua payOS", chưa có đoạn chữ sẵn. Trang lấy ngày cập nhật từ file chữ, không theo công tắc, nên chia làm hai:

**Đi cùng PR của epic**, vì thư nhắc chạy ngay cho gói admin cấp có hạn (đổi ngày cập nhật):

> Nếu gói của bạn có ngày hết hạn, chúng tôi gửi tối đa hai thư nhắc trước ngày đó.

**Đi cùng PR mở bán** (đổi ngày cập nhật):

> **Khi bạn mua gói.** BandUp lưu gói, số tiền, mã đơn, mã giao dịch, thời điểm và trạng thái, để cấp gói, đối soát và hoàn tiền. BandUp gửi cho payOS mã đơn và số tiền, không gửi tên hay email của bạn. Bạn trả tiền trên trang của payOS và ngân hàng; BandUp không lưu tên và số tài khoản người chuyển. Hồ sơ giao dịch được giữ để đối soát và giải quyết hoàn tiền.

Giao dịch thử của admin trước ngày mở bán chỉ thu dữ liệu của chính admin.

## Pháp lý: đã đọc tới đâu

| Điều | Nguồn | Đã đọc | Cần người có chuyên môn |
|---|---|---|---|
| Phải thông báo nền tảng trước khi vận hành (Đ.23); nội dung phải công khai: thông tin chủ quản (Đ.4), khiếu nại (Đ.7), giá (Đ.8), thanh toán (Đ.10), cách cung cấp dịch vụ (Đ.15), chấm dứt và hoàn tiền (Đ.16) | [NĐ 248/2026](https://congbaocdn.chinhphu.vn/180507251028987904/2026/7/18/469983-1784195076_v1_1784336573_signed.pdf) | Văn bản Công báo, các điều liên quan | Có: áp dụng cho cá nhân thế nào, mẫu tờ khai |
| Thông tin trước khi mua; người mua được chấm dứt trong 30 ngày nếu thông tin thiếu hoặc sai (Đ.37, 38) | [Luật 19/2023](https://caselaw.vn/van-ban-phap-luat/411464-luat-bao-ve-quyen-loi-nguoi-tieu-dung-so-19-2023-qh15-ngay-20-06-2023-cua-quoc-hoi) | Bản đăng lại, tới Đ.39. Không phải nguồn chính thức | Có |
| Gói một tháng không phải "dịch vụ liên tục" (từ 03 tháng, Đ.3) | như trên | như trên | Có |
| Ngưỡng doanh thu không chịu thuế (được nói là 1 tỷ đồng/năm), đăng ký hộ kinh doanh, hoá đơn | [bài tổng hợp](https://einvoice.vn/tin-tuc/hkd-doanh-thu-1ty-nam) | **Chưa đọc văn bản** | Có: hỏi kế toán |
| Người từ 15 đến dưới 18 tuổi (BLDS Đ.21) | [bài tư vấn](https://luatminhkhue.vn/giao-dich-dan-su-cua-nguoi-tu-du-15-tuoi-den-chua-du-18-tuoi.aspx) | **Chưa đọc văn bản** | Có |
| Luật TMĐT 122/2025 | [thuvienphapluat](https://thuvienphapluat.vn/van-ban/Thuong-mai/Luat-Thuong-mai-dien-tu-2025-so-122-2025-QH15-662035.aspx) | **Chưa đọc** | Có |

`/privacy` cũng nên đối chiếu Đ.5 của NĐ 248 trước khi mở bán.

## Các bước mở bán (owner làm, sau khi PR được merge)

Hiện chỉ owner và vợ dùng, chưa bán công khai. Owner làm các bước này khi bán thật. Bước 3 đến 5 làm được trước để thử thanh toán.

1. Hỏi người có chuyên môn về đăng ký kinh doanh và thuế.
2. Gửi thông báo nền tảng cho Bộ Công Thương và chờ xác nhận (NĐ 248 Đ.23, 24). Nơi nộp có lẽ là [online.gov.vn](https://online.gov.vn), tôi chưa kiểm.
   - Xem lại giá theo chi phí chấm thật, và phí payOS sau 31/12/2026 trong my.payos.vn.
   - Dùng hai kênh payOS riêng cho dev và production.
3. Thêm vào SOPS và `deploy/compose.prod.yaml`: 3 biến `SELLER_*` (3 biến `PAYOS_*` đã có sẵn). Deploy.
4. Đăng ký webhook `https://bandup.dorriss.com/api/v1/billing/payos/webhook` bằng `confirm-webhook`.
5. Bằng tài khoản admin: đọc trang chính sách, mua thật một gói, xem đơn thành `PAID` và gói được cấp, chuyển trả nếu cần rồi ghi nhận hoàn tiền.
6. Mở bán bằng một PR nhỏ: migration bật `is_active` cho ba gói, mục payOS ở `/privacy` và ngày cập nhật.

Tắt bán: một migration đặt lại `false`. Gói đã mua vẫn chạy.

## Kiểm thử

Theo luật chung của [file giao việc](../plans/2026-12-25-epic-plans-billing.md): `mvnw verify`, lint, check-types, test, build, test:smoke, trình duyệt thật qua proxy với payOS giả (mua mới, mua lại, lên gói, bỏ ngang, quá 15 phút, payOS lỗi), vi và en, bàn phím, 390 px, hai tài khoản.

## Không làm

Đổi giá hoặc số lượt bằng giao diện, mã giảm giá, hoá đơn, nút huỷ đơn, tự gia hạn, thông báo trong web (BAND-55), điều khoản sử dụng chung, hoàn tiền tự động, trang giá cho khách chưa đăng nhập.

## Owner đã chốt (25/12/2026)

| # | Việc | Chốt |
|---|---|---|
| 1 | Lượt Nói chưa có gì dùng | Cứ ghi đủ Viết và Nói. Đây là dự án riêng, chưa bán công khai; thủ tục làm khi bán thật |
| 2 | Admin mua thử khi chưa bán | Có |
| 3 | Luật hoàn tiền như bản nháp | Có, thêm task riêng BAND-99: owner tự chuyển khoản, hệ thống ghi nhận |
| 4 | Nhắc khi còn 3 ngày và 24 giờ, chỉ email, gồm gói admin cấp, không nút tắt, chấp nhận hiếm khi lọt thư theo hạn cũ | Đồng ý |
| 5 | Thông tin người bán ở biến môi trường, thông báo nền tảng trước khi bán | Đồng ý |
| 6 | Người dưới 18 tuổi | Theo đề xuất: ghi cần cha mẹ đồng ý, không thu ngày sinh |
