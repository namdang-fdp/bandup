# Bảng điều khiển admin

**27/12/2026 · BAND-104, BAND-98 · nhánh `feature/band-104-admin-control`**

Owner duyệt hướng làm và cả 10 mục bổ sung ngày 27/12/2026, và yêu cầu làm luôn từ spec tới code. Phần "Tôi tự chốt" ở cuối là những điểm owner chưa nói tới.

## Vì sao

Owner sẽ quản lý BandUp hoàn toàn qua web, chỉ SSH khi server sập. Hôm nay muốn tắt phòng nói phải sửa file compose rồi deploy, không biết ai đang dùng web, không thấy tiền ra vào, và mở Dozzle không thấy lượt gọi nào.

**Thành công là:** owner mở một phòng nói cho đúng hai người, thấy ngay hôm nay tốn bao nhiêu, ai đang online, và được báo trước khi vượt tiền, không cần mở terminal.

**Không được xảy ra:** đọc cấu hình lỗi mà tính năng tốn tiền tự mở; trần GB không có tác dụng; người học mất bài hoặc mất lượt vì admin tắt tính năng; lộ nội dung bài làm cho admin; deploy xong mà hành vi trên production tự đổi.

## Các cách đã cân nhắc

| Việc | Đã chọn | Đã bỏ |
|---|---|---|
| Admin thử tính năng | Mức "người được chọn", owner thử bằng tài khoản học riêng | Nút "xem như người học": admin vẫn dính phần học |
| Biết ai đang làm gì | Backend ghi lượt gọi, web báo trang đang mở | Chỉ backend: không biết trang. PostHog: gửi dữ liệu ra ngoài |
| Màn tổng hợp | Mỗi module tự trả số của mình, web ghép | Một module join mọi bảng: trái luật 7 của `modules.md` |
| Cảnh báo tiền AI | Chuyển từ `ai-service` sang Spring | Để cả hai nơi: hai ngưỡng khác nhau |

## Hai module mới

- **`control`**, tầng dưới cùng, thấp hơn `identity` và `billing` vì cả hai phải hỏi nó. Giữ công tắc, danh sách người được chọn, hạn mức, thông báo toàn web và lịch sử thao tác admin. Chỉ lưu mã người dùng, không gọi module nào.
- **`monitor`**, tầng trên cùng. Giữ lượt xem trang, số liệu route, lỗi, cảnh báo. Đọc chi phí AI, sức khoẻ service và việc chạy nền.

Lý do và luật tầng ở [ADR-017](../../adr/017-control-and-monitor.md).

## A. Công tắc

Ba mức: `OFF`, `CHOSEN`, `EVERYONE`. Danh sách người giữ riêng, nên đổi mức qua lại không mất danh sách. Admin **không** tự động nằm trong danh sách.

| Mã | Tính năng | Mức lúc chạy lần đầu |
|---|---|---|
| `ROOMS` | Phòng học | `ROOM_ENABLED` bật thì mọi người, không thì tắt |
| `CALLS` | Gọi nhóm trong phòng học | `ROOM_VIDEO_ENABLED`, như trên |
| `SPEAKING_ROOM` | Phòng nói | Mọi người |
| `WRITING_GRADING` | Chấm Viết | Mọi người |
| `IDEA_FEEDBACK` | Biến ý thành câu | Mọi người |
| `SHADOWING` | Chấm phát âm khi nhại | Mọi người |
| `TEST_IMPORT` | AI đọc đề từ file | Mọi người |
| `TEST_GENERATION` | AI sinh đề | Mọi người |
| `TRANSCRIPT_DRAFT` | AI viết transcript | Mọi người |
| `MOCK_EXAM` | Thi thử (BAND-53), chặn lúc bắt đầu, đang thi thì thi hết | Mọi người |
| `AI` | Công tắc tổng của AI | Mọi người (chỉ có bật và tắt) |
| `SIGN_UP` | Đăng ký mới | Mọi người (chỉ có bật và tắt) |

Lần deploy đầu tiên không đổi gì so với hôm nay. Từ đó biến môi trường không còn tác dụng với ba giá trị đã có trong database.

- **Server chặn.** Mỗi lần nhận việc mới, module hỏi `ControlApi.open(mã, người)`, đọc thẳng database. Không đọc được thì request lỗi, tức là đóng.
- **Chỉ chặn lúc nhận việc.** Việc đã nhận thì chạy xong, nên không ai mất bài hay lượt. Áp dụng cho cả tắt tổng và chạm trần tiền.
- **Phòng nói:** chặn lúc tạo buổi và lúc cấp vé cho buổi chưa vào. Buổi đang nói thì nói nốt, dài nhất 15 phút. Lỗi trả về là `SPEAKING_UNAVAILABLE` sẵn có, nên phòng thi thử hiểu được.
- **Cuộc gọi:** tắt hoặc bị bỏ khỏi danh sách thì ngắt trong 10 giây.
- **Bộ đếm GB, đồng hồ phòng và cửa WebSocket** không còn phụ thuộc vào lúc khởi động: `CallClockJob` và `StudyClockJob` luôn chạy, `RealtimeConfiguration` hỏi công tắc ở mỗi lần bắt tay.
- **Web** hỏi lại mỗi 20 giây khi tab đang mở, nên menu đổi theo trong khoảng đó. API thì chặn ngay.

**Hạn mức chỉnh được:** trần hình 900 GB, trần gọi 980 GB (trần hình không được cao hơn), trần cứng AI mỗi tháng, mức AI của nhập và sinh đề mỗi ngày (2 USD) và phần của lô nội dung (1 USD), lượt miễn phí mỗi ngày cho Viết, Nói, nhập đề, tỷ giá USD sang VND, và các ngưỡng cảnh báo.

**Tặng lượt:** admin tặng N lượt của một tính năng cho một người, có thể có hạn dùng. Lượt của gói dùng trước, lượt tặng dùng sau. Gói không có tính năng đó thì lượt tặng vẫn mở được. Lượt tặng không cần liên kết Google và không tính vào trần miễn phí mỗi ngày. AI hỏng thì trả lại đúng nơi đã lấy.

## B. Tiền

- Chi phí AI theo ngày, tính năng, nhà cung cấp, model, số lượt lỗi, và người dùng nhiều nhất. Không có nội dung bài.
- Tiền thu, hoàn tiền theo ngày và tháng, số người theo gói, thu trừ chi phí AI. Tỷ giá do admin nhập và luôn hiện cạnh số tiền.
- Mức dùng gói miễn phí: GB cuộc gọi (tháng UTC, vì Cloudflare tính vậy), giờ Azure Speech.
- **Mọi con số tiền dùng tháng và ngày Việt Nam.** Sổ của `ai-service` lưu thời điểm chính xác nên gom theo giờ Việt Nam được, không phải cộng hai loại tháng.

**Trần cứng AI:** mỗi phút Spring hỏi tổng tháng. Chạm trần thì ngừng nhận việc AI mới tới hết tháng hoặc tới khi nâng trần. Trần chưa đặt thì không chặn.

## C. Người dùng và route

- Web gửi `POST /pulse` mỗi 20 giây khi tab đang hiện, kèm mẫu đường dẫn như `/practice/[testId]`, không kèm mã hay tham số. Câu trả lời có công tắc và thông báo toàn web, nên không cần thêm lời gọi nào.
- **Đang online** là có lời gọi trong 5 phút gần nhất.
- Số liệu từng route gom trong bộ nhớ, ghi mỗi phút: lượt gọi, lỗi 4xx, lỗi 5xx, tổng thời gian và biểu đồ độ trễ để tính p50, p95. Server tắt đột ngột mất nhiều nhất một phút.
- Giữ lượt xem trang và ngày hoạt động của từng người 90 ngày, lỗi 14 ngày, số liệu route 90 ngày. Số tổng theo ngày giữ lâu dài và không gắn với ai.
- Tìm người dùng theo tên và email. Email nằm ở `auth`, Spring hỏi qua API nội bộ và không lưu lại.
- Trang từng người: hoạt động, gói, lượt đã tặng, chi phí AI, tính năng được mở riêng, thiết bị đang đăng nhập.

## D. Cảnh báo

Gửi Discord và hiện trên trang đầu của admin. Mỗi cảnh báo mở một lần, tự đóng khi hết, mở lại mới báo lại.

| Cảnh báo | Mặc định |
|---|---|
| Tiền AI so với trần tháng | 50, 80, 100% |
| GB cuộc gọi so với trần hình | 80% |
| Giờ Azure Speech so với 5 giờ | 80% |
| Lỗi 5xx trong 10 phút | từ 10 lỗi |
| p95 của một route trong 10 phút | trên 3 giây, ít nhất 20 lượt |
| Việc chạy nền hỏng hẳn | từ 1 |
| Đăng nhập sai trong 10 phút | từ 30 |
| Service không trả lời | 3 phút liền |
| Đơn sai số tiền hoặc trả thiếu | từng đơn |

Backend sập thì không tự báo được. Cần một dịch vụ bên ngoài gọi `/api/v1/site`, việc này owner tự đăng ký.

## E. Log

Mỗi lượt gọi một dòng: phương thức, mẫu route, mã trả về, thời gian, mã người dùng, mã `req`. Mã này trả về trong header `X-Request-Id`, đi theo sang `ai-service`, và nằm trong bảng lỗi để tìm trên web. **Không** ghi tham số URL (có thể chứa token), IP, email, nội dung gửi lên. Bỏ qua kiểm tra sức khoẻ. Lỗi 500 được ghi kèm stack trace; hiện nay `GlobalExceptionHandler` nuốt mất.

## F. Vận hành

Việc chạy nền (xem việc hỏng, chạy lại), sức khoẻ từng service, dung lượng database, hỏi lại payOS cho một đơn, thông báo toàn web, tạm ngừng đăng ký, việc cần xử lý.

**Không đưa lên web:** khởi động lại container, chạy SQL, sửa khoá, deploy. Chiếm được tài khoản admin không được phép thành chiếm được server.

## Giao diện

Quy tắc của owner, áp dụng ở đây: bảng điều khiển theo **Notion**, tìm kiếm và bộ lọc theo **Airbnb** (một thanh gọn), tối giản theo **Muji**, trình bày số theo **Pentagram** (một con số lớn, một câu nói nó nghĩa là gì), chuyển động theo **Apple**, tương tác theo **Framer**. Màu, chữ, thẻ, nút theo `design/system`. Bento grid, biểu đồ `recharts` qua `components/ui/chart`, có tooltip giải thích.

**Không dùng:** ô số xám, icon trong ô màu, danh sách phẳng, hai hàng chip lọc.

Tài khoản có role ADMIN chỉ thấy khu quản trị, kể cả khi phiên đã quá 12 giờ: lúc đó thấy màn đăng nhập lại, không rơi về trang học. Trang học chuyển hướng về `/admin`. Vẫn mở được phần soạn nội dung, blog, giám khảo, đề xếp trình độ và tài khoản.

```
/admin            ┌──────────────────────────┬─────────────┐
Tổng quan         │ Đang online 12           │ Cần xử lý   │
                  │ [đường 24 giờ]           │ 3 đề chờ... │
                  ├────────────┬─────────────┼─────────────┤
                  │ Tiền AI    │ Thu trừ chi │ Phòng nói   │
                  │ [vòng/trần]│ [cột tháng] │ ◐ 2 người   │
                  ├────────────┴─────────────┼─────────────┤
                  │ Người dùng 30 ngày [vùng]│ Sức khoẻ    │
                  └──────────────────────────┴─────────────┘
/admin/features   Từng tính năng: tên, ba mức, ai được chọn. Dưới là hạn mức.
/admin/money      Chi phí theo ngày (cột chồng), theo tính năng, thu và hoàn, gói miễn phí.
/admin/traffic    Đang online, giờ cao điểm, quay lại, trang dùng nhiều, route.
/admin/users      Tìm, lọc. /admin/users/[id]: một người, một bento.
/admin/system     Service, việc nền, lỗi, thông báo toàn web.
/admin/alerts     Cảnh báo đang mở, đã qua, ngưỡng.
/admin/history    Ai đổi gì, lúc nào.
```

Điện thoại 390 px: bento về một cột, bảng rộng cuộn ngang trong thẻ.

## Quyền

Dùng quyền có sẵn: `user:manage` cho công tắc, người dùng, lưu lượng, hệ thống; `billing:manage` cho tiền và tặng lượt. Cả hai chỉ ADMIN có, kèm 2FA và phiên dưới 12 giờ.

## Biến môi trường

| Lên web | Ở lại file |
|---|---|
| `ROOM_ENABLED`, `ROOM_VIDEO_ENABLED`, `ROOM_VIDEO_CAP_GB`, `ROOM_AUDIO_CAP_GB` (còn là giá trị ban đầu) | Mọi khoá và mật khẩu, trong SOPS |
| `AI_MONTHLY_ALERT_USD` (thay bằng trần và mốc phần trăm) | Địa chỉ service, database, `APP_URL`, tài khoản nhà cung cấp |
| `bandup.content.ai-budget`, `bandup.billing.free-ai` | `ADMIN_MFA_REQUIRED`, `INITIAL_ADMIN_EMAIL`, bộ nhớ JVM |

`AI_ALERT_WEBHOOK_URL` chuyển từ `bandup-ai` sang `bandup-backend`, vẫn trong SOPS.

## Khoá thật

`.env` có khoá thật. Chỉ dùng để **đọc**: GB của Cloudflare, trạng thái đơn đã có. Không tạo đơn payOS (không có môi trường thử), không gọi nhóm, và giữ `AI_PROVIDER=fake` vì Azure Speech miễn phí chỉ có một chỗ và có thể đang là khoá của production. Database ở máy trống, nên trang tiền sẽ ít số.

## Tôi tự chốt

1. Admin không mặc nhiên thuộc "người được chọn". Muốn tự dùng thì tự thêm mình.
2. Trần cứng AI để trống lúc đầu. `AI_MONTHLY_ALERT_USD` chỉ là ngưỡng báo, tự biến nó thành trần thì AI có thể tắt giữa tháng mà owner không ngờ.
3. Tỷ giá ban đầu 26.000 VND, owner sửa lại.
4. Tạm ngừng đăng ký chặn ở `auth`, trước khi gửi email. Người cũ đăng nhập bình thường.
5. Sửa công tắc không đòi mã 2FA mới, vì phiên admin đã có 2FA và dưới 12 giờ.
6. Người bị khoá hoặc bị bỏ khỏi danh sách vẫn xem được kết quả cũ của mình.

## Kiểm

Ba mức với người thường, người được chọn, admin, người chưa đăng nhập. Bật cuộc gọi sau khi backend đã chạy thì GB được đếm và hai trần có tác dụng. Ngày giáp tháng theo giờ Việt Nam. Trả lại lượt tặng. Trần cứng không đụng việc đã nhận. Log không chứa tham số URL. Người không có quyền nhận 403 ở mọi API mới. Trình duyệt thật: vi, en, bàn phím, 390 px.
