# Hàng đợi phòng nói và vé nhanh

**Owner duyệt các quyết định ngày 29/12/2026** · chưa có số Kaneo, thêm vào khi có

## Mục đích

Phòng nói có 5 chỗ. Người thứ 6 hiện bị báo đầy rồi phải tự thử lại. Sau task này họ được xếp hàng, làm việc khác trong lúc chờ và được gọi khi tới lượt. Người mua gói vào sớm hơn rõ rệt, người Free vẫn chờ có giới hạn.

**Không làm ở đây:** hẻm nhiều người, thêm lượt nói cho Free, đổi số chỗ, đổi các trần tiền.

## Owner đã chốt

- Vào hàng sau khi chọn giám khảo và thử mic. Giữ chỗ khi đi trang khác.
- Tới lượt thì giữ chỗ 60 giây. Lỡ lần đầu lùi một chỗ, lần hai ra khỏi hàng.
- Mất kết nối thì giữ chỗ 3 phút.
- Hết ngân sách tháng thì báo thẳng, không cho xếp hàng.
- Xếp theo thời gian chờ **cộng sẵn phút theo gói**. Vé nhanh làm luôn trong bản này.
- Thi thử xếp hàng như mọi người, vì phần nói mở 24 giờ.
- Số vé và cách kiếm vé ở mục "Vé nhanh".

## Phương án đã cân nhắc

| | Cách | Vì sao |
|---|---|---|
| **A** | **Spring giữ hàng trong Postgres, ai-service vẫn chặn lần cuối ở cửa** | Chọn. Spring đã biết gói, phiên và người dùng. Khởi động lại không mất hàng |
| B | ai-service giữ hàng trong bộ nhớ | Mất hàng mỗi lần deploy, người chờ phải giữ mở trang phòng nói |
| C | Hàng đợi trong bộ nhớ của Spring (`PriorityQueue`) | Mất hàng khi deploy. Một câu sắp xếp trong Postgres cho cùng thứ tự |

## Thứ tự trong hàng

Mỗi người có `rank_at` = lúc vào hàng − phút cộng sẵn. Nhỏ hơn thì vào trước.

| Gói | Cộng sẵn |
|---|---|
| Free | 0 phút |
| Pro Lite | 4 |
| Pro | 8 |
| Pro Max, Pro Lifetime | 12 |
| Dùng một vé nhanh | thêm 8 |

- **Đứng đầu là khoá chỗ.** Ai lên đầu hàng thì không bị vượt nữa.
- **Thi thử còn dưới 30 phút là hết hạn** thì xếp ngay sau người đang khoá. Phiên đã mở trước hạn vẫn nói được sau hạn; `ExamSpeakingServiceImpl.state` hiện đã như vậy, thêm test giữ lại.
- **Mua gói trong lúc chờ** thì phút cộng sẵn tăng theo ở lần tính kế tiếp. Không bao giờ giảm trong một lần chờ.
- Số phút nằm trong cấu hình (`bandup.speaking.queue`), không rải trong code.

## Một lượt đi qua hàng

```text
Bấm vào phòng → tạo phiên (giữ lượt như hiện nay) → xin chỗ
   còn chỗ và không ai chờ ─→ CALLED ─→ vào thẳng
   hết chỗ ─→ WAITING ─→ có chỗ ─→ CALLED, 60 giây
        CALLED ─→ bấm "Vào phòng" ─→ phiên LIVE, xoá khỏi hàng
        CALLED ─→ quá 60 giây, lần 1 ─→ WAITING, sau người kế tiếp
        CALLED ─→ quá 60 giây, lần 2 ─→ ra khỏi hàng, trả lượt và vé
```

- **Số chỗ đã dùng** = phiên `LIVE` + người đang `CALLED`. Tính từ dữ liệu, không giữ bộ đếm riêng.
- **Số chỗ tối đa:** 5 khi `SpeechGate.rooms()` có `PAID`; 1 khi chỉ còn `FREE`; 0 khi rỗng. Số 5 là cấu hình `SPEAKING_ROOMS`, phải bằng `ROOMS` trong `lobby.py`. Đưa cả hai về cùng biến môi trường này.
- **Về 0, hoặc admin tắt phòng nói:** mọi người đang chờ được báo ngay, trả lượt và vé.
- **Đang `LIVE` mà rớt mạng thì không xếp hàng lại.** Xin ticket như hiện nay.
- Lùi một chỗ: `rank_at` đặt ngay sau người kế tiếp và bỏ khoá. Không còn ai khác thì được gọi lại ngay.

**ai-service vẫn trả `BUSY`** khi hai bên lệch nhau. Lúc đó Spring không đóng phiên: đưa phiên về `CREATED`, trả người đó về đầu hàng, và trình duyệt quay lại màn chờ. Bị `BUSY` 3 lần thì đóng phiên và trả lượt như hiện nay.

## Dữ liệu

`practice.speaking_queue`, migration kế tiếp còn trống của `practice` (V13 đã dùng cho BAND-117):

| Cột | Ý nghĩa |
|---|---|
| `session_id` | Khoá chính, trỏ tới `speaking_session` |
| `user_id` | Một người một dòng |
| `joined_at`, `rank_at` | Lúc vào, và số để sắp xếp |
| `head_start_seconds` | Phút cộng sẵn đang tính, gồm cả vé |
| `locked` | Đang đứng đầu và không bị vượt |
| `called_until` | Có giá trị là đang được gọi |
| `missed`, `busy` | Số lần lỡ, số lần bị `BUSY` |
| `absent_since` | Mất kết nối từ lúc nào |
| `pass_id` | Lượt giữ vé nhanh, null khi không dùng |

- Mọi thay đổi của hàng chạy trong một transaction, sau khi khoá một dòng chung bằng `PESSIMISTIC_WRITE`. Hai người cùng xin chỗ cuối thì chỉ một người được.
- `speaking_session` không đổi trạng thái mới: người đang chờ vẫn là `CREATED`.
- `endForgotten` đang đóng phiên `CREATED` sau 30 phút. Phải **bỏ qua phiên còn trong hàng**.
- Thêm bảng vào `docs/architecture/personal-data.md` và phần xoá tài khoản, nếu BAND-79 đã merge.

## API

| | |
|---|---|
| `POST /speaking/sessions/{id}/queue` | Xin chỗ, body `{ "usePass": false }`. Gọi lại không đổi chỗ. Gửi `true` khi đang chờ thì dùng thêm vé |
| `GET /speaking/queue` | Chỗ của tôi, hoặc `null` |
| `POST /speaking/sessions/{id}/cancel` | Đã có. Thêm: ra khỏi hàng, trả vé |
| `POST /speaking/sessions/{id}/ticket` | Phiên `CREATED` chỉ được ticket khi đang `CALLED`, nếu không thì `409 NOT_YOUR_TURN`. Có ticket thì `called_until` kéo dài tới lúc ticket hết hạn |

Trả về: `sessionId`, `state`, `place`, `minutes`, `headStartMinutes`, `passUsed`, `passesLeft`, `calledUntil`, `missed`.

**`minutes`** mô phỏng các chỗ lần lượt trống. Mỗi phiên còn lại = thời lượng thường gặp (8 phút, lượt thử 4 phút) − đã nói, tối thiểu 1 phút. Dưới 2 phút thì trả 1; còn lại làm tròn **lên bội số của 5**, nên một người chen vào không làm số nhảy liên tục.

## Báo tới lượt

Dùng kết nối `/api/v1/socket` sẵn có, vì Chrome làm chậm bộ hẹn giờ ở tab nền nên chỉ hỏi định kỳ là lỡ lượt.

- Thêm một `RealtimeChannel` tên `speaking-queue`, id là phiên. `mayJoin` chỉ cho chủ phiên. `present` ghi hoặc xoá `absent_since`.
- Mỗi khi hàng đổi, `RealtimeHub.tell` gửi trạng thái mới tới người có trạng thái đổi.
- `GET /speaking/queue` chạy khi mở trang, khi nối lại, và mỗi 20 giây làm dự phòng.
- `RealtimeScheduler` chạy mỗi giây: gọi người kế tiếp, xử lý quá 60 giây và vắng quá 3 phút.

**Hai chỗ phải sửa trước:**
1. Cửa vào socket (`door.open`) đang theo công tắc phòng học. Tắt phòng học thì hàng đợi vẫn phải nối được.
2. `LiveSocket` và chỗ mở kết nối đang nằm trong `features/room`. Chuyển ra chỗ dùng chung. Mỗi tab vẫn chỉ có **một** kết nối cho cả phòng học và hàng đợi.

## Màn hình

```text
┌ Màn chờ, ở /speaking/{id}/room ─────┐   ┌ Thanh nhỏ ở mọi trang khác ───┐
│          Bạn thứ 2                  │   │ Phòng nói · thứ 2 · ~5 phút   │
│         khoảng 5 phút               │   └───────────────────────────────┘
│   Pro Max · cộng 12 phút            │   ┌ Khi tới lượt ─────────────────┐
│   [Dùng vé nhanh · còn 2]           │   │ Tới lượt bạn · 0:52           │
│   [Báo cho tôi]      Rời hàng       │   │ [Vào phòng]                   │
└─────────────────────────────────────┘   └───────────────────────────────┘
```

- **Còn chỗ ngay thì không thấy màn chờ.** Đa số lần vào là như vậy.
- Tới lượt: chuông, đổi tiêu đề tab, và thông báo của trình duyệt nếu đã bấm "Báo cho tôi". Không tự xin quyền.
- Đang làm bài có giờ hoặc thi thử thì không phát chuông, chỉ hiện thanh nhỏ.
- Không báo "bạn vừa bị vượt". Free thấy một dòng "Gói Pro được vào sớm hơn", bấm vào mới tới trang gói. Không bật quảng cáo.
- Lỡ lượt, bị đưa ra khỏi hàng, hết ngân sách: mỗi trường hợp một câu ngắn và nút "Xếp hàng lại" nếu còn làm được.
- Trình đọc màn hình đọc khi được gọi và khi đổi chỗ, không đọc từng giây đếm ngược. Có vi và en, chạy được ở 390 px.
- Chưa có nút "Ra hẻm chơi". Task hẻm thêm sau.

## Vé nhanh

Một vé cộng 8 phút, mỗi lần xếp hàng dùng tối đa một vé. **Vé chỉ mất khi đã vào được phòng**; rời hàng, bị loại hoặc lỗi đều được trả.

| Nguồn | Số vé |
|---|---|
| Chuỗi học 3, 6, 9… ngày | 1 vé mỗi mốc, giữ tối đa 3 vé kiếm được |
| Pro Lite | 1 mỗi tháng |
| Pro | 2 mỗi tháng |
| Pro Max, Pro Lifetime | 4 mỗi tháng |

Dùng lại cách giữ lượt của `billing`, không làm hệ thống mới:

- Mã tính năng `SPEAKING_FAST_PASS`. Vé theo gói là dòng trong `plan_feature`; vé kiếm được là dòng trong `bonus_use`.
- `hold` lúc dùng, `commit` khi phiên `LIVE`, `release` ở các đường còn lại. Mã yêu cầu là `pass_id`.
- `bonus_use.granted_by` cho phép null, thêm `source` (ví dụ `STREAK:2026-12-29:3`), duy nhất theo người dùng và tính năng. Tính lại chuỗi không tặng hai lần.
- `BillingApi.grant(userId, feature, uses, source)`, trả về false khi đã tặng hoặc đã đủ 3 vé. `engagement` gọi xuống khi chuỗi chạm mốc.
- Trang gói, trang quản lý lượt và trang admin tự liệt kê tính năng: thêm tên vi và en, kiểm tra không vỡ giao diện.

`grant` cũng là nền cho task "thêm lượt nói cho Free".

## Kiểm chứng

- **Thứ tự:** Pro Max vượt Free tới trước 11 phút, không vượt người tới trước 13 phút; người khoá không bị vượt; vé cộng thêm; mua gói khi đang chờ; thi thử sát hạn.
- **Tranh chỗ:** 10 người cùng xin 1 chỗ thì đúng 1 người được gọi, chạy với Postgres thật.
- **Đường đi:** lỡ lần 1, lỡ lần 2, vắng 2 phút rồi quay lại, vắng quá 3 phút, rời hàng, `BUSY` 1 và 3 lần, phiên chờ quá 30 phút không bị đóng.
- **Lượt và vé:** mỗi đường ra khỏi hàng đều trả đúng một lần; vào phòng thì trừ đúng một lần.
- **Ngân sách:** `PAID` hết giữa chừng thì còn 1 chỗ; hết cả hai thì báo mọi người.
- **Khởi động lại backend** khi có người chờ: thứ tự và lần gọi còn nguyên.
- **Quyền:** không xem hay nghe được hàng của người khác.
- **Trình duyệt:** hai tài khoản với `SPEAKING_ROOMS=1` và nhà cung cấp giả: chờ ở trang khác, được gọi, vào phòng. Ở 390 và 1280 px.
- Test có thời gian dùng đồng hồ giả, không ngủ thật.

## Giới hạn đã biết

- ai-service chết đột ngột thì phiên `LIVE` của nó giữ chỗ tới 25 phút, như giới hạn hiện nay.
- Điện thoại khoá màn hình thì mất kết nối, nên có thể lỡ lượt. Thông báo đẩy là việc khác.
- Danh sách kết nối nằm trong bộ nhớ, nên vẫn chỉ chạy một backend (ADR-014).

## Giao việc

Làm theo thứ tự, mỗi phần commit riêng: chuyển kết nối ra chỗ dùng chung (**PR riêng, mở trước**, vì task hẻm nhiều người chờ nó) → hàng đợi ở backend → ai-service và `BUSY` → màn hình → vé nhanh. Cập nhật `docs/architecture/database.md`, `deploy/README.md` (đoạn "What it costs" đang nói người thứ sáu bị báo quay lại sau), `openapi.json` và `schema.d.ts`.

Không cần khoá thật. Sau khi merge, owner thử bằng hai tài khoản với `SPEAKING_ROOMS` tạm hạ còn 1.
