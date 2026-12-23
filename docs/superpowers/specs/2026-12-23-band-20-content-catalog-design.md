# BAND-20 — Ngân hàng đề và adapter hai kỳ thi

**Đã duyệt · 23/12/2026** · Kaneo BAND-20 · [Kế hoạch triển khai](../plans/2026-12-23-band-20-content-catalog.md)

BAND-15 và BAND-19 đã Done. BAND-20 đang chặn BAND-21.

## Task này làm gì

DB đã có bảng cho đề thi nhưng backend mới chưa có code nào dùng. Backend cũ gửi cả đáp án xuống trình duyệt, ai cũng sửa được đề, và chỉ biết IELTS. Sau BAND-20:

- Người duyệt đề tạo và sửa được bản nháp cho IELTS và VSTEP, kèm audio và ảnh.
- Mỗi kỳ thi có bộ luật riêng. Đề VSTEP thiếu phần, sai số câu hoặc sai dạng câu thì không xuất bản được, và báo rõ sai ở đâu.
- Đề đã xuất bản không sửa được nữa. Muốn sửa thì tạo phiên bản mới từ nó.
- Người học xem được danh sách và thông tin đề đã xuất bản. Nội dung đề đã sẵn sàng cho BAND-22 giao khi bắt đầu làm bài, không kèm đáp án, transcript hay lời giải.

Không có giao diện trong task này. Frontend cũ vẫn gọi API cũ.

## Cần owner quyết

Owner đã chốt cả 8 câu. Plan viết theo các lựa chọn này.

| # | Câu hỏi | Đề xuất | Nếu chọn khác |
|---|---|---|---|
| Q1 | Ai làm nút xuất bản? Nghiệm thu ở đây cần đề đã xuất bản, còn quy trình duyệt thuộc BAND-21 | **Đã chốt 23/12:** BAND-20 làm thao tác `publish` ở tầng service, có kiểm luật và khoá. BAND-21 thêm route, bước chờ duyệt và lịch sử | |
| Q2 | Người học lấy nội dung đề từ đâu? | **Đã chốt 23/12:** chỉ lấy được sau khi bấm bắt đầu làm bài. Trước đó chỉ thấy thông tin đề. BAND-20 làm `paper()` ở tầng service và kiểm không lộ đáp án, BAND-22 mở route gắn với bài làm | |
| Q3 | Bảo vệ đề đã xuất bản ở tầng nào? | **Đã chốt 23/12:** Ở service, có khoá dòng. Luật kiến trúc đã cấm phần khác ghi thẳng vào bảng | |
| Q4 | Khi xuất bản phiên bản mới, bản cũ ra sao? | **Đã chốt 23/12:** bản cũ tự chuyển `ARCHIVED`: biến khỏi danh sách nhưng vẫn mở được theo ID, để ai đang làm dở không bị mất đề | |
| Q5 | Kiểm số câu chặt đến đâu? | **Đã chốt 23/12:** Chặt với đề đủ kỹ năng (`SKILL`, `FULL`). Bài luyện một phần (`PART`) thì số câu tự do | |
| Q6 | Lưu chữ trong đề thế nào? Bản cũ lưu HTML và hiện thẳng, có lỗ hổng XSS | **Đã chốt 23/12:** Markdown. Giữ được bảng, chữ đậm, danh sách. Giao diện sau này phải tắt HTML khi hiển thị | |
| Q7 | BAND-37 ghi rate limit phải xong trước API xin tải file ở đây | **Đã chốt 23/12:** làm rate limit cho API này luôn trong BAND-20, dùng [Bucket4j](https://github.com/bucket4j/bucket4j), không tự viết thuật toán. BAND-37 áp dụng tiếp cho các API còn lại | |
| Q8 | [ADR-004](../../adr/004-exams.md) còn Proposed | **Đã chốt 23/12:** duyệt phần đề thi: adapter, kiểm khi xuất bản, phiên bản, giấu đáp án. Phần tính điểm để BAND-22 | |

## Hướng làm

| Phương án | Đánh giá |
|---|---|
| **A. Lưu nguyên cây đề trong một lần gọi** (đề xuất) | Một transaction, không có đề lưu dở nửa chừng. AI sinh đề và nhập đề ở BAND-21 dùng lại đúng cách này. Đổi lại mỗi lần sửa phải gửi cả đề |
| B. API riêng cho đề, phần, nhóm câu, câu hỏi như bản cũ | Gói tin nhỏ. Hơn 15 route, lưu dở được, và mỗi route đều phải tự kiểm đề đã xuất bản chưa |
| C. Lưu cả đề thành một cục JSON | Ít code nhất, nhưng bỏ thiết kế 4 bảng đã duyệt, và `question_flag` không trỏ được tới câu hỏi |

Bản nháp được phép dở dang. Luật kỳ thi chỉ **chặn** lúc xuất bản, còn khi xem hoặc lưu nháp thì trả danh sách lỗi để người soạn biết còn thiếu gì.

## API

| Route | Quyền | Nội dung |
|---|---|---|
| `GET /api/v1/tests` | Đăng nhập | Đề đã xuất bản, mới nhất trước. Lọc `examCode`, `kind`, `skill`, `title`. `page` từ 0, `size` tối đa 100 |
| `GET /api/v1/tests/{id}` | Đăng nhập | Thông tin đề và các phần: kỹ năng, mã phần, thời lượng, số câu |
| `POST /api/v1/admin/tests/uploads` | `content:review` | Form ký để tải audio hoặc ảnh lên |
| `POST /api/v1/admin/tests` | `content:review` | Tạo bản nháp |
| `GET /api/v1/admin/tests/{id}` | `content:review` | Đủ cả đáp án, trạng thái và `problems` |
| `PUT /api/v1/admin/tests/{id}` | `content:review` | Thay toàn bộ bản nháp |
| `POST /api/v1/admin/tests/{id}/revisions` | `content:review` | Tạo bản nháp mới từ đề đã xuất bản |

Không có route nào trả nội dung đề cho người học. BAND-22 gọi `paper()` sau khi kiểm bài làm thuộc về người gọi, cho cả luyện tập và thi thử. Thi thử chỉ giao phần đang làm. URL đọc media có hạn 1 giờ.

Mọi người có quyền duyệt sửa được mọi bản nháp. Người học hỏi tới bản nháp thì nhận 404, giống hệt khi ID không tồn tại.

| Mã lỗi | HTTP | Khi nào |
|---|---|---|
| `TEST_NOT_EDITABLE` | 409 | Sửa đề không còn là nháp, tạo phiên bản từ đề chưa xuất bản |
| `TEST_OUTDATED` | 409 | Xuất bản phiên bản mới khi bản gốc đã bị thay |
| `TEST_INVALID` | 422 | Xuất bản đề sai luật. `details.problems` gồm `path` và `code`. Thiếu phần nào thì `path` là mã phần đó |
| `RATE_LIMITED` | 429 | Xin tải file quá nhanh. `details.retryAfterSeconds` là số giây phải chờ |

### Ví dụ một phần trong đề

```json
{
  "partCode": "LISTENING_PART_2",
  "groups": [{
    "questionType": "MCQ_SINGLE",
    "content": {"transcript": "A: … B: …"},
    "media": [{"kind": "AUDIO", "uploadKey": "tmp/content-audio/…"}],
    "questions": [{
      "number": 9,
      "prompt": {"text": "Where is the hotel?", "options": [{"key": "A", "text": "Downtown"}]},
      "answers": ["A"],
      "explanation": {"vi": "…", "en": "…"}
    }]
  }]
}
```

Client không gửi thứ tự, kỹ năng và điểm. Server lấy thứ tự theo vị trí trong mảng, kỹ năng theo mã phần, điểm theo dạng câu.

## Nội dung và chỗ dễ lộ đáp án

Cột JSON trong DB được ánh xạ sang record cố định, không dùng `Map` tự do như bản cũ:

| Nơi | Người học thấy | Chỉ người duyệt thấy |
|---|---|---|
| Đề | `title`, `description`, `kind`, `durationSeconds` | `sourceRef`, `createdBy`, `status` |
| Phần | `title`, `instructions`, `content.passage` | `content.transcript` |
| Nhóm câu | `instructions`, `content.text`, `content.options` | `content.transcript` |
| Câu hỏi | `number`, `prompt.text`, `prompt.options`, `points` | `answers`, `explanation` |
| Media | `id`, `kind`, `mimeType`, `url` | `object_key` không trả thành trường riêng, chỉ nằm trong URL ký |

Response cho người học là kiểu riêng, không có trường đáp án. Thêm trường mới vào DB thì mặc định không lọt ra.

`points` lộ một điều vô hại: câu chọn nhiều đáp án có mấy đáp án đúng, vốn đã ghi trong đề ("Choose TWO").

## Luật từng kỳ thi

`ExamPolicy` trong `content.catalog.policy` có hai bản cài đặt. `kind` quyết định cần những phần nào: `FULL` đủ bốn kỹ năng, `SKILL` đủ các phần của một kỹ năng, `PART` đúng một phần.

### VSTEP

| Mã phần | Số câu | Dạng câu |
|---|---|---|
| `LISTENING_PART_1`, `_2`, `_3` | 8, 12, 15 | `MCQ_SINGLE`, 4 lựa chọn |
| `READING_PASSAGE_1` đến `_4` | 10 mỗi bài | `MCQ_SINGLE`, 4 lựa chọn |
| `WRITING_TASK_1`, `_2` | 1, 1 | `WRITING_LETTER`, `WRITING_ESSAY` |
| `SPEAKING_PART_1` | 3 đến 6, trong 2 nhóm chủ đề | `SPEAKING_INTERACTION` |
| `SPEAKING_PART_2` | 1, có 3 giải pháp | `SPEAKING_SOLUTION` |
| `SPEAKING_PART_3` | Từ 1 | `SPEAKING_TOPIC` |

> [!NOTE]
> Thiết kế v2 yêu cầu xác minh số câu phần Nghe. [Trang định dạng](https://vstep.vnu.edu.vn/test-format/) và [PDF của ULIS](http://vstep.vn/files/uploads/2020/12/Dinh-dang-VSTEP.3-5.pdf) chỉ ghi tổng 35 câu, 3 phần. Cách chia 8/12/15 lấy từ [đề mẫu do ĐH Cần Thơ đăng](https://cfla.ctu.edu.vn/documents/20181/23252/%C4%90%E1%BB%81+thi+m%E1%BA%ABu/7690ef96-42ec-42cb-9688-f4d8f7b785ed) (câu 1–8, 9–20, 21–35). Đề mẫu trên trang ULIS không cho tải nên chưa đối chiếu được. Owner mở xem giúp là chốt được hẳn.

### IELTS

| Mã phần | Số câu | Dạng câu |
|---|---|---|
| `LISTENING_PART_1` đến `_4` | 10 mỗi phần | Trắc nghiệm, nối, điền, gắn nhãn, trả lời ngắn |
| `READING_PASSAGE_1` đến `_3` | Tổng 40 | Như trên, thêm True/False/Not Given, Yes/No/Not Given và nối tiêu đề |
| `WRITING_TASK_1`, `_2` | 1, 1 | `WRITING_TASK1_ACADEMIC` hoặc `_GENERAL`, `WRITING_TASK2` |
| `SPEAKING_PART_1`, `_2`, `_3` | Từ 1, đúng 1, từ 1 | `SPEAKING_PART1`, `_PART2`, `_PART3` |

Giữ nguyên tên 18 dạng câu của backend cũ. Nhãn của công cụ crawl gộp về đó: Table, Form và Note Completion thành `COMPLETION`, Map/Plan Labeling thành `DIAGRAM_LABELING`, Matching thành `MATCHING_FEATURES`.

### Luật chung khi xuất bản

- Đề có `durationSeconds`. Mã phần hợp lệ, không trùng, đúng thứ tự, đủ theo `kind`. Số câu tính theo số thứ tự chiếm chỗ.
- Số thứ tự câu tăng liên tục trong một kỹ năng, bắt đầu từ 1. Với `PART` thì bắt đầu từ số bất kỳ.
- Câu một đáp án có đúng một đáp án nằm trong các lựa chọn. `MULTI_RESPONSE` có từ hai, chiếm từng ấy số thứ tự và từng ấy điểm (câu 21–22 là một dòng, 2 điểm). Câu điền có từ một cách viết được chấp nhận.
- Câu nối lấy lựa chọn ở nhóm. True/False và Yes/No có sẵn lựa chọn.
- Viết, Nói không có đáp án. Điểm Viết là 1 cho Task 1 và 2 cho Task 2, đúng tỉ lệ 1/3 và 2/3 của VSTEP. Điểm Nói là 0 vì chấm theo rubric ở BAND-24.
- Phần Nghe có audio ở phần, hoặc ở mọi nhóm câu. Bài Đọc có đoạn văn. `DIAGRAM_LABELING` có ảnh ở nhóm.

Không kiểm số từ bài đọc: PDF ULIS ghi 1.900–2.050, trang tiếng Anh ghi 1.900–2.500.

## Vòng đời và phiên bản

```mermaid
stateDiagram-v2
    [*] --> DRAFT
    DRAFT --> DRAFT: sửa
    DRAFT --> IN_REVIEW: BAND-21
    DRAFT --> PUBLISHED: publish
    IN_REVIEW --> PUBLISHED: publish
    PUBLISHED --> ARCHIVED: có bản mới
```

- Sửa và xuất bản đều khoá dòng `content.test` rồi mới kiểm trạng thái. Hai thao tác cùng lúc thì một bên phải chờ, không thể sửa lọt vào đề vừa xuất bản.
- Phiên bản mới chép toàn bộ cây, có ID mới, và trỏ về bản gốc qua `derived_from_test_id`.
- Hai bản nháp cùng xuất phát từ một đề: bản xuất bản sau nhận `TEST_OUTDATED`, để danh sách không có hai bản song song.
- Mỗi lần lưu nháp, các phần và câu được ghi lại với ID mới. Bài làm chỉ trỏ tới đề đã xuất bản nên không ảnh hưởng.

## Media

- Audio: MP3, M4A, tối đa 50 MB. Ảnh: PNG, JPEG, WebP, tối đa 5 MB.
- Lưu nháp gửi `uploadKey` cho file mới, hoặc `id` của media đang có trong chính đề đó. `id` của đề khác bị từ chối 400.
- `promote` chạy ngoài transaction và kiểm người tải là người đang lưu. Ghi DB lỗi thì xoá file vừa chép.
- Phiên bản mới dùng chung file với bản gốc. Sau commit, file bị gỡ chỉ bị xoá khi không còn dòng `media_asset` nào trỏ tới.
- URL đọc chỉ được cấp sau khi đã kiểm quyền xem đề. Hết 1 giờ thì gọi lại API để lấy URL mới.

Việc này trả nốt phần BAND-15 để lại (Q8): "sai chủ" và "DB chỉ lưu tham chiếu ổn định" được kiểm trên bảng thật.

## Giới hạn số lần xin tải file

- Mỗi người: 20 lần mỗi phút và 100 lần mỗi ngày. Một đề đủ bốn kỹ năng cần khoảng 10 file.
- Dùng `bucket4j_jdk17-core` và `bucket4j_jdk17-caffeine` 8.23.0. Không dùng Spring Boot starter của bên thứ ba, vì chỉ có một API cần giới hạn.
- Bộ đếm nằm trong bộ nhớ của backend, giống rate limit của auth, và tự xoá khi đã đầy lại. Backend chỉ chạy một bản nên đếm đúng. Khởi động lại thì đếm từ đầu. Chạy nhiều bản thì chuyển sang Redis bằng module Bucket4j tương ứng.
- Kiểm quyền trước, đếm sau: người không có quyền nhận 403.
- Giới hạn theo IP, nhóm API và các API khác vẫn thuộc BAND-37.

## Dữ liệu

Không có migration. V1 đủ dùng, vẫn là 63 bảng. `difficulty` và `duration_ms` để trống vì chưa có nơi dùng.

## Đối chiếu API cũ (ADR-012)

| Endpoint cũ | Xử lý |
|---|---|
| `GET /tests`, `/sorted`, `/by-skill`, `/search` | Gộp vào `GET /api/v1/tests` |
| `GET /tests/{id}`, `GET /sections/*` | Thay bằng `/tests/{id}`, nội dung qua route bài làm của BAND-22 |
| `GET /sections/{id}/questions`, `GET /questions/{id}` | Thay bằng route bài làm của BAND-22. Bỏ việc trả đáp án |
| `POST`, `PUT`, `DELETE` của section và question, `POST`, `PUT /tests` | Thay bằng lưu cả cây ở `/admin/tests` |
| `POST /media/presign`, `POST /media`, `/media/media/bulk-save` | Thay bằng `/admin/tests/uploads` và `uploadKey` khi lưu |
| `GET /media/signed-url?key=` | Bỏ. Ai có key là đọc được file |
| `DELETE /tests/{id}`, `/tests/{userId}/by-status` | Hoãn sang BAND-21, cùng quy trình quản trị |
| `POST /tests/{id}/increase-view`, `numberOfPeople` | Bỏ. Số lượt làm sẽ tính từ bài làm thật |
| `/admin/craw-tests/*` | BAND-21 quyết. Không crawl lại |

## Ngoài phạm vi

- Danh sách nháp, xoá nháp, chờ duyệt, từ chối, cờ lỗi câu hỏi, nhập đề: BAND-21.
- Hai người cùng sửa một bản nháp: người lưu sau ghi đè. BAND-21 xử lý khi có màn hình soạn.
- `ContentApi` cho practice, gồm khoá chấm nội bộ: BAND-22 thêm, vì giờ chưa có nơi gọi. Định dạng đáp án thì chốt ở đây.
- IELTS Reading General Training: bảng quy điểm khác Academic, mà bản cũ cũng chưa có.
- Nhập đề mẫu ULIS và đề thật.

## Nghiệm thu

| Tiêu chí Kaneo | Bằng chứng tự động |
|---|---|
| Fixture hợp lệ cả hai kỳ thi | Đề `FULL` và `SKILL` của VSTEP, IELTS tự soạn: lưu qua API, `problems` rỗng, xuất bản được |
| Từ chối part sai | Phần của kỳ thi khác, phần lạ, thiếu, trùng, sai thứ tự: đúng `code` và `path`, trạng thái vẫn là nháp |
| Đề xuất bản bất biến | Sửa sau xuất bản nhận 409 và DB không đổi. Sửa và xuất bản cùng lúc không trộn lẫn |
| API học viên không lộ đáp án | Cài chuỗi đánh dấu vào mọi trường bí mật, tìm trong JSON của hai route và của `paper()`: không có |
| Media từ BAND-15 | Người khác dùng `uploadKey` nhận 403. `object_key` trong DB chỉ có dạng `media/<purpose>/<uuid>` |
| Rate limit | Lần thứ 21 trong một phút nhận 429 kèm số giây chờ. Người khác không bị ảnh hưởng. Gọi đồng thời không vượt ngưỡng |
| Phân quyền | Mỗi route đủ ba ca: chưa đăng nhập 401, thiếu quyền 403, đúng quyền 2xx |

Fixture dùng chữ tự đặt, không chép từ đề mẫu, sách hay dữ liệu crawl.

## Rủi ro

- **MinIO trên VPS chưa từng được backend gọi thật.** Sau khi deploy phải tải thử một file qua host media thật. Test tự động không thay được bước này.
- **Thiếu cấu hình MinIO** thì `paper()` của đề có media báo lỗi 503. Đề không có media vẫn chạy.
- **`ARCHIVED` vẫn mở được bằng ID**, nên chưa dùng để gỡ khẩn một đề vi phạm bản quyền. Cần xem lại trước khi mở public.
