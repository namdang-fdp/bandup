# BAND-22 — Làm bài, chấm Nghe/Đọc và nghe chép

**Đã duyệt · 23/12/2026** · Kaneo BAND-22 · [Kế hoạch triển khai](../plans/2026-12-23-band-22-practice-attempt.md)

BAND-4 và BAND-21 đã xong. BAND-22 đang chặn BAND-23, 25, 26, 27, 28, 29.

## Task này làm gì

Sau BAND-21, đề đã xuất bản được nhưng chưa ai làm được bài. Backend cũ thì cho xem bài làm của người khác, tải lại trang là mất bài, và dùng bảng điểm IELTS Nghe cho mọi đề.

Sau BAND-22:

- Người học chọn phần muốn làm, bắt đầu, và nhận nội dung đề không kèm đáp án.
- Đáp án tự lưu lên server. Đổi máy hay tải lại trang vẫn làm tiếp được.
- Nộp bài thì Nghe và Đọc có điểm ngay, kèm đáp án đúng, giải thích và transcript. Bấm nộp hai lần vẫn chỉ có một kết quả.
- IELTS và VSTEP có cách tính điểm riêng, có mã phiên bản lưu cùng kết quả.
- Nghe chép từng câu trên audio của đề Nghe, lưu tiến độ, tách khỏi điểm thi.

Task này chỉ có API. Chưa có màn hình nào gọi.

## Owner đã chốt (23/12/2026)

| # | Câu hỏi | Đã chốt |
|---|---|---|
| Q1 | Đề đã gỡ (`ARCHIVED`) có cho bắt đầu bài mới không? | **Không.** Ai đang làm dở thì làm tiếp, nộp và xem lại được |
| Q2 | IELTS dùng bảng điểm nào? | **Theo số liệu hiện hành của ielts.org.** Nghe và Đọc Academic có bảng riêng. Không có bảng đầy đủ chính thức, xem phần nguồn ở dưới |
| Q3 | VSTEP quy số câu đúng ra thang 10 thế nào? | **Số câu đúng / tổng × 10, làm tròn tới 0.5, điểm giữa làm tròn lên.** Đã tra và không thấy công thức chính thức. Luôn ghi là ước tính |
| Q4 | Có ghi bậc B1/B2/C1 cho từng kỹ năng không? | **Không.** Theo ULIS: bậc chỉ xét từ trung bình bốn kỹ năng. Task này viết và kiểm công thức, BAND-24 dùng |
| Q5 | Nghe chép có lưu tiến độ không? | **Có.** Thêm một bảng và mảng con `dictation` trong `practice` |
| Q6 | Khi luyện tập, xem đáp án lúc nào? | **Sau khi nộp** |
| Q7 | Viết và Nói khi chưa có AI chấm? | **Viết:** lưu và nộp được, ghi là chưa chấm. **Nói:** chưa cho bắt đầu, chờ BAND-24 |

## Hướng làm

| Phương án | Đánh giá |
|---|---|
| **A. Tạo sẵn một dòng đáp án trống cho mỗi câu khi bắt đầu** (đã chọn) | Lưu chỉ là cập nhật dòng có sẵn. Câu không thuộc bài thì không tìm thấy dòng. Hai lần lưu cùng lúc không tranh nhau tạo dòng. Một đề Nghe + Đọc VSTEP là 75 dòng |
| B. Tạo dòng khi trả lời | Ít dòng hơn. Mỗi lần lưu phải hỏi `content` xem câu có thuộc bài không, và phải xử lý hai lần lưu cùng tạo một dòng |
| C. Giữ bài ở trình duyệt, gửi một lần khi nộp, như bản cũ | Ít API nhất. Tải lại trang là mất bài, đúng lỗi mà [audit](../../audit/frontend.md) yêu cầu sửa |

Chấm Nghe/Đọc chạy ngay trong request nộp bài. Chỉ có vài chục phép so sánh, không cần job nền.

## Ai làm được gì

| Việc | Học viên | Người duyệt | Admin |
|---|---|---|---|
| Làm đề đã xuất bản, nghe chép | ✓ | ✓ | ✓ |
| Xem, lưu, nộp, bỏ bài **của mình** | ✓ | ✓ | ✓ |
| Xem bài làm của người khác | | | |

Bài của người khác trả 404, giống hệt ID không tồn tại. Người đăng làm được đề của chính mình.

## API

Mọi route cần đăng nhập. Ghi dữ liệu cần `Origin` và `X-XSRF-TOKEN` như các route khác.

| Route `/api/v1` | Nội dung |
|---|---|
| `POST /attempts` | Bắt đầu. Gửi `testId`, `sectionIds` và `timeLimitSeconds` nếu muốn tính giờ |
| `GET /attempts` | Lịch sử, mới nhất trước. Lọc `status`, `testId`, `skill`. `page` từ 0, `size` tối đa 100. Có tên đề và điểm |
| `GET /attempts/{id}` | Trạng thái, hạn nộp và đáp án đã lưu, để làm tiếp |
| `GET /attempts/{id}/paper` | Nội dung các phần đã chọn, không có đáp án. URL media sống 1 giờ, gọi lại để lấy URL mới |
| `PUT /attempts/{id}/answers` | Lưu một hoặc nhiều câu. Câu không gửi thì giữ nguyên |
| `POST /attempts/{id}/submit` | Nộp và trả kết quả. Gọi lại trả đúng kết quả cũ |
| `GET /attempts/{id}/result` | Điểm, đáp án đúng, giải thích, transcript |
| `POST /attempts/{id}/abandon` | Bỏ bài đang làm. Bài vẫn nằm trong lịch sử với trạng thái `ABANDONED` |
| `GET /dictations/{testId}` | Các đoạn nghe chép của một đề, kèm tiến độ của tôi |
| `GET /dictations/{testId}/clips/{clipId}` | URL audio, số từ của từng câu và lần chép gần nhất của các câu đã chép |
| `POST /dictations/{testId}/clips/{clipId}/sentences/{index}` | Gửi câu vừa chép, nhận so sánh từng từ và câu đúng |

Một câu trả lời là `{questionId, choices, text, markedForReview}`. Câu chọn dùng `choices`, câu điền và bài Viết dùng `text`. Gửi cả hai rỗng là xoá câu trả lời.

| Mã lỗi | HTTP | Khi nào |
|---|---|---|
| `TEST_NOT_OPEN` | 409 | Bắt đầu bài hoặc nghe chép với đề đã gỡ hay đã có bản mới |
| `SPEAKING_NOT_AVAILABLE` | 409 | Chọn phần Nói |
| `ATTEMPT_CLOSED` | 409 | Lưu, nộp hoặc bỏ bài khi bài không còn mở |
| `ATTEMPT_EXPIRED` | 409 | Lưu sau khi hết giờ |
| `ATTEMPT_NOT_SUBMITTED` | 409 | Xem kết quả khi chưa nộp |

Nộp lại một bài đã nộp không phải lỗi: trả 200 kèm kết quả cũ. Phần không thuộc đề, trùng hoặc danh sách rỗng nhận 400.

## Bắt đầu, lưu và nộp

```mermaid
stateDiagram-v2
    [*] --> IN_PROGRESS: bắt đầu
    IN_PROGRESS --> IN_PROGRESS: lưu
    IN_PROGRESS --> ABANDONED: bỏ bài
    IN_PROGRESS --> GRADED: nộp Nghe, Đọc
    IN_PROGRESS --> SUBMITTED: nộp có Viết
    SUBMITTED --> GRADED: BAND-24
```

- Bài làm luôn trỏ tới ID của đúng phiên bản đề. Đề đã xuất bản không sửa được, nên nộp và xem lại sau khi có bản mới vẫn dùng đề cũ và khoá chấm cũ.
- Lưu, nộp và bỏ bài đều khoá dòng `attempt` trước. Lần lưu tới sau khi nộp nhận `ATTEMPT_CLOSED`, không lọt vào bài đã chấm.
- Đồng hồ do server giữ. `deadlineAt` bằng lúc bắt đầu cộng giới hạn. Lưu được thêm 30 giây sau hạn để bù mạng chậm.
- Hết giờ thì vẫn nộp được, server chấm những gì đã lưu và ghi giờ nộp là lúc hết hạn. Trình duyệt tự nộp khi chạm hạn. Nếu người học đã đóng tab thì bài chờ ở `IN_PROGRESS`, mở lại rồi nộp.
- Bản cũ tự xoá bài dở sau 5 giờ. Bản mới không xoá, vì mục đích của tự lưu là quay lại làm tiếp.
- Mọi bài tạo ở đây có `mode` là `PRACTICE`. Phòng thi thử (`MOCK_EXAM`) chưa có task trên Kaneo.

Giới hạn cho người lạ: mỗi người bắt đầu tối đa 20 bài mỗi phút và 100 bài mỗi ngày. Mỗi lần lưu tối đa 100 câu, mỗi `text` tối đa 20.000 ký tự. Không ghi log nội dung trả lời.

## Chấm điểm

### Đúng hay sai

| Dạng câu | Quy tắc |
|---|---|
| Chọn một, nối, True/False | Đúng khi chọn đúng một đáp án và trùng khoá |
| Chọn nhiều (`MULTI_RESPONSE`) | Mỗi đáp án đúng được 1 điểm. Chọn nhiều hơn số cho phép thì 0 điểm |
| Điền, trả lời ngắn | Trùng một trong các cách viết được chấp nhận, sau khi chuẩn hoá |
| Viết | Không chấm ở đây |

Câu bỏ trống tính là sai. Chuẩn hoá chữ giữ theo bản cũ: không phân biệt hoa thường, bỏ dấu câu, gộp khoảng trắng. Giờ viết `10:30` và `10.30` vẫn khớp nhau. Tôi sửa ba chỗ bản cũ sai: `3.5` không còn khớp với `35`, `café` khớp với `cafe`, và câu trả lời chỉ có dấu câu không còn khớp với gì cả.

### Quy ra điểm

`ScoringPolicy` có hai bản, mã `IELTS_V1` và `VSTEP_V1`. Đổi công thức sau này là thêm mã mới, kết quả cũ giữ nguyên.

- Mỗi phần có một dòng điểm thô, ví dụ 5/12.
- Mỗi kỹ năng có một dòng. Điểm quy đổi chỉ có khi làm **đủ các phần** của kỹ năng đó trong đề `SKILL` hoặc `FULL`. Luyện lẻ thì chỉ có điểm thô, đúng như design History.
- Mọi điểm quy đổi đều có `is_estimate = true`.

| IELTS | 9 | 8.5 | 8 | 7.5 | 7 | 6.5 | 6 | 5.5 | 5 | 4.5 | 4 | 3.5 | 3 | 2.5 | 2 | 1 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Nghe, từ số câu | 39 | 37 | 35 | 32 | 30 | 26 | 23 | 18 | 16 | 13 | 10 | 7 | 5 | 3 | 1 | 0 |
| Đọc Academic, từ số câu | 39 | 37 | 35 | 33 | 30 | 27 | 23 | 19 | 15 | 13 | 10 | 8 | 6 | 4 | 1 | 0 |

VSTEP: 19/35 câu Nghe là 5.43, thành 5.5. 17/40 câu Đọc là 4.25, thành 4.5. Bậc theo điểm trung bình: dưới 4.0 không xét, từ 4.0 là B1, từ 6.0 là B2, từ 8.5 là C1.

> [!NOTE]
> **Nguồn của các con số.**
> - [ielts.org](https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail) chỉ công bố mốc trung bình cho band 5, 6, 7, 8: Nghe 16, 23, 30, 35 và Đọc Academic 15, 23, 30, 35. Trang này ghi mốc thay đổi nhẹ theo từng đề. Hai bảng trên khớp đủ tám mốc.
> - Các mốc còn lại lấy từ backend cũ (Nghe) và bảng của bên thứ ba (Đọc): [ieltstutors.org](https://ieltstutors.org/reading-band-scores/) và [allthingsielts.com](https://allthingsielts.com/ielts-reading/band-score-conversion.php) giống nhau từ band 3.5 tới 9, band 3 và 2.5 chỉ có ở trang sau. Dưới 4 câu đúng thì giữ như bản cũ, trừ band 2.5 bắt đầu từ 4 câu.
> - Đọc ngày 23/12/2026. Tôi không thấy thông báo nào đổi thang band hay cách quy đổi trong trang tin đầu của ielts.org.
> - [Trang điểm của ULIS](https://vstep.vnu.edu.vn/scores-levels/) và [bảng quy đổi](https://vstep.vnu.edu.vn/bang-quy-doi-diem/) chỉ quy điểm trung bình ra bậc. Tài liệu của Đại học Ngoại ngữ Đà Nẵng ghi mỗi kỹ năng thang 10, trung bình làm tròn tới 0.5. Chưa nơi nào nói cách ra thang 10 từ số câu đúng. Bản gốc QĐ 729/QĐ-BGDĐT tôi không tải được nên chưa đối chiếu. Công thức ở Q3 lấy từ [thiết kế v2](2026-12-19-bandup-v2-vstep-design.md).

IELTS General Training cần bảng khác. Đề hiện không ghi loại Academic hay General, và BAND-20 đã để General ngoài phạm vi.

## Nghe chép

- Dùng audio và transcript có sẵn của đề Nghe đang xuất bản, cả VSTEP và IELTS. Không ảnh hưởng điểm thi, không tạo bài làm.
- Một **đoạn** (`clip`) là một phần Nghe có audio, hoặc từng nhóm câu nếu audio gắn ở nhóm. Đoạn thiếu transcript không xuất hiện, vì luật xuất bản không bắt buộc có transcript.
- Server tách transcript thành câu và bỏ nhãn người nói như `Man:`. Trước khi chép, người học chỉ biết câu có bao nhiêu từ.
- Kết quả từng từ là `CORRECT`, `WRONG` (kèm từ đúng), `MISSING` hoặc `EXTRA`. Gửi câu rỗng để xem đáp án cả câu.
- Mỗi câu giữ lần chép gần nhất.

> [!IMPORTANT]
> Design có nút nghe từng câu. Dữ liệu đề hiện **không có mốc thời gian của từng câu** trong audio, nên API chỉ trả audio cả đoạn như bản cũ. Muốn có nút đó thì cần task riêng để lấy mốc thời gian, ví dụ bằng Azure Speech.

Người đang làm dở một đề vẫn mở được nghe chép của đề đó và đọc được transcript từng câu. Tôi chấp nhận ở chế độ luyện tập. Phòng thi thử sẽ phải chặn.

## Ranh giới

| Nơi | Giữ gì |
|---|---|
| `content.api` | `ContentApi`: cấu trúc đề, nội dung không đáp án, khoá chấm, tên đề, đoạn nghe. Đây là API liên module đầu tiên của `content` |
| `practice.attempt` | Bài làm, phần, đáp án, trạng thái, hạn giờ |
| `practice.scoring` | So đáp án, `ScoringPolicy`, bảng `score_result` |
| `practice.dictation` | Mảng con mới. Tách câu, so từ, tiến độ |

- Khoá chấm chỉ ra khỏi `content` qua `ContentApi.key()`. Response cho người học trước khi nộp là kiểu riêng, không có trường đáp án.
- Nộp bài phát `AttemptSubmittedEvent` một lần, trong cùng transaction. Hiện chưa ai nghe. BAND-26 và BAND-27 dùng nó. Bài nộp trước khi hai task đó chạy phải được tính bù từ bảng.
- `PracticeApi` để BAND-26 thêm, vì giờ chưa có nơi gọi.

## Tắt AI

Task này không có dòng code nào gọi AI hay kiểm gói. Nộp bài Viết không tạo `ai_grading`, không tạo job. Bài dừng ở `SUBMITTED` và kết quả ghi kỹ năng Viết là chưa chấm. BAND-23 làm gói, BAND-24 mới bật chấm.

## Dữ liệu

`practice/V2` (điểm và index) và `practice/V3` (nghe chép):

- `score_result.scaled_score` và `scale` cho phép trống, vì luyện lẻ chỉ có điểm thô. CHECK buộc hai cột cùng có hoặc cùng trống, và luôn có ít nhất điểm thô hoặc điểm quy đổi.
- Index `attempt (user_id)` cho màn lịch sử.
- Bảng `dictation_sentence`: người học, đề, đoạn, thứ tự câu, câu đã chép, số từ đúng, tổng số từ. Duy nhất theo người, đoạn và câu.

Tổng số bảng từ 63 thành 64.

## Đối chiếu API cũ (ADR-012)

| Endpoint cũ | Xử lý |
|---|---|
| `POST /attempts/{testId}`, `POST /attempt-sections/{attemptId}/section/{sectionId}` | Gộp vào `POST /api/v1/attempts` |
| `GET /attempts/by-user/{userId}` và hai biến thể `by-test`, `by-status` | Thay bằng `GET /attempts`. Bỏ `userId` trên URL vì ai cũng xem được bài người khác |
| `GET /attempts/{id}`, 4 route `GET` và `PATCH` của `attempt-sections` | Thay bằng `GET /attempts/{id}`. Client không tự đổi trạng thái phần |
| `PUT /attempts/{id}` | **Loại.** Client sửa được trạng thái và điểm |
| `DELETE /attempts/{id}`, `DELETE /attempt-sections/{id}` | Thay bằng `abandon` |
| `POST /answers/ielts/test/{attemptId}` | Thay bằng lưu rồi `submit` |
| `POST /answers/writing/.../save`, `DELETE /answers/{attemptSectionId}/{questionId}` | Thay bằng `PUT /attempts/{id}/answers` |
| `GET /answers/attempts/{attemptId}/answers`, `GET /attempts/{attemptId}/detail` | Gộp vào `GET /attempts/{id}/result` |
| `POST /answers/speaking/.../upload-url`, `.../save` | **Loại.** BAND-24 làm phiên nói trực tiếp |
| Job xoá bài dở sau 5 giờ | **Loại** |
| Nghe chép: so câu ở trình duyệt, tạo đề riêng ở trang admin | So ở server. Dùng đề Nghe, không có đề nghe chép riêng |

## Ngoài phạm vi

| Việc | Để ở đâu |
|---|---|
| Màn hình làm bài, kết quả, lịch sử, nghe chép | Chưa có task Kaneo |
| Phòng thi thử: khoá giờ từng phần, audio phát một lần | Chưa có task Kaneo |
| Chấm Viết, Nói và điểm tổng bốn kỹ năng | BAND-24 |
| Sự kiện hành vi, độ chắc chắn, tiến độ | BAND-26 |
| Danh sách nghe chép gộp nhiều đề, "Từ hay nghe sót" | Cùng màn hình nghe chép |

## Nghiệm thu

| Tiêu chí Kaneo | Bằng chứng tự động |
|---|---|
| Nộp lặp | Nộp lại sau khi xong và 8 request nộp cùng lúc: cùng một kết quả, một bộ dòng điểm, một event. Lưu và nộp cùng lúc 20 vòng: điểm luôn khớp đáp án đang lưu |
| Sai chủ | Người học khác, người duyệt và admin gọi cả 6 route theo ID đều nhận 404 giống hệt ID lạ. Danh sách không có bài người khác |
| Hồi quy IELTS | Bảng Nghe khớp bản cũ ở mọi điểm 0–40. Bảng Đọc khớp bốn mốc của ielts.org. Các cặp đáp án chuẩn hoá của bản cũ cho cùng kết quả, trừ ba chỗ sửa ghi ở trên |
| Biên VSTEP | Trung bình 3.74, 3.75, 5.74, 5.75, 8.24, 8.25 ra đúng điểm và bậc. Mọi số câu đúng 0–35 và 0–40 ra bội của 0.5 |
| Audio nghe chép | Tải được audio qua URL ký. Transcript không có trong response trước khi chép. Từ đúng, sai, thiếu, thừa được phân loại đúng |
| Đề sửa sau nộp | Xuất bản phiên bản mới đổi khoá chấm: bài đã nộp giữ điểm và đáp án cũ, bài đang làm dở nộp vẫn chấm theo bản cũ |
| Tắt AI | Nộp bài Viết: không có dòng `ai_grading`, không có job mới trong `jobrunr_jobs`, trạng thái `SUBMITTED` |
| Không lộ đáp án | Cài chuỗi đánh dấu vào mọi trường bí mật: không có trong response nào trước khi nộp. Có trong kết quả sau khi nộp |

## Rủi ro

- **Điểm là ước tính.** Màn hình phải ghi rõ chữ "ước tính", nhất là VSTEP vì không có nguồn chính thức.
- **Nghe chép phụ thuộc transcript.** Đề thiếu transcript thì không có nghe chép. BAND-49 nên nhắc người soạn.
- **Tách câu tự động có thể sai** ở chữ viết tắt. Đổi cách tách sau này làm lệch thứ tự câu đã lưu, khi đó phải xoá tiến độ cũ.
- **BAND-49 chạy song song** và cũng sửa OpenAPI. Nhánh merge sau sinh lại file.
