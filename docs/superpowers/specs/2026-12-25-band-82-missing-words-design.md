# BAND-82 — Biến ý thành câu: viết trộn tiếng Việt, AI điền chỗ bí, lưu cụm từ

**Làm theo đề xuất, chờ owner xem lại · 25/12/2026** · Kaneo BAND-82 · [Kế hoạch](../plans/2026-12-25-band-82-missing-words.md) · Giao việc: [đợt 2 cá nhân hoá](../plans/2026-12-25-learner-personalisation-wave-2.md#band-82)

Owner bảo viết spec, plan rồi code luôn. Các câu Q1 đến Q9 vì thế được làm theo đề xuất. Mỗi câu ghi rõ đổi ở đâu nếu owner chọn khác.

## Task này làm gì

- Trang `/ideas` có 24 câu hỏi theo 6 chủ đề. Người học tự viết trước, chỗ bí từ thì viết tiếng Việt.
- Nộp xong, AI khen phần đúng, điền chỗ tiếng Việt, sửa lỗi, rồi cho câu mẫu ở bậc mục tiêu và bản cao hơn một bậc.
- Các chỗ phải viết tiếng Việt gom thành "Từ bạn còn thiếu". Bấm lưu thì thành thẻ, và tự có lịch ôn của BAND-65.

## Các câu đã chọn

| # | Câu hỏi | Đã làm | Vì sao, và đổi thế nào |
|---|---|---|---|
| Q1 | Câu hỏi lấy từ đâu | **Bảng mới `vocabulary.idea_question`**, 24 câu [tự soạn](#24-câu-hỏi), nằm trong V5 | Kho chủ đề (`content.topic_prompt`) còn trống và thuộc module khác. Có kho rồi thì chép câu sang bảng này |
| Q2 | Bậc mục tiêu | Người học **chọn B1, B2 hoặc C1 ngay trên trang viết**, điền sẵn theo hồ sơ. IELTS đổi ra bậc: dưới 5.5 là B1, tới 6.5 là B2, từ 7.0 là C1. Chưa có mục tiêu thì B2 | `IdentityApi` chưa có bậc mục tiêu, và lane này không sửa `identity` |
| Q3 | Cao hơn C1 một bậc là gì | **C2** | VSTEP dừng ở C1, nhưng câu C1 rồi thì vẫn nên thấy bước tiếp |
| Q4 | Lưu vào bộ nào | **Một bộ riêng, tạo lúc lưu từ đầu tiên**: "Từ còn thiếu" hoặc "Missing words" theo ngôn ngữ giải thích. Đổi tên được. Bộ đầy hoặc bị xoá thì tạo bộ mới | Bấm một lần là xong, không hỏi. Bộ đang dùng là bộ chứa từ lưu gần nhất, nên không cần thêm cột |
| Q5 | Xoá thẻ hoặc cả bộ | **Xoá được.** Từ trở lại trạng thái chưa lưu, bài viết giữ nguyên | Khoá ngoại đổi thành `ON DELETE SET NULL` |
| Q6 | Mỗi ngày bao nhiêu lần | **5 câu mỗi người**, tính theo ngày của họ. **60 câu cho mọi người cộng lại**, theo ngày Việt Nam. Câu bị lỗi không tính vào 5 câu, có tính vào 60 | [Chi phí ở dưới](#chi-phí). Hai hằng số trong `IdeaLimitPolicy` |
| Q7 | Nhóm AI nào | **Nhóm "kỹ", chỉ Foundry** | Câu trả lời dùng để dạy, sai là học sai. Nhóm "vặt" chỉ hợp với câu ngắn khoảng 300 token |
| Q8 | Phần tự nói | **Tách ra task khác** | Cần thu âm, nhận giọng nói trộn hai ngôn ngữ và chữ mới trong `/privacy` |
| Q9 | "Tuần sau: câu mới" trên landing | Từ đã lưu quay lại qua lịch ôn. "Câu tiếp theo" ưu tiên **cùng chủ đề**. Bài mới dùng lại được từ từng thiếu thì màn phản hồi ghi **"Lần này bạn không bí nữa"** | Không nhắc từ trước khi nộp, vì như vậy là gợi ý |

## Đường đi của một bài

```mermaid
flowchart TD
  A[Người học bấm Nộp] --> B[POST /ideas lưu bài SUBMITTED]
  B --> C[IdeaSubmittedEvent sau commit]
  C --> D[IdeaFeedbackJob]
  D --> E[ai-service /idea-feedback]
  E -->|xong| F[FEEDBACK_READY và từ còn thiếu]
  E -->|từ chối| G[FAILED]
  D -->|quá 6 phút| G
  G --> H[Thử lại tạo bài mới]
```

- **Mã bài là mã yêu cầu gửi AI**, nên gửi lại không tốn thêm tiền. ai-service nhớ cả lần hỏng, nên "Thử lại" tạo một bài mới. Mọi lần thử đều được giữ, theo ADR-008.
- **Mỗi người chỉ có một bài đang chờ.** Database giữ luật này, nên bấm hai lần không ra hai bài.
- Mọi thứ gửi tới AI được lưu lúc nộp, kể cả ngôn ngữ giải thích. Đổi hồ sơ giữa hai lần thử không đổi yêu cầu.
- **Không mất bài.** Chưa nộp được (hết lượt, AI tắt, mất mạng) thì bản nháp còn trong trình duyệt. Nộp rồi mà AI lỗi thì bài còn trên server.

## AI trả gì

Model chỉ được chép lại đoạn trích, không tự viết lại cả bài. Code tìm từng đoạn trong bài, rồi cắt bài thành các mảnh.

| Phần | Luật |
|---|---|
| Khen | Một hai câu, theo ngôn ngữ giải thích |
| Mảnh `KEEP`, `GAP`, `FIX` | Đoạn trích không có trong bài thì bỏ. Chồng nhau thì ưu tiên chỗ tiếng Việt, rồi lỗi, rồi phần đúng. Ghép các mảnh lại đúng bằng bài đã viết |
| Từ còn thiếu | Chỉ lấy từ mảnh `GAP`. Chữ điền vào câu ("sort my waste") khác dạng để học ("sort waste") |
| Câu mẫu, bản nâng bậc | Tiếng Anh, luôn kèm bản dịch tiếng Việt và một giải thích |

- **Không có điểm, không có nhận xét "gần B2".** Vì thế không cần bước lọc của BAND-81. Vẫn theo các luật còn lại: chữ người dùng đi qua `Untrusted`, có mẫu thử, kiểm khuôn và độ dài, hiện dạng chữ thường.
- Backend kiểm lại bằng đúng luật của thẻ từ. Từ nào không lưu được thành thẻ thì cả phản hồi bị coi là hỏng.

### Chi phí

Ước tính theo giá trong sổ (0,75 và 4,5 USD mỗi triệu token): khoảng 1.200 token vào và 1.500 token ra, tức **0,008 USD một câu**. 60 câu mỗi ngày là khoảng 0,5 USD. Chưa đo bằng AI thật.

## Màn hình

```text
/ideas                                     /ideas/questions/{id}
┌ Biến ý thành câu ───── Còn 4 câu ┐       ┌ ‹ Biến ý thành câu ────────────┐
│ (Tất cả|Nói 1|Nói 3|Viết)        │       │ Môi trường · Nói Phần 1         │
│ [Tất cả][Môi trường][Giáo dục]…  │       │ What do you usually do to…?     │
│ ✓ Do you think plastic… Xem lại  │       │ Hằng ngày bạn thường làm gì…    │
│ □ How does air pollution…      › │       │ Bậc mục tiêu (B1|B2|C1)  18 từ  │
│ ┌ Từ bạn còn thiếu ─── 14 từ ┐   │       │ ┌ ô viết ────────────────────┐  │
│ │ túi vải → a cloth bag  Lưu │   │       │ └────────────────────────────┘  │
│ └ Ôn trong kho từ ───────────┘   │       │ Bỏ qua câu này            [Nộp] │
└──────────────────────────────────┘       └─────────────────────────────────┘
/ideas/{id}
  Đang chờ: "Bu đang đọc bài của bạn", rời trang được
  Hỏng: bài đã viết + [Thử lại]
  Xong: khen → bài có đánh dấu → câu mẫu B2 → bản C1 → từ còn thiếu, nút Lưu
        [Viết lại câu này] [Câu tiếp theo]
```

- Đánh dấu không chỉ bằng màu: chỗ sửa bị gạch và có mũi tên tới bản sửa, trình đọc màn hình đọc "tiếng Việt", "cần sửa", "đúng".
- Trước khi nộp, API và màn hình chỉ có câu hỏi và bản dịch câu hỏi.

**Khác design:** chưa có tab Nói, nút nghe câu hỏi, "3 câu hôm nay", ô "Tuần này", ô "Lỗi bạn hay gặp". Dữ liệu cho hai ô cuối đã được lưu.

## API

| Route `/api/v1` | Nội dung |
|---|---|
| `GET /ideas` | `available`, `leftToday`, và các câu hỏi kèm bài gần nhất của mình |
| `POST /ideas` | `questionId`, `targetLevel`, `answer` tối đa 1.500 ký tự. Trả 202 |
| `GET /ideas/{id}` | Bài, trạng thái, phản hồi, từ còn thiếu, từ đã dùng lại được |
| `GET /ideas/terms?page&size` | Từ còn thiếu, mới nhất trước, mỗi từ một lần |
| `POST /ideas/{id}/terms/{termId}/card` | Lưu thành thẻ. Bấm lại không tạo thẻ thứ hai |

Bài của người khác luôn trả 404. Mã lỗi mới: `IDEA_UNAVAILABLE` (503), `IDEA_IN_PROGRESS`, `IDEA_LIMIT_REACHED`, `IDEA_SOLD_OUT` (409).

## Dữ liệu: `vocabulary/V5`

- Bảng `idea_question`: chủ đề, kiểu câu, câu tiếng Anh, bản dịch, thứ tự. Câu đã đăng không sửa chữ; muốn đổi thì thêm câu mới.
- `idea_exercise`: `question_id` thay `topic_prompt_id`; thêm `language`, `model`, `prompt_version`, `error`. Hai bảng này chưa có ai ghi, nên không mất dữ liệu.
- `missing_term`: xoá thẻ thì `vocab_item_id` về trống, xoá bài thì từ đi theo.
- Thẻ lưu từ đây có `source = PHRASE_SAVED`.

## Chữ cho `/privacy`

> **vi:** Khi bạn nộp bài ở "Biến ý thành câu", câu hỏi, bài bạn viết, bậc bạn chọn và ngôn ngữ giải thích được gửi tới dịch vụ AI của Microsoft (Azure) để nhận xét. Chúng tôi không gửi tên hay email của bạn. Dịch vụ AI của BandUp giữ kết quả 7 ngày. Bài viết, nhận xét và các từ còn thiếu được lưu trong tài khoản của bạn cho đến khi bạn xoá tài khoản. Bản nháp chưa nộp chỉ nằm trong trình duyệt của bạn.
>
> **en:** When you submit an answer in "Turn ideas into sentences", the question, your text, the level you chose and your explanation language are sent to Microsoft's AI service (Azure) for feedback. We do not send your name or email. BandUp's AI service keeps the result for 7 days. Your text, the feedback and your missing words stay in your account until you delete it. A draft you have not submitted stays only in your browser.

## 24 câu hỏi

Tự soạn, không lấy từ đề thi hay sách. Danh sách đủ hai ngôn ngữ nằm trong `V5__ideas.sql`. Mỗi chủ đề (môi trường, giáo dục, công nghệ, sức khoẻ, du lịch, gia đình) có hai câu kiểu Nói Phần 1, một câu Nói Phần 3 và một câu Viết. **Cần owner đọc qua trước khi phát hành.**

## Nghiệm thu

| Tiêu chí | Bằng chứng |
|---|---|
| Viết → nộp → thấy chỗ được điền → lưu → có trong bộ thẻ | Trình duyệt thật qua proxy, vi và en |
| Trước khi nộp không lộ gợi ý | Test so đúng danh sách trường của `GET /ideas` |
| AI lỗi, hết lượt không mất bài | `IdeaTest`, `ideas.test.tsx` |
| Bài người khác trả 404 | `IdeaTest`, cả admin |
| Nội dung độc hại, prompt injection | `test_content.py`, `test_ideas.py`, `ideas.test.tsx` |
| Xoá thẻ, xoá cả bộ | `IdeaTest` |

## Rủi ro

- **Chất lượng phản hồi chưa được đo bằng AI thật.** Cần một lượt đo trước khi BAND-84 mở cho người học.
- Giới hạn chưa gắn với gói. Muốn bán theo gói thì thêm mã tính năng ở `billing`.
- "Lần này bạn không bí nữa" chỉ nhận đúng nguyên cụm. Đổi dạng từ thì không nhận ra.
