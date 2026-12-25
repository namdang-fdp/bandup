# BAND-94: Bạn bè

**Chờ owner duyệt · 25/12/2026** · Kaneo BAND-94 · [Kế hoạch](../plans/2026-12-25-band-94-friends.md)

Owner cho code luôn, không dừng chờ duyệt spec. Các câu Q1 đến Q8 là lựa chọn của agent, đã code theo, **chưa được duyệt**.

## Mục đích

Người học tìm nhau, kết bạn và chặn người mình không muốn gặp. Giải đấu (BAND-96) dùng lại danh sách bạn.

Đã chốt trong [phần giao việc](../plans/2026-12-25-learner-personalisation-wave-2.md#band-94): chỉ người đang bật công tắc mới tìm được và kết bạn được; tắt thì biến mất ngay; người bị chặn không thấy và không mời lại được.

## Cần owner quyết

| # | Câu hỏi | Đang làm | Phương án khác |
|---|---|---|---|
| Q1 | Tìm theo gì? | **Đầu đường dẫn, hoặc đầu một chữ trong tên.** Tối thiểu 3 ký tự, hiện 10 người. Dán cả link `/u/...` cũng được. Tên phải gõ đúng dấu, đường dẫn thì không dấu | Chỉ đường dẫn chính xác: kín hơn, khó dùng hơn |
| Q2 | Giới hạn? | **20 lời mời mỗi ngày, 200 bạn**, 30 lần tìm mỗi phút | Số khác |
| Q3 | Bị từ chối thì sao? | **Người mời không được báo**, vẫn thấy "Đã gửi lời mời". Huỷ rồi mời lại trong 30 ngày thì vẫn thấy "Đã gửi", nhưng lời mời không tới nơi | Báo thẳng "đã bị từ chối" |
| Q4 | Tắt công tắc? | **Giữ quan hệ và ẩn.** Bật lại thì bạn và lời mời quay về. Người đang ẩn vẫn xem được danh sách, huỷ, từ chối và chặn được, nhưng không tìm, mời hay đồng ý được | Huỷ hết khi tắt |
| Q5 | Ai chặn ai? | **Bảng riêng, có chiều.** Hai người chặn nhau là hai dòng; một bên bỏ chặn thì bên kia vẫn chặn. Chặn là hết bạn, bỏ chặn không tự thành bạn lại | Một cột trên `friendship`: không ghi được hai chiều |
| Q6 | Người bị chặn có mở được `/u/{tên}` không? | **Không, 404** như tên không tồn tại. Admin thì vẫn mở được, nếu không ai cũng chặn admin để khỏi bị gỡ trang | Chỉ giấu nút kết bạn |
| Q7 | Người chặn có thấy người bị chặn không? | **Có**, để còn bỏ chặn. Không hiện trong tìm kiếm | Giấu cả hai chiều |
| Q8 | "Xem bạn học tuần này" | **Để BAND-96**, theo đề xuất trong phần giao việc. Số phút nằm ở `engagement`, `community` không được đọc | Không có cách nào khác mà không phá luật module |

Q8 làm phạm vi của task trên Kaneo hụt một ý, cần owner đồng ý. Khi BAND-96 làm phần đó thì phải ghi rõ trên trang Bạn bè và cạnh công tắc rằng bạn bè thấy số phút học. Hiện trang không nói gì vì chưa ai thấy số phút của ai.

## Màn hình

```text
/friends                                        /u/minh-hoc-vien
┌ Bạn bè ─────────────────────────────────┐     ┌──────────────────────────────┐
│ [🔍 Tên hoặc đường dẫn               ]  │     │ bìa, ảnh, tên                │
│   ☺ Minh Anh  /u/minh-anh   [Kết bạn]   │     │ [Kết bạn] [Chặn] [Báo trang] │
│                                         │     └──────────────────────────────┘
│ Lời mời kết bạn (2)                     │     Nút đổi theo quan hệ:
│   ☺ Hà        [Đồng ý] [Từ chối]        │       chưa có gì  → Kết bạn
│ Bạn của bạn (5)                         │       đã gửi      → Huỷ lời mời
│   ☺ Tuấn      [Huỷ kết bạn]             │       được mời    → Đồng ý, Từ chối
│ Đã gửi (1)                              │       là bạn      → Huỷ kết bạn
│   ☺ Lan       [Huỷ lời mời]             │       đã chặn     → Bỏ chặn
│ Đã chặn (1)                             │
│   ☺ …         [Bỏ chặn]                 │     Huỷ kết bạn và chặn thì hỏi lại.
└─────────────────────────────────────────┘
```

- Mục trống thì không hiện, trừ "Bạn của bạn": trống thì chỉ cách tìm người.
- Đang ẩn: ô tìm được thay bằng một thẻ dẫn sang Cài đặt, các mục bên dưới vẫn còn.

## Backend

| Route | Việc |
|---|---|
| `GET /friends` | Bạn, lời mời nhận và gửi, người đã chặn: một danh sách, mỗi người kèm `relation` |
| `GET /friends/search?q=` | Tối đa 10 người |
| `GET /friends/{userId}` | Quan hệ với một người, cho nút trên trang công khai |
| `POST /friends/{userId}/request` | Mời. Người kia đã mời trước thì thành bạn luôn |
| `POST /friends/{userId}/accept` | Đồng ý. Lời mời đã bị rút thì 404, không tự gửi lời mời ngược |
| `DELETE /friends/{userId}` | Huỷ kết bạn, huỷ lời mời hoặc từ chối, tuỳ quan hệ. Luôn 200 |
| `PUT`, `DELETE /friends/{userId}/block` | Chặn, bỏ chặn. Luôn 200 |

`relation`: `NONE`, `SENT`, `RECEIVED`, `FRIENDS`, `BLOCKED`.

**Một dòng cho mỗi cặp, và dòng đó là khoá.** Mọi lệnh ghi đều tạo dòng nếu chưa có, khoá nó, rồi mới đọc và quyết định. Nhờ vậy hai lời mời cùng lúc ra một quan hệ, và một lời mời không lọt qua một lệnh chặn đang chạy.

```mermaid
stateDiagram-v2
    ENDED --> PENDING: mời
    PENDING --> ACCEPTED: đồng ý
    PENDING --> ENDED: người mời huỷ
    PENDING --> DECLINED: từ chối
    DECLINED --> ENDED: người mời huỷ
    ENDED --> DECLINED: mời lại trong 30 ngày
    DECLINED --> ACCEPTED: người từ chối mời lại
    ACCEPTED --> ENDED: huỷ bạn
```

Chặn đưa mọi trạng thái về `ENDED`. `quiet_until` giữ hạn 30 ngày, nên huỷ hay chặn rồi bỏ chặn cũng không xoá được hạn.

**Migration `community` V2:** `friendship` bỏ trạng thái `BLOCKED`, thêm `ENDED`, `quiet_until`, `revision` và hai index. Thêm bảng `block`.

**Đang ẩn, bị khoá, đã xoá, không tồn tại, đã chặn mình: cùng một 404.** Lệnh chặn và huỷ thì luôn trả 200, kể cả id không có thật, nên cũng không dò được gì. Chặn được người vừa ẩn, để không ai né bằng cách gạt công tắc.

**Trang `/u/{tên}` thuộc `identity`, mà module nền không được gọi `community`.** `identity` khai báo interface `PageGuard` trong `api/`, `community` cài đặt. Đây là cách `SessionAuthenticator` đang làm. Mã nguồn chỉ phụ thuộc một chiều, Modulith và ArchUnit vẫn kiểm được.

## Để sẵn cho BAND-96

`FriendshipChangedEvent(id, userId, otherId, friends, blocked, revision)` phát khi thành bạn, thôi bạn, chặn và bỏ chặn. Event mang trạng thái mới, không mang hành động. Bên nghe giữ `revision` lớn nhất của mỗi cặp rồi bỏ qua số nhỏ hơn hoặc bằng, là đúng với cả event trùng, muộn và sai thứ tự. Cặp luôn có `userId` nhỏ hơn `otherId`.

Event không báo khi ai đó tắt công tắc. Bên nghe phải lọc bằng `IdentityApi.learnerCards` lúc đọc.

## Điều cần biết

- Người bị chặn đoán được mình bị chặn nếu dùng thêm một tài khoản khác để so. Không tránh được khi trang công khai mở cho mọi người đã đăng nhập.
- Giới hạn lời mời đếm trong bộ nhớ như mọi giới hạn khác: khởi động lại backend thì đếm lại, và phần đã dùng hồi dần trong ngày nên một ngày có thể gửi quá 20.
- Hai lời đồng ý cùng một lúc có thể đưa ai đó lên hơn 200 bạn một chút.
- Chưa có thông báo khi được mời. Người học thấy lời mời khi mở trang Bạn bè.
- BAND-79 (xoá tài khoản) phải xoá thêm `friendship` và `block` theo cả hai cột. Trước đó người đã xoá không hiện ở đâu.

## Chữ cho `/privacy`

> **vi:** Khi bật trang công khai, người học khác tìm được bạn theo tên hoặc đường dẫn và gửi lời mời kết bạn được. Chúng tôi lưu lời mời, danh sách bạn và những người bạn đã chặn cho tới khi bạn xoá tài khoản. Tắt trang công khai thì bạn biến khỏi tìm kiếm và danh sách bạn của người khác ngay. Người bạn từ chối hoặc chặn không được báo.
>
> **en:** While your public page is on, other learners can find you by name or address and send you friend requests. We keep requests, your friends and the people you blocked until you delete your account. When you turn the page off, you disappear from search and from other people's friend lists at once. People you decline or block are not told.

## Không làm

Nhắn tin, gợi ý kết bạn, bạn chung, thông báo, tìm không dấu theo tên, số phút học của bạn bè (BAND-96).
