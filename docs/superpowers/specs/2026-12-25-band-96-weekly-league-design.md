# BAND-96: Giải đấu tuần và bảng bạn bè

**Owner duyệt 25/12/2026** · Kaneo BAND-96 · [Kế hoạch](../plans/2026-12-25-band-96-weekly-league.md) · [Giao việc](../plans/2026-12-25-learner-personalisation-wave-3.md#band-96) · [XP (BAND-93)](2026-12-25-band-93-xp-badges-design.md) · [Bạn bè (BAND-94)](2026-12-25-band-94-friends-design.md)

## Mục đích

Mỗi tuần người học có một bảng để đua XP với người khác, và một bảng riêng với bạn bè. Giai đoạn đầu ít người, nên bảng bạn bè là thứ hay thấy nhất.

Đã chốt từ trước, không hỏi lại: nhóm tối đa 30 người; chỉ người đang bật "Cho người học khác thấy mình"; tắt thì rời bảng ngay; dưới 5 người thì không mở giải; không có người giả.

## Owner đã chốt

| # | Câu hỏi | Đã chọn | Phương án khác |
|---|---|---|---|
| Q1 | Siết XP thế nào? | **Mỗi phút học cho tối đa 10 XP**, tính trên cả ngày. [Chi tiết](#q1-siết-xp) | 6 XP mỗi phút: phạt người ôn nhanh mà học thật |
| Q2 | Tuần theo múi giờ nào? | **Ngày thứ Hai đến Chủ nhật của từng người**, chốt chung lúc **4:00 sáng thứ Hai giờ Việt Nam**. [Chi tiết](#q2-tuần-và-lúc-chốt) | Chốt 20:00 thứ Hai: đủ cho mọi múi giờ, nhưng mất gần một ngày mới có kết quả |
| Q3 | Tự vào hay bấm tham gia? | **Bấm "Tham gia" một lần.** Sau đó tuần nào cũng có mặt. Nghỉ trọn một tuần (0 XP) thì bấm lại, để bảng không đầy người vắng | Tự vào khi bật công tắc: đông hơn, nhưng XP hiện cho người lạ mà người học chưa chủ động chọn |
| Q4 | Mấy hạng, ai lên, ai xuống? | **3 hạng: Đồng, Bạc, Vàng.** Một phần năm đầu nhóm lên, một phần năm cuối xuống (5 người: 1, 30 người: 6) | Nhiều hạng hơn: chưa đủ người để lấp |
| Q5 | Chia nhóm? | Xếp theo hạng rồi XP tuần trước, cắt thành các nhóm đều nhau, tối đa 30. Từ 30 người trở xuống thì **chung một nhóm, khác hạng vẫn đua với nhau** | Mỗi hạng một nhóm: lúc ít người sẽ có nhóm dưới 5 |
| Q6 | Bằng điểm? | **Đồng hạng** (1, 2, 2, 4). Bằng điểm ở vạch lên thì cùng lên, ở vạch xuống thì cùng ở lại. 0 XP không bao giờ lên | Ai đạt trước đứng trên: gói gửi muộn làm "trước" không còn đúng |
| Q7 | Bạn bè thấy gì? | **Chỉ XP tuần này**, không hiện số phút. Không cần tham gia giải | Thêm phút học: lộ thời gian học, và là thước đo thứ hai khác với giải |
| Q8 | Mình đang ẩn thì xem được bảng không? | **Không, cả hai bảng.** Muốn thấy người khác thì để họ thấy mình | Vẫn xem được |

**Giả định, chưa được xác nhận:** đợt 2 và đợt 3 lên production cùng lúc. Nếu BAND-94 lên trước, những cặp bạn hoặc chặn có từ trước sẽ thiếu trong bản sao của `engagement`, vì event cũ không phát lại. Khi đó cần thêm một bước chép.

## Q1: Siết XP

Hiện có ba lỗ hổng:

| Cách cày | Vì sao được |
|---|---|
| Trả lời bừa hai đề trong một phút | XP đếm số câu, không nhìn thời gian |
| Lật 200 thẻ, mỗi thẻ 1 giây | Như trên |
| Gửi bừa 100 câu nghe chép | **Mới có từ BAND-85.** Câu bỏ trống hay bấm hiện hết chữ vẫn có XP, sự kiện luôn để trống thời gian nên mỗi lần gửi được coi là 20 giây, và nghe chép không có giới hạn riêng |

**Luật:** `XP của ngày = min(200, tổng XP, số phút học trong ngày × 10)`, tính theo giây rồi làm tròn lên. Số giây lấy từ sổ `activity` có sẵn.

| Việc | Trước | Sau |
|---|---|---|
| Làm thật đề Nghe 35 câu, 40 phút | 105 | 105 |
| Trả lời bừa hai đề trong 1 phút | 200 | 10 |
| Ôn 100 thẻ, mỗi thẻ 10 giây | 100 | 100 |
| Ôn 100 thẻ, mỗi thẻ 5 giây | 100 | **84** |
| Chạm trần 200 XP | vài phút | ít nhất 20 phút |

- Người lật thẻ rất nhanh vẫn mất một ít, như dòng thứ tư. Thẻ và câu không rõ thời gian (10 và 20 giây) không bao giờ bị cắt.
- **Câu nghe chép, nói theo:** mỗi phút đồng hồ chỉ tính tối đa 60 giây, dù gửi bao nhiêu câu. Giờ gửi do server ghi. Luật này cũng sửa **số phút học** của BAND-27, hiện đang cộng quá tay.
- Vẫn không phụ thuộc thứ tự sự kiện. Từng thẻ, từng đề vẫn được ghi như cũ, nên huy hiệu từ vựng và bài luyện không đổi. XP đã có không tính lại, chỉ ngày có hoạt động mới được tính theo luật mới.
- `/achievements` thêm một dòng: "Mỗi phút học cho tối đa 10 XP."

**Không chặn được:**
- Mở đề rồi để đó nửa giờ mới bấm bừa, hoặc mở hai đề cùng lúc.
- Thời gian lật thẻ và giờ trả lời do trình duyệt gửi lên. Người tự viết script có thể khai gian, kể cả lùi giờ để lấp các ngày trước trong tuần. Trần 200 XP mỗi ngày là chốt chặn cuối.

Giải không có phần thưởng, nên tôi thấy mức này là đủ. Muốn chặt hơn thì `practice` phải gửi thời gian thật của từng câu, nằm ngoài phần được sửa của task này.

**Đã loại:** siết riêng từng đề. Cách đó không chạm tới lật thẻ và nghe chép.

## Q2: Tuần và lúc chốt

- Điểm tuần là tổng `daily_activity.xp` từ thứ Hai đến Chủ nhật theo ngày của người học, **đúng bằng số "Tuần này" ở `/achievements`**. Điểm tính từ đầu tuần, kể cả khi tham gia giữa tuần.
- 4:00 sáng thứ Hai giờ Việt Nam: chốt tuần cũ và mở tuần mới. Bốn giờ đó để chờ gói gửi muộn. Trong lúc chờ, trang ghi "Đang chốt tuần trước".
- XP tới sau khi chốt vẫn vào `/achievements`, nhưng không đổi kết quả giải. Vì vậy hai con số của tuần cũ có thể lệch nhau.
- Người ở phía tây Việt Nam mất vài giờ cuối Chủ nhật: Paris từ 22:00 (mùa hè 23:00), New York từ 16:00 (mùa hè 17:00). Lúc này gần như mọi người học ở Việt Nam.

## Luật giải đấu

- **Mở giải:** cần 5 người đã tham gia và đang hiện mình. Đủ người thứ 5 giữa tuần thì mở ngay. Chưa đủ thì ghi còn thiếu mấy người.
- **Tham gia giữa tuần:** vào nhóm ít người nhất còn chỗ. Mọi nhóm đều đủ 30 thì chờ thứ Hai.
- **Tắt công tắc giữa tuần:** biến khỏi bảng ở lần tải kế tiếp. Bật lại trong tuần thì về đúng chỗ cũ. Lúc chốt mà vẫn ẩn thì không có kết quả và giữ nguyên hạng.
- **Nhóm tụt xuống dưới 5 người đang hiện:** ẩn bảng giải. Đủ lại 5 thì hiện lại. Lúc chốt vẫn dưới 5 thì không ai lên hay xuống.
- **Rời giải:** một nút, có hiệu lực ngay, hạng được giữ để lần sau vào lại.
- Hạng Đồng không xuống nữa, hạng Vàng không lên nữa.
- **Chặn nhau:** hai người có thể chung nhóm nhưng không thấy nhau. Số thứ tự trên màn hình được đánh lại cho từng người xem, vì một chỗ trống sẽ làm lộ việc bị chặn. Đổi lại, số đang thấy có thể lệch một bậc so với kết quả chốt. Vạch lên và xuống luôn theo kết quả thật.

## Màn hình `/league`

Học từ Duolingo (bảng tuần, vạch lên hạng). Hai tab, dùng component có sẵn.

```text
Giải đấu tuần                    còn 3 ngày
[ Giải đấu ]  [ Bạn bè ]
┌ Tuần trước: thứ 2, lên hạng Bạc ────────┐
└─────────────────────────────────────────┘
┌ Hạng Bạc · 12 người ────────────────────┐
│ 1  ☺ Minh Anh   Bạc          640 XP     │
│                 ↑ Đang lên hạng         │
│ 2  ☺ Bạn        Bạc          520 XP     │
│                 ↑ Đang lên hạng         │
│ 3  ☺ Tuấn       Đồng         410 XP     │
│ ...                                     │
│ 11 ☺ Lan        Vàng          20 XP     │
│                 ↓ Đang xuống hạng       │
└─────────────────────────────────────────┘
XP tính thế nào?                [Rời giải]
```

| Trạng thái | Hiện gì |
|---|---|
| Đang ẩn | Một thẻ giải thích và nút tới Cài đặt |
| Chưa tham gia | "Người trong nhóm thấy tên, ảnh, hạng và XP tuần này của bạn." và nút **Tham gia** |
| Đã tham gia, chưa đủ 5 | "Cần thêm 2 người nữa để mở giải." Tab Bạn bè mở sẵn |
| Đã tham gia, chưa có nhóm | "Đang xếp nhóm cho bạn. Nếu mọi nhóm đã đủ, bạn vào nhóm từ thứ Hai." |
| Chưa có bạn | Nút tới trang Bạn bè |

- Bấm vào một người thì mở `/u/{tên}`.
- 390 px: vẫn một cột, tên dài thì cắt bớt. Lên, xuống ghi bằng chữ ở từng dòng, vì trong nhóm lẫn hạng thì người hạng Vàng đứng đầu cũng không lên nữa. Dòng của mình được đọc là "Bạn".

## Dữ liệu: `engagement` V4

| Bảng | Giữ gì |
|---|---|
| `league_member` | Người đã tham gia và hạng hiện tại |
| `league_week` | Mỗi tuần một dòng, khoá là ngày thứ Hai, đang mở hay đã chốt |
| `league_place` | Người, tuần, nhóm. Khi chốt: XP, thứ hạng, lên, xuống hay giữ. Sau đó không đổi nữa |
| `friend_pair` | Bản sao từ `FriendshipChangedEvent`: hai người, là bạn, có chặn, `revision` |

Thêm cột `activity.studied_at`, chỉ dùng cho câu nghe chép và nói theo.

- **Chốt tuần:** một job định kỳ khoá dòng `league_week`, tính, ghi kết quả, đổi hạng và mở tuần mới trong cùng một transaction. Lần chạy thứ hai thấy tuần đã chốt thì dừng. Server tắt qua giờ chốt thì lần chạy sau chốt bù. Tham gia và rời giải cũng khoá dòng này. Job chạy 5 phút một lần và cũng xếp nhóm cho người vừa hiện mình lại.
- **Event bạn bè:** chỉ ghi khi `revision` lớn hơn số đang giữ, nên trùng, muộn hay sai thứ tự đều đúng.
- **Ai đang hiện:** hỏi `IdentityApi.learnerCards` mỗi lần đọc và lúc chốt, không lưu lại.

## API

| Bruno | Route | Việc |
|---|---|---|
| 360 | `GET /api/v1/league` | Cả hai bảng, trạng thái của mình, kết quả tuần trước |
| 361 | `PUT /api/v1/league/membership` | Tham gia. Đang ẩn thì từ chối |
| 362 | `DELETE /api/v1/league/membership` | Rời giải |

Chỉ trả tên, ảnh, đường dẫn, hạng, XP tuần. Không có route nào đọc bảng của nhóm khác.

## Gắn vào chỗ khác (BAND-78 làm)

- Thanh bên: link `/league`. Task này không sửa `/home`.
- Cạnh công tắc (`whatShows`), thêm:
  - vi: "Bạn bè thấy XP tuần này của bạn. Nếu bạn tham gia giải đấu, người cùng nhóm cũng thấy."
  - en: "Friends see your XP for this week. If you join the league, people in your group see it too."
- Trang Bạn bè, thêm:
  - vi: "Bạn bè thấy XP tuần này của nhau."
  - en: "Friends see each other's XP for this week."

## Chữ cho `/privacy`

Đoạn của BAND-93 có câu "Chỉ bạn thấy những thông tin này". Câu đó không còn đúng, đổi thành "Huy hiệu và kỷ lục chỉ bạn thấy." (en: "Only you can see your badges and personal bests."). Rồi thêm:

> **vi:** Khi bật trang công khai, bạn bè thấy XP tuần này của bạn. Nếu bạn tham gia giải đấu, tối đa 29 người học cùng nhóm thấy tên, ảnh, hạng và XP tuần này của bạn. Tắt trang công khai thì bạn biến khỏi cả hai bảng. Rời giải thì bạn biến khỏi bảng giải đấu. Chúng tôi lưu kết quả từng tuần cho tới khi bạn xoá tài khoản.
>
> **en:** While your public page is on, your friends see your XP for this week. If you join the league, up to 29 learners in your group see your name, picture, division and XP for this week. Turning the page off removes you from both boards. Leaving the league removes you from the league board. We keep the result of each week until you delete your account.

BAND-79 cần xoá thêm `league_member`, `league_place`, và `friend_pair` theo cả hai cột.

## Nghiệm thu

- Chốt chạy lại, hoặc hai lần cùng lúc, ra cùng kết quả. XP tới sau khi chốt không đổi kết quả.
- Event kết bạn trùng, muộn, sai thứ tự. Người bị chặn không thấy nhau và số thứ tự không hở.
- Tắt rồi bật lại công tắc giữa tuần. 4 rồi 5 người, 5 rồi còn 4. 30 rồi 31 người. Hai người cùng giành chỗ cuối.
- Bằng điểm ở vạch lên, ở vạch xuống, và cả nhóm bằng nhau.
- XP: bốn dòng ví dụ ở Q1, 100 câu nghe chép gửi trong một phút, sự kiện trùng và đảo thứ tự.
- Người chưa đăng nhập bị từ chối. Phần chung theo [kế hoạch đợt 1](../plans/2026-12-25-learner-personalisation.md#luật-chung-cho-mọi-worktree).

## Không làm

Phần thưởng, thông báo hay email khi lên hạng, xem lại các tuần cũ, bảng xếp hạng toàn hệ thống, huy hiệu giải đấu, tự phát hiện gian lận.
