# BAND-53: Thi thử trọn bài

**27/12/2026** · Kaneo BAND-53 · Dựa trên [spec BAND-22](2026-12-23-band-22-practice-attempt-design.md), [BAND-52](2026-12-24-band-52-exam-screens-design.md), [BAND-76](2026-12-26-band-76-speaking-room-design.md), ADR-004, 005, 006, 008

## Task này làm gì

Người học thi một đề VSTEP hoặc IELTS đủ bốn kỹ năng: đúng giờ, đúng thứ tự, audio nghe một lần, hết giờ tự nộp. Phần Nói dùng lại phòng nói đã có.

Owner thêm ngày 27/12/2026: AI chấm được **IELTS Writing Task 1 có hình**, để đề IELTS Academic có đủ bốn điểm.

## Nguồn chính thức

| Việc | Con số | Nguồn |
|---|---|---|
| VSTEP Nghe | Khoảng 40 phút, đã gồm thời gian chuyển đáp án, 3 phần, 35 câu | [vstep.vnu.edu.vn/test-format](https://vstep.vnu.edu.vn/test-format/), [bản PDF](https://vstep.vnu.edu.vn/files/uploads/2020/12/Dinh-dang-VSTEP.3-5.pdf) |
| VSTEP Đọc, Viết, Nói | 60, 60, 12 phút | như trên |
| VSTEP Viết | Bài 1 chiếm 1/3, bài 2 chiếm 2/3 | như trên |
| Bậc VSTEP | Dưới 4: không xét. 4 đến 5,5: B1. 6 đến 8: B2. 8,5 đến 10: C1 | [vstep.vnu.edu.vn/scores-levels](https://vstep.vnu.edu.vn/scores-levels/) |
| IELTS Nghe | Khoảng 30 phút, chỉ nghe một lần | [ielts.org, Listening](https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-listening) |
| IELTS Đọc, Viết, Nói | 60, 60, 11 đến 14 phút | như trên |
| IELTS Viết | Task 2 tính gấp đôi Task 1. Task 1 Academic tả biểu đồ, bảng hoặc sơ đồ, mọi dữ liệu cần dùng đều nằm trong hình | [ielts.org, Writing](https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-writing) |
| Điểm chung IELTS | Trung bình bốn kỹ năng, tới nửa band gần nhất. ,25 lên nửa band, ,75 lên band kế | [ielts.org, Scoring](https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail) |

**Chưa mở được trang gốc:** hai phút kiểm lại đáp án của IELTS trên máy (trang British Council từ chối truy cập, tôi chỉ thấy qua kết quả tìm kiếm), và câu "điểm chung VSTEP làm tròn tới 0,5" (bảng điểm của ULIS chỉ có các mức cách nhau 0,5). Bảng quy đổi điểm Nghe, Đọc vẫn là ước tính như ADR-004.

## Tự chốt

| # | Việc | Chọn | Lý do |
|---|---|---|---|
| 1 | Giờ VSTEP | Nghe 40, Đọc 60, Viết 60, Nói theo phòng nói (khoảng 12) | Theo ULIS |
| 2 | Giờ IELTS | Nghe 32 (30 + 2 phút kiểm lại), Đọc 60, Viết 60, Nói theo phòng nói (khoảng 14) | Bài thi trên máy |
| 3 | Hai chặng | Nghe, Đọc, Viết liền nhau. Nộp Viết xong là chốt ba phần. Nói làm sau, trong 24 giờ | Phòng nói mỗi lúc chỉ nhận một người. IELTS thật cũng cho thi Nói ngày khác |
| 4 | Giữa hai phần | Nghỉ 60 giây rồi tự vào phần sau, bấm để vào sớm. Đồng hồ nghỉ chạy cả khi đóng trình duyệt | Không nghỉ vô hạn để kéo dài bài thi |
| 5 | Lưu trễ | Hết giờ thì khoá màn hình và gửi đáp án cuối **cùng lệnh nộp phần**. Server nhận lệnh này tới 5 giây sau hạn, nhận xong là khoá. Lưu thường sau hạn bị từ chối | Mạng chậm không mất chữ cuối. Không có lần sửa thứ hai |
| 6 | Mất mạng lúc Nghe | Đồng hồ chạy tiếp. Đoạn audio đang phát tiếp tục theo giờ server | Mất mạng không thành cách nghe lại |
| 7 | Mở đề khác lúc thi | Được luyện đề khác. Mỗi người chỉ có một bài thi đang chạy | Chỉ cần kín đúng đề đang thi |
| 8 | Bỏ thi | Không có điểm, vẫn nằm trong lịch sử | Giống luyện tập |
| 9 | Thi lại đề đã làm | Được. Sảnh và kết quả ghi rõ "đã từng làm đề này" | Điểm lần sau cao hơn có thể do nhớ đề |
| 10 | AI tắt, hết lượt, gói không có phần Nói | Vẫn thi ba phần. Kết quả ghi rõ phần Nói chưa thi và lý do. Có nút bỏ qua phần Nói | Theo gợi ý trong đề bài |
| 11 | Lượt Nói | Giữ khi mở phòng, chốt khi có nói, trả khi phòng bận, hỏng hoặc chưa nói gì. Chấm lỗi thì chấm lại miễn phí | Giống phòng nói |
| 12 | Điểm chung và bậc | Chỉ có khi đủ bốn điểm. Luôn ghi ước tính. Đọc và Nghe có điểm ngay sau khi nộp Viết | Viết và Nói do AI chấm |
| 13 | Bỏ trống cả hai bài Viết | Viết được 0 ngay khi nộp, không gọi AI, không trừ lượt | Nếu không, bài thi không bao giờ có điểm chung |

## Vòng đời

```mermaid
stateDiagram-v2
    [*] --> Nghe: bấm vào thi
    Nghe --> Nghỉ1: nộp hoặc hết giờ
    Nghỉ1 --> Đọc: 60 giây hoặc bấm
    Đọc --> Nghỉ2: nộp hoặc hết giờ
    Nghỉ2 --> Viết: 60 giây hoặc bấm
    Viết --> ĐãNộp: nộp hoặc hết giờ
    ĐãNộp --> Nói: trong 24 giờ
    Nói --> ĐãNộp: phòng bận hoặc hỏng
    Nói --> ĐủĐiểm: chấm xong cả Viết
    ĐãNộp --> [*]: bỏ qua hoặc quá 24 giờ
```

Một bài thi là một `attempt` có `mode = MOCK_EXAM` cộng một dòng `mock_exam_run` giữ phần đang làm, lúc bắt đầu, hạn nộp và audio đã phát. Kết quả ba phần, chấm Viết và lịch sử dùng lại nguyên code của luyện tập.

- **Giờ chỉ nằm ở server.** `section_started_at` có thể ở tương lai: đó là lúc đang nghỉ. Mọi lần đọc và ghi đều khoá dòng `attempt`, rồi đẩy bài thi tới đúng chỗ của nó theo giờ hiện tại.
- **Tự nộp:** job `practice.close-overdue-exams` chạy mỗi phút, tìm bài quá hạn. Đóng trình duyệt từ phần Nghe thì các phần sau vẫn trôi qua và bài vẫn được nộp với những gì đã lưu.
- **Một kết quả, một event:** nộp và job cùng giành một khoá dòng. Ai tới sau thấy bài đã đóng.
- **Endpoint `/attempts/{id}` thường** không đọc đề, lưu, nộp hay bỏ được bài thi đang chạy. Chúng trả `EXAM_RUNNING`.

## Màn hình

![Danh sách, sảnh, Nghe, Đọc, nghỉ, trước phòng nói, phòng nói, kết quả](2026-12-27-band-53-screens.jpg)

![Trên điện thoại 390 px](2026-12-27-band-53-phone.jpg)

Đề trong ảnh do Claude viết để chạy thử, điểm do AI giả chấm.

## API

Gốc `/api/v1/mock-exams`. Bài của người khác trả 404.

| Lệnh | Việc |
|---|---|
| `GET /tests/{testId}` | Sảnh: cấu trúc, giờ, đã từng làm chưa, phần Nói có mở không |
| `POST /` | Bắt đầu. `EXAM_ALREADY_RUNNING` nếu đang có bài thi khác |
| `GET /current` | Bài đang thi, không có `data` khi không thi |
| `GET /{id}` | Phần hiện tại, hạn, giờ server, đáp án đã lưu, trạng thái Nói |
| `GET /{id}/paper` | Câu hỏi của **phần đang làm**, không có link audio |
| `POST /{id}/audio/{mediaId}` | Ghi lần phát và trả link kèm lúc bắt đầu |
| `PUT /{id}/answers` | Lưu, chỉ nhận câu của phần đang làm và trước hạn |
| `POST /{id}/finish` | Nộp phần được nêu tên, kèm đáp án cuối. Bấm lại không nộp nhầm phần sau |
| `POST /{id}/continue` | Vào phần sau sớm |
| `POST /{id}/abandon` | Bỏ thi |
| `POST /{id}/speaking` | Mở phòng nói |
| `POST /{id}/speaking/skip` | Bỏ qua phần Nói |
| `GET /{id}/result` | Điểm từng kỹ năng, điểm chung, bậc, trạng thái Nói |

## Audio nghe một lần

Đề thi không kèm link audio. Lúc bắt đầu phát, trình duyệt xin link. Server ghi giờ lần đầu và luôn trả lại giờ đó, nên tải lại trang thì audio nhảy tới đúng chỗ, không phát lại từ đầu. Các đoạn phải mở theo thứ tự. Đoạn đã có đoạn sau thì không xin lại được.

> [!NOTE]
> **Giới hạn.** Link audio là file thật, sống một giờ. Người cố ý có thể tải file bằng công cụ của trình duyệt rồi nghe lại. Muốn chặn hẳn phải phát luồng có mã hoá, không đáng với bài thi thử tự làm. Giao diện không có nút tua, dừng hay tải.

## Chống lộ đề

Trong lúc thi, mọi phiên bản của đề đó bị niêm phong **với riêng người đang thi**. Nộp Viết xong thì mở phần Nghe, Đọc, Viết. Phần Nói niêm phong tới khi đã nói, bỏ qua hoặc hết 24 giờ.

| Đường lộ | Chặn ở |
|---|---|
| Clip nghe, câu dictation và shadowing từ đề | `ListeningService` |
| Bắt đầu bài luyện mới, đọc đề, nộp, xem kết quả hay chấm Viết của **bài khác** cùng đề | `AttemptService` |
| Đề của chính bài đang thi qua `/attempts/{id}/paper` (có link audio) | `AttemptService` |
| Luyện nói riêng trên đề đang thi | `SpeakingService` |
| Phân tích bài cũ: câu nào đúng, ghép với đáp án cũ là ra đáp án | `PracticeApi`, `analytics` |
| Bình luận dưới đề, đọc và viết | `PracticeApi.submittedParts` |
| `/my/tests/{id}` và các trang con, kể cả bản sửa đổi chưa xuất bản | `TestDraftService` |
| API người duyệt `/admin/tests/{id}` và các trang con | `TestDraftService` |
| Ghi chú báo lỗi ("câu 5 phải là B") ở `/my/tests/{id}/flags` và `/admin/flags` | `QuestionFlagService` |

`content` không được biết `practice`, nên `content.api.ExamWatch` là interface do `practice` cài đặt, giống `PageGuard`.

**Không chặn được:** tài khoản thứ hai, người khác đọc đáp án cho, và đề do người khác chép lại thành đề mới. Buổi nói cũ trên cùng đề vẫn xem được vì không chứa đáp án.

**Còn hở, chờ owner quyết:** nhận xét của AI trong lô nạp (`/intake/packages/{id}` và trang duyệt lô) có thể nêu đáp án AI cho là đúng. Chỉ người gửi lô và người duyệt xem được. Muốn chặn phải sửa module `intake`, ngoài phạm vi task này.

## Phần Nói

1. Trang phần Nói hiện thông báo ghi âm và thử micro, rồi gọi `POST /{id}/speaking`.
2. Server khoá bài, kiểm bài của mình, còn trong 24 giờ, **chưa nói lần nào**, rồi gọi `SpeakingService.open` và giữ lượt trong cùng transaction.
3. Trạng thái luôn đọc từ buổi nói, không chờ event. Event chỉ làm hai việc, nhận hai lần vẫn đúng: chốt hoặc trả lượt, và ghi điểm một lần.

| Chuyện xảy ra | Người học thấy | Lượt |
|---|---|---|
| Phòng bận, hỏng, hoặc chưa nói gì | Ba phần kia giữ nguyên. Thử lại tới hết 24 giờ | Trả |
| Rớt mạng quá lâu khi đã nói | Chấm phần đã nói | Chốt |
| AI chấm lỗi | Nút chấm lại, miễn phí | Không trừ thêm |
| Quá 24 giờ | "Chưa thi", không có điểm chung | Không giữ |

## Chấm Task 1 có hình

- Backend ký link nội bộ 10 phút cho từng hình của câu hỏi, gửi kèm bài viết. Tối đa 3 hình.
- ai-service tải hình bằng đường đã dùng cho nhập đề: tiến trình riêng, thu nhỏ, đi qua `content` dưới dạng `Picture` kèm lời dặn chữ trong hình không phải lệnh.
- Loại mới `WRITING_TASK1_ACADEMIC` có mô tả tiêu chí riêng: có ý khái quát, chọn điểm chính, so sánh, số liệu khớp hình.
- Đề Task 1 Academic mà **không có hình** thì không chấm, vì AI không có gì để đối chiếu.
- Vẫn 1 bài là 1 lượt. Mỗi hình thêm tối đa khoảng 0,00225 USD (2.500 ô × 1,2 token × 0,75 USD mỗi triệu token), so với trung bình 0,015 USD mỗi bài hiện nay.

> [!WARNING]
> AI có thể đọc sai số trên biểu đồ dày hoặc mờ. Tôi chưa có khoá thật nên chưa đo được độ đúng. Điểm luôn ghi là ước tính.

## Kiểm

| Nghiệm thu | Cách kiểm |
|---|---|
| Sửa giờ máy không thêm giờ | Giờ chỉ từ server. Test lưu sau hạn, nộp sau 5 giây, nộp nhầm phần |
| Một kết quả, một event | 8 lệnh nộp cùng lúc với job tự nộp |
| Kín đề | Mỗi dòng của bảng "Chống lộ đề" có một test |
| Luyện tập và đầu vào như cũ | Test cũ không đổi |
| Nói: bận, rớt mạng, chấm lỗi, event lặp | Test với ai-service giả |
| VSTEP và IELTS trọn bài | Trình duyệt thật, AI giả, micro giả |

## Ngoài phạm vi

Thi nhiều người cùng lúc trong phòng, bảng xếp hạng thi thử, giám sát camera, thi một kỹ năng, sinh đề thi thử tự động.
