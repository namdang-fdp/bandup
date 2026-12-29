# BAND-117: Bộ công cụ bài đọc

**Owner đã duyệt hướng ngày 29/12/2026, chờ duyệt spec** · Kaneo BAND-117

## Vấn đề

Màn làm bài đọc chỉ có đoạn văn và câu hỏi. Người học không tô, không ghi chú, không gạch phương án được, trong khi phòng thi trên máy có tô và ghi chú. Câu "Complete the notes" bắt nhìn chỗ trống một nơi, gõ một nơi khác. Và BandUp chỉ biết câu nào sai, không biết vì sao sai.

## Kết quả cần có

- Người học đánh dấu được bài đọc, và thấy lại nguyên vẹn khi xem lại bài.
- Từ chưa biết đi thẳng vào bộ thẻ sau khi nộp.
- Với câu sai, BandUp phân biệt được "đã tìm đúng chỗ nhưng hiểu sai" và "chưa tìm ra chỗ". **Đợt này chỉ có IELTS**, VSTEP tự có khi BAND-119 thêm lời giải.

**Không làm:** công cụ cho phần Nghe và Viết, vẽ tay, chia sẻ ghi chú, dịch từ khi đang làm bài, giải thích riêng bằng AI cho câu gạch nhầm.

## Công cụ

| Công cụ | Khi luyện tập | Khi thi thử | Khi xem lại |
|---|---|---|---|
| Tô ba màu, xoá tô | Có | Có | Xem |
| Ghi chú gắn với chỗ tô | Có | Có | Xem |
| Ngăn giấy nháp | Có | Có | Xem |
| Gạch bỏ phương án | Có | Có | Xem |
| Lưu từ | Có, không hiện nghĩa | Không | Có, thêm vào bộ thẻ |
| Ô trống nằm trong câu | Có | Có | Có |

- Bôi đen chữ trong đoạn văn thì hiện thanh nhỏ ngay cạnh: ba màu, ghi chú, lưu từ. Bấm vào chỗ đã tô thì hiện lại thanh đó, có thêm nút xoá. Trên điện thoại thanh nằm dưới cùng màn hình, để không đè lên menu của hệ điều hành.
- Tô chồng lên chỗ cũ thì gộp nếu cùng màu, màu mới thắng nếu khác màu. Ghi chú của phần bị gộp được nối lại, không mất.
- Mỗi màu có thêm kiểu gạch chân riêng, để không phân biệt chỉ bằng màu.
- Bàn phím: chọn chữ bằng Shift và mũi tên (đoạn văn bật được chế độ con trỏ), `1` `2` `3` để tô, `N` ghi chú, `Delete` xoá. Phím chỉ chạy khi đang có chữ được chọn hoặc con trỏ ở chỗ tô.
- Gạch phương án: nút nhỏ cuối mỗi phương án, chỉ với câu chọn đáp án. Chọn một phương án đã gạch thì bỏ gạch. Gạch không đổi câu trả lời.
- Không có chữ hướng dẫn trên màn hình. Nút có tên cho màn hình đọc và tooltip.

### Ô trống nằm trong câu

Câu `COMPLETION` hoặc `SENTENCE_COMPLETION` có đúng một chỗ từ ba dấu `_` liền nhau trở lên thì ô nhập nằm ngay chỗ đó. Không đúng dạng này thì giữ như hiện nay. Áp cho cả phần Nghe vì dùng chung thành phần. Khi xem lại, chỗ trống hiện câu trả lời và đáp án đúng.

### Ctrl + F

- Luyện tập: lần đầu trong một lượt làm thì chặn và hiện "Phòng thi không có tìm kiếm. Bấm lần nữa để mở." Các lần sau chạy bình thường.
- Thi thử: chặn và hiện "Thi thử không dùng tìm kiếm". Tính cả `Cmd + F`, `F3` và `Ctrl + G`.
- Trang web không chặn được mục tìm trong menu trình duyệt. Mục đích là nhắc, không phải chống gian lận, nên không ghi nhận và không phạt.

## Dữ liệu

Bảng mới `practice.section_marks`, một dòng cho mỗi `attempt_section`:

| Cột | Nội dung |
|---|---|
| `attempt_section_id` | khoá duy nhất, khoá ngoại, xoá theo |
| `revision` | số nguyên, tăng mỗi lần lưu |
| `content` | jsonb: `highlights`, `scratch`, `struck`, `words` |

- `highlights`: `{start, end, color, note}`. Vị trí tính theo chữ của đoạn văn sau khi bỏ cú pháp Markdown. Một hàm duy nhất ở frontend tạo chuỗi chữ này, và backend có hàm tương đương. Cả hai dùng chung một bộ fixture tự viết để chắc là khớp.
- `struck`: `{questionId: [key]}`. `words`: `{text, sentence, start}`, `sentence` là câu chứa từ.
- Giới hạn: 200 chỗ tô, mỗi ghi chú 500 ký tự, giấy nháp 5.000, 100 từ, mỗi từ 80 ký tự. Backend từ chối khi vượt, frontend chặn trước.

API:

- `GET /api/v1/attempts/{id}/marks` trả mọi phần của lượt làm.
- `PUT /api/v1/attempts/{id}/sections/{sectionId}/marks` thay cả nội dung, kèm `revision` đang có. Lệch thì 409 và trả bản mới. Frontend gộp bản mới với thay đổi chưa lưu rồi gửi lại.
- Sửa được khi lượt làm đang mở. Sau khi nộp chỉ đọc, từ đã lưu thêm vào bộ thẻ bằng `SaveCards` đang có.
- Thi thử chỉ nhận ghi cho phần đang mở, theo đúng luật của câu trả lời.
- Lưu sau 1 giây không đổi, và khi rời trang. Mất mạng thì giữ trên máy và gửi lại, theo cách `pending-answers.ts` đang làm. **Lưu đánh dấu lỗi không bao giờ chặn việc lưu câu trả lời hay nộp bài.**

Vẽ chỗ tô bằng một plugin rehype bọc chữ trong `<mark>`, đặt trong `Markdown` qua một tham số tuỳ chọn. Không sửa DOM do React quản lý. `Markdown` không có tham số này thì ra kết quả y như cũ.

Tuỳ chọn đã loại: CSS Custom Highlight API. Gọn hơn, nhưng chỗ tô không focus được bằng bàn phím và màn hình đọc không biết.

## Đáp án nằm ở đâu trong bài

Không thêm cột. Lời giải IELTS đã trích nguyên văn câu trong bài. Đo trên production ngày 28/12/2026:

| | Số câu | Có lời giải | Tìm được câu trích trong bài |
|---|---|---|---|
| IELTS | 158 | 158 | 149 |
| VSTEP | 160 | 8 | 1 |

Một policy thuần ở backend nhận đoạn văn và lời giải, lấy các đoạn trong `"…"` hoặc `“…”` dài từ 8 ký tự, tìm trong bài sau khi chuẩn hoá khoảng trắng, chữ hoa và dấu nháy, rồi trả khoảng của **cả câu** chứa đoạn trích. Đoạn trích xuất hiện hai lần trong bài thì coi như không biết. Không tìm thấy thì không có kết quả, không đoán.

Kết quả này là đáp án, nên chỉ có trong `GET /attempts/{id}/result` sau khi nộp: thêm `evidence: [{start, end}]` cho từng câu. Các luật đang giấu đáp án (đề đang thi thử) áp nguyên cho trường này.

## Cá nhân hoá

Với mỗi câu **sai**, đã trả lời, có `evidence`, và người học có tô ít nhất một chỗ trong phần đó:

| Kết luận | Điều kiện | Xem lại bài hiện |
|---|---|---|
| Đã tìm ra chỗ | Có chỗ tô chạm vào câu chứa đáp án | "Bạn đã tô đúng câu này. Chỗ vướng là cách diễn đạt." |
| Chưa tìm ra chỗ | Không chỗ tô nào chạm vào | "Đáp án nằm ở câu này." |

- Chỗ tô phủ hơn 25% đoạn văn thì bỏ qua: tô cả bài không nói lên điều gì.
- Không viết "bạn tô sai chỗ". Chỗ đó có thể tô cho câu khác.
- Xem lại bài luôn có nút "Xem trong bài" cho câu có `evidence`: cuộn tới câu đó và làm nổi lên. Người không tô gì vẫn dùng được.
- Trang kết quả hiện một dòng gợi ý khi có từ 3 câu cùng một kết luận. Đã tìm ra chỗ thì dẫn tới kho bộ thẻ, tìm sẵn `Paraphrase`. Chưa tìm ra chỗ thì dẫn tới Luyện đề, Đọc.
- Câu đã gạch bỏ đúng đáp án đúng thì xem lại ghi "Bạn đã gạch đáp án này".
- Kết luận tính khi đọc, không lưu. Dữ liệu gốc còn trong `section_marks`, nên sau này đổi luật được.

## Quyền riêng tư

Thêm vào trang quyền riêng tư, vi và en: chỗ tô, ghi chú, giấy nháp, phương án đã gạch và từ đã lưu, dùng để hiện lại bài và gợi ý luyện tập. Xoá cùng bài làm. Không gửi cho AI. Admin không có màn nào đọc ghi chú. Không ghi nội dung ghi chú vào log.

## Kiểm thử

- Vị trí chữ: Markdown đậm, nghiêng, tiêu đề đoạn A, B, danh sách, bảng, dấu nháy cong, chữ ngoài ASCII. Cùng fixture cho frontend và backend.
- Tô: gộp cùng màu, đè khác màu, giữ ghi chú, tô qua hai đoạn, xoá.
- Lưu: lệch `revision`, mất mạng rồi có lại, lỗi lưu không chặn nộp bài, người khác không đọc được, vượt giới hạn, thi thử chỉ ghi phần đang mở.
- `evidence`: có một, có hai đoạn trích, trích xuất hiện hai lần, không có trích, không lộ trước khi nộp và khi đề đang thi thử.
- Hai kết luận, ngưỡng 25%, ngưỡng 3 câu.
- Ô trống trong câu: đúng dạng, hai chỗ trống, không có chỗ trống, xem lại.
- Ctrl + F ở hai chế độ. Dùng được ở 390 px và chỉ bằng bàn phím.
- Fixture tự viết, không lấy đề Cambridge vào Git.

## Tranh chấp với việc khác

- BAND-109 cũng thêm migration ở schema practice. Ai merge sau thì đổi sang số kế tiếp trước khi merge.
- BAND-118 sửa trang danh sách. Gặp nhau ở `messages/*.json`, `openapi.json`, `schema.d.ts`: tạo lại hai file sau. BAND-118 đổi link `/practice`, tham số `skill=READING` vẫn dùng được.

Một nhánh, một PR tiếng Anh. Không cần khoá thật nào, nên cloud agent làm được toàn bộ.
