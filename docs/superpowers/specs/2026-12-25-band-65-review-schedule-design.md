# BAND-65 — Lịch ôn từ: nhắc lại đúng lúc sắp quên

**Làm theo đề xuất, chờ owner xem lại · 25/12/2026** · Kaneo BAND-65 · [Kế hoạch](../plans/2026-12-25-band-65-review-schedule.md) · Giao việc: [đợt 1 cá nhân hoá](../plans/2026-12-25-learner-personalisation.md#band-65)

Owner bảo viết spec, plan rồi code luôn. Các câu Q1 đến Q10 vì thế được làm theo đề xuất. Mỗi câu ghi rõ đổi ở đâu nếu owner chọn khác.

## Task này làm gì

- Mỗi từ có ngày ôn tiếp theo, tính riêng cho Anh → Việt và Việt → Anh.
- Trang `/review` cho biết hôm nay ôn bao nhiêu từ mỗi chiều, gom từ mọi bộ thẻ, và liệt kê toàn bộ kho từ.
- Ôn Anh → Việt bằng lật thẻ, Việt → Anh bằng gõ từ.
- Những lần ôn đã có được tính vào lịch. Không ai phải ôn lại từ đầu.

## Các câu đã chọn

| # | Câu hỏi | Đã làm | Vì sao, và đổi thế nào |
|---|---|---|---|
| Q1 | Thuật toán | **FSRS-6**, tham số mặc định, mục tiêu nhớ 90% | [So sánh ở dưới](#q1-thuật-toán). Nằm gọn trong `SchedulePolicy` |
| Q2 | Gõ ra được có chắc hơn chọn trắc nghiệm? | **Có.** Trắc nghiệm đúng giãn ra chậm hơn như mức "Hơi nhớ", nhưng không làm từ bị coi là khó | Đoán mò đã đúng 25% |
| Q3 | Gõ sai chính tả nhẹ | **"Gần đúng"**: tính như "Hơi nhớ", không phải trả lời lại trong lượt. [Luật ở dưới](#q3-gần-đúng). Áp dụng cho cả Gõ từ trong bộ thẻ | Một ô gõ chỉ nên có một cách chấm |
| Q4 | Tối đa mỗi ngày | Mỗi chiều **100 từ, trong đó 10 từ mới** | Hai hằng số trong `DailyLimitPolicy` |
| Q5 | Nghỉ vài hôm bị dồn | Từ quá hạn lâu nhất ra trước, phần vượt 100 để hôm sau. **Còn nợ thì chưa đưa từ mới** | Tự hết từ Q4, không cần luật riêng |
| Q6 | Ngày tính theo múi giờ nào | **Múi giờ của người học** (`IdentityApi.timeZone`) | Từ đến hạn lúc nào trong hôm nay cũng ôn được từ sáng |
| Q7 | "Đã thuộc" đổi nghĩa không | **Giữ như BAND-25**: lần gần nhất đúng | Đổi sang "nhớ được trên 21 ngày" làm số của mọi người tụt về 0 |
| Q8 | Một từ ở hai bộ | **Ôn hai lần**, mỗi thẻ một lịch | BAND-25 đã chọn mỗi thẻ là một từ riêng. Hai thẻ có thể khác nghĩa |
| Q9 | Từ không thuộc bộ nào | **Chưa cho** | Chưa có đường nào tạo ra nó. BAND-82 cần thì mở |
| Q10 | Xoá bộ có giữ từ không | **Xoá luôn**, như hiện nay | Hộp xoá đã nói rõ sẽ mất |

### Q1: thuật toán

| Phương án | Đánh giá |
|---|---|
| **A. FSRS-6** (đã chọn) | Ước lượng được xác suất còn nhớ ở từng lúc, nên sau này so được dự đoán với thực tế, đúng yêu cầu của ADR-008. Có sẵn cột `stability`, `difficulty`. Anki đang dùng họ thuật toán này |
| B. SM-2 | Ngắn hơn, nhưng không có xác suất nhớ, và cần thêm cột hệ số dễ. Từ sai vài lần dễ kẹt ở khoảng ngắn |
| C. Thêm thư viện | Công thức chỉ khoảng 60 dòng, không đáng thêm một dependency |

Công thức viết lại từ [py-fsrs](https://github.com/open-spaced-repetition/py-fsrs) 6.3.4, giấy phép MIT, Copyright (c) 2022 Open Spaced Repetition. Test so với số do chính gói đó tính ra. Khác bản gốc bốn chỗ:

- Không cộng ngẫu nhiên vào khoảng cách, để tính lại luôn ra cùng một lịch.
- Thời gian trôi qua tính bằng ngày lẻ. Dưới 12 giờ là "cùng buổi", bản gốc là 24 giờ. Người ôn lúc 20:00 hôm nay và 19:50 hôm sau vẫn được tính là qua một ngày.
- Khoảng cách tối đa 365 ngày.
- Trả lời sai thì vẫn đến hạn trong ngày, không có mốc 10 phút. Trong lượt, từ sai quay lại ở cuối.

### Q3: gần đúng

Bỏ mạo từ đầu (*a, an, the*, và *to* của động từ), rồi chỉ còn khác **một** lỗi: thừa, thiếu, sai một chữ hoặc đảo hai chữ kề nhau. Từ phải dài ít nhất 5 ký tự. Gõ trúng một từ khác trong lượt thì là sai, không phải gần đúng.

Còn một kẽ hở: *adapt* và *adopt* chỉ khác một chữ. Khi *adopt* không có trong lượt, gõ nó cho *adapt* sẽ được "gần đúng". Màn hình luôn hiện đáp án, và từ quay lại sớm hơn. Lần gõ cũ đã ghi là sai thì giữ nguyên.

## Lịch được tính thế nào

```mermaid
flowchart TD
  A[Câu trả lời] --> B[POST decks/id/reviews]
  B --> C[Khoá bộ, bỏ câu trùng]
  C --> D[SchedulePolicy tính lịch mới]
  D --> E[review_state: lịch hiện tại]
  D --> F[review_log: câu trả lời và dự đoán]
  F -. tính lại khi đổi phiên bản .-> E
```

- **Một đường ghi duy nhất.** `/review` gửi qua route và hàng chờ sẵn có. Học trong bộ thẻ cũng làm đổi lịch. `WordsReviewedEvent` giữ nguyên.
- **Lịch là kết quả tính lại được từ `review_log`**, đọc theo `id`. Mỗi bước làm tròn 4 chữ số như trong database, nên tính dần và tính lại từ đầu ra đúng một kết quả.
- **Lịch sử cũ và lần đổi thuật toán sau này đi chung một đường.** `review_state.schedule_version` khác phiên bản hiện tại thì tính lại, ngay trước khi đọc lịch hoặc ghi câu mới. Không cần job.
- **Gói gửi muộn:** tính theo thứ tự nhận, đồng hồ không chạy lùi. Câu của hôm qua tới sau câu của hôm nay được coi là cùng lúc với câu hôm nay.
- `review_log` ghi thêm phiên bản, xác suất nhớ dự đoán trước khi trả lời, và lịch vừa tính. Dòng cũ để trống, không sửa bản thô.

## Màn hình

```text
/review                                    /review/en-vi, /review/vi-en
┌ Từ vựng ───────────────────────┐        ┌ ✕ ▓▓▓▓░░░░ 5/12   ✓ Đã lưu ┐
│ [Anh → Việt      ] [Việt → Anh]│        │                             │
│  12 từ hôm nay      9 từ       │        │          commute            │
│  3 từ mới           Ôn ngay    │        │        /kəˈmjuːt/           │
│  Ôn ngay                       │        │       Bấm để lật            │
│ ┌ Tìm… ┐ (Tất cả|Đến hạn|Khó)  │        │                             │
│ commute         Sau 6 ngày     │        │ [Quên rồi][Hơi nhớ][Nhớ rõ] │
│ đi lại          Hôm nay        │        │  hôm nay   2 ngày   6 ngày  │
│ Bộ: Môi trường                 │        └─────────────────────────────┘
└────────────────────────────────┘
Xong: Bu ăn mừng · Nhớ tốt 10 · Ôn lại sớm 2 · các từ sai
      [Ôn tiếp n từ] [Sang chiều kia, m từ] [Về từ vựng]
```

- Mỗi lượt 20 từ, dùng lại thẻ lật, ô gõ và hàng chờ của BAND-64.
- Khoảng cách dưới nút chấm do server tính. Từ quay lại lần hai trong lượt thì không hiện, vì số đó đã cũ.
- "Từ khó": lần gần nhất sai ở một chiều, hoặc đã quên từ hai lần.
- Hết từ hôm nay thì nói rõ. Còn phần vượt giới hạn thì ghi bao nhiêu từ để hôm sau.
- Gõ ra từ khác cùng nghĩa vẫn được gõ lại, kể cả khi từ đó nằm ở bộ khác.

**Khác design:** chưa có chuỗi ngày, điểm, phát âm, chủ đề, nhập file, câu đục lỗ, khung chi tiết bên phải (mỗi dòng dẫn tới bộ thẻ, nơi xem và sửa được).

## API

| Route `/api/v1` | Nội dung |
|---|---|
| `GET /reviews/today` | Mỗi chiều: `dueCount` (cần ôn hôm nay, gồm từ mới), `newCount`, `waitingCount` (đến hạn nhưng vượt giới hạn ngày). Trang chủ dùng lại |
| `GET /reviews/due?direction` | Các từ của lượt tới, tối đa 20, kèm `deckId`, `hardDays`, `goodDays`, `sameMeaning` |
| `GET /reviews/words?query&filter&page&size` | Kho từ. `filter`: `ALL`, `DUE`, `HARD`. Mỗi chiều có `dueInDays`, trống khi chưa ôn |

Cả ba chỉ trả dữ liệu của người đang đăng nhập.

## Dữ liệu: `vocabulary/V4`

- `review_state.schedule_version`, bắt buộc, mặc định 0. Index `(user_id, direction, due_at)`.
- `review_log`: `schedule_version`, `predicted_recall`, `stability`, `difficulty`, `due_at`, đều cho phép trống.
- Index `vocab_item (owner_id)`. Không thêm bảng.

## Nghiệm thu

| Tiêu chí | Bằng chứng |
|---|---|
| Đúng nhiều lần thì giãn, sai thì gần lại, hai chiều độc lập | `SchedulePolicyTest` với giờ truyền vào, đối chiếu số của py-fsrs. `ScheduleTest` qua API |
| Tính lại ra cùng một lịch | Xoá lịch, tính lại từ log, so từng cột. Chạy hai lần không đổi |
| Nửa đêm, múi giờ, gói muộn, câu trùng | `DailyLimitPolicyTest`, `ScheduleTest` |
| Người khác không đọc được | Tài khoản khác nhận số 0 và danh sách trống, ẩn danh nhận 401 |
| Trình duyệt thật | vi và en, bàn phím, 390 px, tài khoản mới và có dữ liệu |

## Rủi ro

- Tham số mặc định chưa hợp riêng từng người. Dữ liệu để chỉnh sau đã được lưu từ hôm nay.
- Học nhiều trong bộ thẻ cũng tính vào mức 100 từ. Khi đó `/review` báo phần còn lại để hôm sau.
- Đổi múi giờ chỉ dời ranh giới ngày, không đổi lịch đã tính.
