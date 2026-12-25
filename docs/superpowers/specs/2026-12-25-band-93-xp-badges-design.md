# BAND-93: XP, huy hiệu, kỷ lục của mình

**Owner cho làm liền một mạch ngày 25/12/2026. Các câu hỏi bên dưới làm theo đề xuất và chờ owner review** · Kaneo BAND-93 · [Giao việc](../plans/2026-12-25-learner-personalisation-wave-2.md#band-93) · [Thói quen (BAND-27)](2026-12-25-band-27-habit-design.md)

## Mục đích

Người học thấy công sức của mình: hôm nay được bao nhiêu XP, đã đạt huy hiệu nào, còn bao xa tới huy hiệu kế tiếp, và ngày hay tuần tốt nhất của chính mình.

Đã chốt từ trước: mỗi bài, mỗi thẻ tính một lần mỗi ngày. Có trần ngày. XP không mua được bằng tiền. Kỷ lục chỉ so với chính mình.

## Đã làm theo đề xuất, chờ owner review

| # | Câu hỏi | Đề xuất | Phương án khác |
|---|---|---|---|
| Q1 | Mức XP và trần ngày? | [Bảng dưới](#xp), trần **200 XP** mỗi ngày | Không trần cho bài thi: thưởng người cày đề |
| Q2 | Trả lời sai có được XP? | **Có, bằng trả lời đúng.** XP thưởng việc học, điểm đã có trang Tiến độ | Chỉ tính câu đúng: người học tránh từ khó |
| Q3 | Hoạt động cũ? | **Bắt đầu từ lúc phát hành.** Sổ `activity` không ghi từng thẻ nên không áp được luật một lần mỗi ngày | Tính bù từ `review_log` và bài đã nộp |
| Q4 | Thu lại huy hiệu? | **Không bao giờ**, kể cả khi đổi luật và tính lại | |
| Q5 | Hiện huy hiệu trên trang công khai? | **Chưa** | Hiện khi người học bật công tắc |
| Q6 | Danh sách huy hiệu? | 16 huy hiệu, [bảng dưới](#huy-hiệu) | |

## XP

| Việc | XP | Một lần mỗi ngày cho |
|---|---|---|
| Ôn một thẻ từ | 1 | Thẻ, chung cả hai chiều và mọi kiểu ôn |
| Nghe chép hoặc nói theo một câu | 2 | Câu trong đoạn nghe, theo từng kiểu |
| Trả lời một câu Nghe hoặc Đọc | 3 | Đề |
| Nộp một bài Viết | 40 | Đề |
| Trả lời một câu Nói | 10 | Đề |

- Làm lại cùng một đề trong ngày: lấy lần được nhiều XP nhất, không cộng. Bài nộp trống không có XP.
- 20 phút học khoảng 60 đến 70 XP. Một đề VSTEP đủ kỹ năng chạm trần. Các con số là ước lượng của tôi, đặt chung ở `XpPolicy`.
- XP của ngày là `min(200, tổng)`, tính lại từ sổ mỗi khi có dòng mới. Vì vậy sự kiện trùng, muộn, sai thứ tự hay cùng lúc sát trần đều ra cùng kết quả.
- Ngày theo đúng luật của BAND-27: ngày của lúc học, theo múi giờ lúc xử lý, rồi giữ nguyên. Đổi múi giờ không viết lại quá khứ.

## Huy hiệu

| Nhóm | Mốc | Đếm gì |
|---|---|---|
| Chuỗi ngày | 3, 7, 30, 100 | Chuỗi dài nhất từng có. Thanh tiến độ hiện chuỗi hiện tại |
| Từ vựng | 50, 200, 1000 | Số thẻ khác nhau đã ôn |
| Bài luyện | 1, 10, 50 | Số đề khác nhau đã nộp |
| Nghe chép, nói theo | 20, 100, 500 | Số câu khác nhau đã luyện |
| Tổng XP | 500, 2000, 10000 | Mọi XP từng có |

- Mọi điều kiện chỉ tăng khi học thêm, nên thứ tự sự kiện không đổi việc có huy hiệu hay không. Ngày đạt là ngày hệ thống ghi nhận.
- Không có huy hiệu "đạt mục tiêu", vì đổi mục tiêu trong ngày có thể làm ngày đó hết đạt.
- Nhóm nghe chép cần sự kiện do BAND-85 phát. Task đó lên production trước lane này.

## Kỷ lục

Ngày nhiều XP nhất, tuần nhiều XP nhất (thứ Hai đến Chủ nhật), ngày học lâu nhất, chuỗi dài nhất. Tính khi đọc. Bằng nhau thì giữ lần đầu tiên. Phút học và chuỗi ngày có từ BAND-27, nên có thể có trước XP.

## Màn hình `/achievements`

Học từ Duolingo (XP, huy hiệu) và Notion (trang số liệu gọn). Màu và component theo hệ thống hiện có.

```text
Thành tích
┌ XP hôm nay ──────────────────────────────────┐
│  70 XP                 Tuần này    320 XP    │
│  ▓▓▓▓▓░░░░░░░░░        Tổng cộng 1 240 XP    │
│  Tối đa 200 XP mỗi ngày                      │
│  ▸ XP tính thế nào?                          │
└──────────────────────────────────────────────┘
┌ Kỷ lục của bạn ──────────────────────────────┐
│ Ngày nhiều XP nhất   │ Tuần nhiều XP nhất    │
│ 150 XP · 12/3/2026   │ 640 XP · từ 9/3/2026  │
│ Ngày học lâu nhất    │ Chuỗi dài nhất        │
└──────────────────────────────────────────────┘
┌ Huy hiệu ─────────────────────── 4 trên 16 ──┐
│ Chuỗi ngày         (3✓) (7✓) (30) (100)      │
│ ▓▓▓▓░░░░  15 trên 30 ngày                    │
│ Từ vựng            (50✓) (200) (1000)        │
└──────────────────────────────────────────────┘
```

- Chưa học gì: lời mời học và nút tới Luyện tập, vẫn hiện huy hiệu để biết đích. Không hiện kỷ lục bằng 0.
- Mỗi huy hiệu có chữ cho trình đọc màn hình: mốc nào, đạt ngày nào hay chưa đạt.
- 390 px: một cột.

## Dữ liệu: `engagement` V3

- **`xp_item`:** XP của một thẻ, câu hoặc đề trong một ngày. Khoá chính là (người học, ngày, nguồn, mã), nên một thứ chỉ có một dòng mỗi ngày.
- **`daily_activity.xp`:** XP của ngày sau khi áp trần.
- **`xp_total`:** tổng XP của người học. Dòng này bị khoá suốt lúc ghi, nên hai sự kiện cùng lúc ở hai ngày khác nhau không bỏ sót huy hiệu.
- **`badge`:** huy hiệu đã đạt và ngày đạt. Chỉ thêm.

XP đi cùng `ActivityService.record`, không thêm listener: cùng transaction, cùng cách chống trùng và cùng ngày với phút học.

**Cho BAND-96:** `daily_activity (user_id, activity_date, xp)` đã có index duy nhất theo người học và ngày. Lưu ý khi chốt tuần: gói gửi muộn vẫn cộng XP vào ngày cũ, và giờ trả lời do trình duyệt gửi lên. Giờ ôn từ chỉ lùi được tới lúc thẻ được thêm, nhưng trần áp cho từng ngày nên gói lùi giờ vẫn cộng được cho nhiều ngày cũ. Giải đấu cần chỉ nhận XP theo `activity.received_at` trong tuần, hoặc chốt sổ cuối tuần.

## API

`GET /api/v1/achievements` (Bruno 280): XP hôm nay, tuần này, tổng; trần và mức XP; kỷ lục; 16 huy hiệu kèm tiến độ và ngày đạt. Chỉ của người đang đăng nhập.

## Gắn vào chỗ khác (BAND-78 làm)

Thanh bên, trang cá nhân, trang chủ: link tới `/achievements`.

## Chữ cho `/privacy`

> **vi:** Từ các hoạt động học, chúng tôi tính XP mỗi ngày, huy hiệu và kỷ lục của bạn. Chúng tôi lưu thẻ, câu và đề nào đã được tính XP trong ngày. Chỉ bạn thấy những thông tin này.
>
> **en:** From your study activity we work out your daily XP, badges and personal bests. We store which cards, sentences and tests earned XP on each day. Only you can see this.

Giữ tới khi xoá tài khoản. BAND-79 cần xoá thêm `xp_item`, `xp_total` và `badge`.

## Nghiệm thu

- Sự kiện trùng, muộn, sai thứ tự ra cùng XP. Hai sự kiện cùng lúc sát trần không vượt trần, và không bỏ sót huy hiệu.
- Biên nửa đêm chia đúng ngày. Đổi múi giờ rồi nhận lại sự kiện cũ không cộng thêm.
- Huy hiệu còn nguyên khi dữ liệu bị tính lại. Người khác và người chưa đăng nhập không đọc được.
- Phần chung theo [kế hoạch đợt 1](../plans/2026-12-25-learner-personalisation.md#luật-chung-cho-mọi-worktree).

## Không làm

Giải đấu (BAND-96), huy hiệu trên trang công khai, thông báo khi đạt huy hiệu, chia sẻ, tính bù hoạt động cũ, đổi XP lấy bất cứ thứ gì.
