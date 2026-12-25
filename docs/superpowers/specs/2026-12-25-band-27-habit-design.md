# BAND-27: Thói quen học

**Owner cho làm tiếp ngày 25/12/2026, Q1 đến Q6 làm theo đề xuất và chờ owner review** · Kaneo BAND-27 · [Giao việc](../plans/2026-12-25-learner-personalisation.md#band-27) · [Kế hoạch tổng](2026-12-25-learner-personalisation-roadmap.md)

## Mục đích

Người học đặt mục tiêu 10, 20 hoặc 40 phút mỗi ngày, thấy hôm nay đã học bao nhiêu và chuỗi ngày đang dài mấy ngày. Ai muốn thì bật email nhắc vào giờ mình chọn.

## Đã làm theo đề xuất, chờ owner review

Theo cột đề xuất. Riêng Q5 owner chưa nói gói Resend, nên giữ trần 50 thư mỗi ngày trong cấu hình `bandup.reminders.per-day`.

| # | Câu hỏi | Đề xuất | Phương án khác |
|---|---|---|---|
| Q1 | Chuỗi ngày tính khi nào? | **Có học là tính**, dù chỉ một câu trả lời. Mục tiêu ngày là vòng tiến độ riêng | Phải đạt mục tiêu: chặt hơn, nhưng ngày bận học 8/10 phút vẫn mất chuỗi |
| Q2 | Ngày nghỉ được bù? | **Mỗi tuần 1 ngày, thứ Hai đến Chủ nhật, tự động.** Không cộng dồn. Ngày bù giữ chuỗi nhưng không làm chuỗi dài thêm | Tự bấm để bù: dễ quên bấm rồi mất chuỗi |
| Q3 | Bài học offline gửi lên muộn có nối lại chuỗi đã đứt? | **Có, không giới hạn số ngày.** Phút học vào đúng ngày đã học | Chỉ nhận trong 7 ngày: chặn chỉnh đồng hồ, nhưng làm mất ngày học thật |
| Q4 | Bao nhiêu thư, khi nào ngừng? | **Tối đa 1 thư mỗi ngày. Ngừng sau 7 ngày không học**, thư cuối nói rõ là sẽ ngừng. Học lại thì tự nhắc tiếp | Ngừng sau 3 ngày, hoặc nhắc mãi |
| Q5 | Resend đang dùng gói nào? | Nếu là gói miễn phí: **trần 50 thư nhắc mỗi ngày cho toàn hệ thống**. Gói này chỉ cho [100 thư mỗi ngày](https://resend.com/docs/knowledge-base/account-quotas-and-limits), dùng chung với thư xác minh và đặt lại mật khẩu | Gói trả phí: nâng trần bằng cấu hình |
| Q6 | Cho sửa bốn chỗ ngoài phạm vi? | **Có**, xem [danh sách](#cần-sửa-ngoài-phạm-vi). Thiếu các chỗ này thì không gửi được thư và không có link tắt | BAND-78 tự làm rồi gộp xuống nhánh này |

## Khác bản vẽ

Phạm vi đã chốt được ưu tiên, nên bỏ khỏi bản vẽ: mức 5 phút, công tắc thông báo đẩy, "email khi có từ đến hạn", danh sách từ và số tuần tới ngày thi trong thư.

## Màn hình

`/account/habit`, dùng cho cả lần đặt đầu tiên và lúc sửa:

```text
Thói quen học
┌ Hôm nay ─────────────────────────────────────┐
│  ◔ 12/20 phút          🔥 Chuỗi 7 ngày        │
│                        Dài nhất: 15 ngày     │
│  T2  T3  T4  T5  T6  T7  CN                  │
│  ●   ●   ◌   ●   ◉   ·   ·                   │
│  Đã dùng ngày nghỉ của tuần này              │
└──────────────────────────────────────────────┘
┌ Mỗi ngày bạn học được bao lâu? ──────────────┐
│ ( ) 10 phút   (●) 20 phút   ( ) 40 phút      │
└──────────────────────────────────────────────┘
┌ Nhắc học qua email ───────────────── [ bật ] ┐
│ Nhắc lúc [20:00 ▾]  giờ Việt Nam             │
│ Chỉ gửi khi hôm nay chưa đạt mục tiêu.       │
└──────────────────────────────────────────────┘
                                       [ Lưu ]

●  đã học   ◌  ngày nghỉ được bù   ◉  hôm nay   ·  chưa tới
```

- Trạng thái từng ngày có chữ cho trình đọc màn hình, không chỉ dựa vào màu.
- Chưa đặt mục tiêu: chọn sẵn 20 phút, nhắc học tắt, giờ 20:00. Chưa học gì: hiện lời mời học, không hiện dãy số 0.
- Giờ nhắc cách nhau 30 phút, từ 05:00 đến 23:00. Ghi rõ múi giờ, có link tới Cài đặt để đổi.
- 390 px: một cột, cùng thứ tự.

`/reminders/off`, mở từ link trong thư, không cần đăng nhập:

```text
        Đã tắt email nhắc học.
  Muốn nhận lại, hãy bật trong Thói quen học.
              [ Mở BandUp ]
```

## Đổi hoạt động ra phút

| Nguồn | Khoá chống trùng | Thời gian | Khi trống | Trần |
|---|---|---|---|---|
| `WordsReviewedEvent` | `id` của sự kiện | Tổng `durationMs` từng câu | 10 giây mỗi câu | 60 giây mỗi câu |
| `SentencePracticedEvent` | `id` của sự kiện | `durationMs` | 20 giây | 3 phút mỗi lần thử |
| `AttemptSubmittedEvent` | `attemptId` | Lúc nộp trừ lúc bắt đầu, đọc từ `PracticeApi` | Không xảy ra | Theo số câu **đã trả lời**: Nghe và Đọc 2 phút, Nói 5 phút, Viết 40 phút |

- Mở bài rồi bỏ máy cả ngày, chỉ trả lời 3 câu Đọc thì được tối đa 6 phút. Bài nộp trống không tính là học.
- Các con số trên là ước lượng của tôi, đặt chung một chỗ trong code để chỉnh.
- Mỗi câu trả lời vào ngày của `answeredAt`, nên một gói có thể chia cho nhiều ngày. Bài làm vào ngày nộp, kể cả khi làm qua nửa đêm. Giờ ở tương lai thì tính là bây giờ.
- **Múi giờ:** ngày được xác định khi xử lý sự kiện, theo múi giờ lúc đó, rồi giữ nguyên. Đổi múi giờ không viết lại quá khứ.
- Đổi mục tiêu áp dụng từ hôm nay. Ngày cũ giữ mục tiêu của ngày đó.
- Chỉ tính từ lúc phát hành, không lấy lại hoạt động cũ.

## Chuỗi ngày

Tính bằng một hàm thuần từ danh sách ngày đã học và ngày hôm nay: đi lùi từ hôm nay, gặp ngày trống thì dùng ngày nghỉ của tuần đó, hết ngày nghỉ thì dừng. Hôm nay chưa học thì chưa mất chuỗi.

Vì không cộng dồn từng bước, sự kiện đến trùng, muộn hay sai thứ tự đều ra cùng kết quả. Nghỉ Chủ nhật rồi thứ Hai vẫn giữ chuỗi, vì hai ngày thuộc hai tuần khác nhau.

| Cách | Được | Mất |
|---|---|---|
| **Tính khi đọc (đề xuất)** | Luôn đúng, không cần job lúc nửa đêm | Đọc các ngày đã học, khoảng 365 dòng mỗi năm mỗi người |
| Lưu sẵn trong bảng `streak` | Đọc một dòng | Sai khi qua ngày mà không có sự kiện, và phải vá khi gói đến muộn |

## Dữ liệu: `engagement` V2

- **Thêm `activity`:** sổ hoạt động, chỉ thêm. Mỗi dòng là một nguồn trong một ngày: người học, loại nguồn, id nguồn, ngày, số giây, số câu, giờ nhận.
- **`daily_activity`:** tính lại từ `activity` mỗi khi có dòng mới. Thêm mục tiêu của ngày đó.
- **`goal_setting`:** thêm lần nhắc kế tiếp, lúc bật nhắc và token tắt thư. Bỏ `target_reviews` và `reminder_channel`, vì chưa có gì dùng.
- **`reminder`:** thêm ngày của người học, duy nhất theo (người học, ngày), và nội dung đã chốt của thư.
- **Bỏ `streak`** vì tính khi đọc. Chưa có code nào từng ghi bảng này. `push_device` giữ nguyên cho app Android.

Vẫn là 5 bảng. `BaselineSchemaTest` cần thêm phiên bản 2 cho `engagement`.

## API

| Route | Việc | Bruno |
|---|---|---|
| `GET /api/v1/habit` | Mục tiêu, hôm nay, chuỗi, bảy ngày trong tuần, cài đặt nhắc | 200 |
| `PUT /api/v1/habit/settings` | Lưu mục tiêu và cài đặt nhắc | 201 |
| `POST /api/v1/reminders/unsubscribe?token=` | Tắt nhắc, không cần đăng nhập | 202 |

## Email nhắc

```mermaid
sequenceDiagram
    participant J as Job 5 phút
    participant D as engagement
    participant A as auth
    participant R as Resend
    J->>D: Ai tới giờ, chưa đạt?
    D->>D: Ghi reminder và nội dung
    J->>D: Kiểm lại điều kiện
    J->>A: POST /internal/reminder
    A->>R: Gửi, khoá là id reminder
    R-->>A: OK
    A-->>J: OK
    J->>D: SENT
```

- **Điều kiện gửi:** đang bật nhắc, hôm nay chưa đạt mục tiêu, còn trong 7 ngày kể từ lần học gần nhất (hoặc từ lúc bật nhắc). Kiểm lại ngay trước khi gửi.
- **Chạy lại không gửi hai thư:** mỗi người một dòng `reminder` mỗi ngày.
- **auth hỏng hoặc trả lời chậm:** dòng vẫn chờ, lần chạy sau gửi lại. Spring chỉ chờ auth 3 giây trong khi auth chờ Resend tới 5 giây, nên có lúc thư đã đi mà Spring không biết. Resend nhận ra [cùng khoá trong 24 giờ](https://resend.com/docs/dashboard/emails/idempotency-keys) và không gửi lần hai. Nội dung được chốt sẵn, vì Resend từ chối cùng khoá mà khác nội dung. Gặp lời từ chối đó thì coi là đã gửi.
- **Không gửi muộn:** quá 2 giờ hoặc sang ngày mới thì bỏ, ghi `FAILED`. Thư 20:00 không bao giờ tới lúc 3 giờ sáng. Đổi múi giờ có thể làm lỡ một thư, nhưng không làm thư đến sai giờ.
- **auth không gửi** khi tài khoản bị khoá, đã xoá hoặc email chưa xác minh. Dòng đó thành `SKIPPED`.
- **Giới hạn khi thử ở máy:** Mailpit không chống trùng, nên trường hợp mất phản hồi được test bằng Resend giả, không phải Mailpit.

### Link tắt

- Token ngẫu nhiên 32 byte cho mỗi người, dùng được mãi, và chỉ làm được một việc là tắt nhắc. Token nằm trong thư nên lưu nguyên bản, không băm: gửi lại thư cần đúng nội dung cũ.
- Bấm link là mở trang và trang tự gửi POST. Chỉ tải link (GET) thì không tắt, vì bộ quét thư hay mở link trước người đọc.
- Thư có thêm `List-Unsubscribe` và `List-Unsubscribe-Post`, để nút "Huỷ đăng ký" của Gmail dùng được.
- Token đúng, sai hay đã dùng đều nhận cùng một phản hồi. Có giới hạn số lần gọi theo địa chỉ.

### Chữ trong thư

Giọng thân thiện, không trách, không doạ mất chuỗi. Không nói tới từ đến hạn.

| Khi nào | Tiếng Việt | English |
|---|---|---|
| Có chuỗi, hôm nay chưa học | **Chuỗi 7 ngày đang đợi bạn**<br>Ngân ơi, học một chút hôm nay là chuỗi lên 8 ngày. | **Your 7-day streak is waiting**<br>Hi Ngân, a little study today makes it 8 days. |
| Đã học, chưa đạt mục tiêu | **Còn 8 phút là đạt mục tiêu**<br>Hôm nay bạn đã học 12/20 phút. Làm nốt nhé? | **8 minutes to your goal**<br>You have done 12 of 20 minutes today. Finish it off? |
| Chưa có chuỗi, chưa học | **Hôm nay học một chút nhé?**<br>Ngân ơi, một bài ngắn thôi là đủ để bắt đầu chuỗi mới. | **A little study today?**<br>Hi Ngân, one short exercise is enough to start a new streak. |
| Thư cuối | **Mình tạm ngừng nhắc nhé**<br>Bạn đã nghỉ một tuần, nên đây là thư nhắc cuối. Khi bạn học lại, mình sẽ nhắc tiếp. | **We will pause the reminders**<br>You have been away for a week, so this is the last one. They start again when you do. |

Nút: "Học ngay" / "Study now". Chân thư: "Bạn nhận thư này vì đã bật nhắc học lúc 20:00. Đổi giờ nhắc · Tắt email nhắc học", kèm bản tiếng Anh. Ngôn ngữ thư theo ngôn ngữ giao diện của người học.

## Cần sửa ngoài phạm vi

| Chỗ | Đề xuất | Vì sao |
|---|---|---|
| `IdentityApi` | Thêm `mailRecipient(userId)`: id bên auth, tên hiển thị, ngôn ngữ giao diện | `engagement` chỉ có id nội bộ, auth không biết đó là ai |
| `BetterAuthAdapter` | Thêm hàm gọi `/internal/reminder` | Luật ArchUnit cấm module tự gọi HTTP |
| `SecurityConfiguration`, `SessionFilter` | Cho đúng một đường dẫn tắt nhắc đi qua mà không cần phiên, `Origin` và CSRF, như webhook payOS | Nút của Gmail gọi từ ngoài trang |
| Route `/reminders/off` | Thêm vào nhóm trang công khai | Người bấm link có thể chưa đăng nhập |

`IdentityApi` cũng đang được BAND-92 sửa. Nên để một bên thêm trước để tránh xung đột.

## Gắn vào chỗ khác (BAND-78 làm)

- Menu hoặc Cài đặt: link tới `/account/habit`.
- Sau khi lưu `/account/goal` lần đầu: dẫn tới `/account/habit`.
- Trang cá nhân và trang chủ: component "Hôm nay" ở trên, dùng lại được.

## Chữ cho `/privacy`

| | Dữ liệu | Để làm gì |
|---|---|---|
| vi | Mục tiêu mỗi ngày, số phút và số câu đã học từng ngày | Tính tiến độ trong ngày và chuỗi ngày học |
| vi | Giờ nhắc học và các thư nhắc đã gửi, nếu bạn bật | Gửi email nhắc qua Resend. Tắt bất cứ lúc nào trong Thói quen học hoặc bằng link trong thư |
| en | Your daily goal, and the minutes and answers you studied each day | Shows today's progress and your study streak |
| en | Your reminder time and the reminders sent, if you turn them on | Sends reminder emails through Resend. Turn them off any time in Study habit or with the link in the email |

Giữ tới khi xoá tài khoản. BAND-79 cần xoá thêm `activity`, `daily_activity`, `goal_setting` và `reminder`.

## Nghiệm thu

- Phát lại, đảo thứ tự và gửi muộn nhiều ngày đều ra cùng số phút và cùng chuỗi. Hai sự kiện đến cùng lúc không mất phút.
- Biên nửa đêm, tuần mới, đổi múi giờ, ngày đổi giờ mùa hè.
- Job chạy lại không gửi hai thư. Vừa đạt mục tiêu thì không gửi. auth hỏng, hết giờ chờ hoặc mất phản hồi thì không mất thư trong 2 giờ và không gửi trùng.
- Link tắt: token sai và đúng không phân biệt được. GET không tắt. Đường công khai khác vẫn bị chặn.
- Không đọc hay sửa được thói quen của người khác.
- Phần chung theo [kế hoạch đợt 1](../plans/2026-12-25-learner-personalisation.md#luật-chung-cho-mọi-worktree).

## Không làm

Thông báo đẩy, mua hoặc tích ngày bù, XP, huy hiệu, số từ đến hạn trong thư, chọn ngày nhắc trong tuần, lấy lại hoạt động trước khi phát hành.
