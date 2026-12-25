# Epic Nguồn đề: spec chung (BAND-54, 55, 56, 57, 59, 60)

**Chờ owner duyệt · 25/12/2026** · [Giao việc](../plans/2026-12-25-epic-exam-sources.md) · Trạng thái task nằm ở Kaneo

Mục tiêu: kho đề đầy lên mà không phải gõ tay. Người dùng đưa file hoặc nhờ AI sinh, sửa, gửi duyệt, biết kết quả. Người học báo được câu sai.

Không làm: thi thử, phòng nói, thống kê tự gắn cờ (BAND-58), gói và thanh toán, sinh bộ chủ đề, tự xuất bản, tự chấm lại bài cũ.

## Cần owner quyết

| # | Câu hỏi | Đề xuất | Vì sao, và nếu chọn khác |
|---|---|---|---|
| Q1 | Ai được nhập file, ai được sinh đề? | **Nhập file: mọi tài khoản, theo lượt của gói. Sinh đề: chỉ người duyệt và admin, không tính vào gói** | Sinh đề là chi phí làm kho đề chung, khó kiểm hơn, nên giới hạn theo vai trò |
| Q2 | Bao nhiêu lượt? | **Nhập mỗi tháng: `FREE` 1, `PRO_LITE` 2, `PRO` 4, `PRO_MAX` 6, `PRO_LIFETIME` 30. Mọi tài khoản miễn phí cộng lại tối đa 3 lượt mỗi ngày. Sinh: 10 lần mỗi người mỗi ngày.** Mỗi lượt là một đề, tối đa 30 trang, 20 MB | Đi qua `BillingApi` như chấm Viết, đúng thiết kế v2 E0.3. Có sẵn giữ và trả lượt, chặn một người lập nhiều tài khoản (mỗi tài khoản Google một lần), trần ngày cho nhóm miễn phí. Epic BAND-62 phải thêm mã `AI_TEST_IMPORT`: một migration, một hằng số, một dòng cấu hình, và hiện lượt này ở trang gói. Nhập hết lượt tốn khoảng 8.000 đến 23.000đ mỗi tháng, xấu nhất gấp đôi, trên phần còn lại khoảng 40.000đ của mỗi gói |
| Q3 | Trần chi phí chung mỗi ngày | **2 USD mỗi ngày (giờ Việt Nam) cho nhập và sinh cộng lại.** Chạm trần thì không nhận việc mới, việc đang chạy làm nốt. Chấm Viết không tính vào | Đây là cầu chì, bình thường không chạm: người dùng đã bị chặn theo lượt ở Q2. Xấu nhất khoảng 60 USD mỗi tháng. Có thể vượt một chút bằng chi phí các việc đang chạy, mỗi việc khoảng 0,3 USD |
| Q4 | Đề từ sách, khi web mở công khai | **Đề nguồn "Sách" không xuất bản công khai. Thêm chế độ riêng tư: người đăng và tối đa 5 người có mã mời làm được, không cần duyệt, không cộng XP và giải đấu** | Thiết kế v2 ghi đề sách chỉ dùng riêng, còn BAND-21 Q9 (23/12) chốt code không chặn. Cần mã mời vì người nhập đã thấy hết đáp án, người còn lại mới là người làm đề đó. Không cộng XP vì ai cũng tự tạo được đề dễ để cày điểm. Việc này **ngoài sáu task**, tốn thêm khoảng một task. Phương án khác: **(a)** giữ Q9, không tốn việc, đề sách có thể ra công khai; **(b)** chỉ chặn, khi đó nhập sách xong không ai làm được. Nguồn do người đăng tự khai, nên chặn chỉ có tác dụng với người khai đúng |
| Q5 | Đề mẫu cho AI sinh đề | **Chỉ dùng luật cấu trúc và ví dụ tự viết trong repo.** Không đưa đề sách hay đề người khác vào prompt | Thiết kế v2 định dùng đề ULIS và sách làm mẫu. Muốn vậy thì bạn xác nhận quyền dùng. Đưa đề thật vào thì độ khó sát hơn, nhưng AI dễ chép lại câu của đề đó |
| Q6 | Sửa đáp án sau khi có người làm bài: chấm lại không? | **Không.** Sửa bằng phiên bản mới, bài cũ giữ nguyên điểm | Đúng luật "đề đã xuất bản không đổi" của BAND-20. Chấm lại kéo theo tiến độ, XP, giải đấu |
| Q7 | Được gọi AI thật để đo không? | **Được, tối đa 10 USD cho cả epic.** Chạy bằng tay, khoá trong `.env` máy | BAND-56 và 57 đòi ghi tỉ lệ tách đúng và tỉ lệ đề lỗi. Không đo thì PR ghi "chưa đo". Bạn cũng cần đưa file đề mẫu VSTEP và IELTS dạng Word, PDF, ảnh chụp, **kèm đáp án**; file không vào repo |

Hai việc cần biết, không phải câu hỏi:

- Người đăng không tự duyệt, nên đề bạn nhập hay sinh ra (muốn công khai) phải có **tài khoản người duyệt thứ hai** bấm xuất bản.
- BAND-81 đã merge (PR #70) nhưng trên Kaneo còn In Review và đang chặn BAND-56, 57. Chuyển Done là của bạn.

## Mặc định sẽ làm nếu không phản đối

| Task | Câu trong mô tả | Sẽ làm |
|---|---|---|
| 54 | Danh sách lý do | Sai đáp án, lỗi chữ, audio hoặc ảnh hỏng, vi phạm bản quyền, nội dung không phù hợp. Ghi chú tối đa 500 ký tự |
| 54 | Bản quyền, nội dung xấu có nhanh hơn không | Xếp đầu danh sách và đánh dấu. Không tự gỡ đề |
| 54 | Có lộ đáp án không | Đang làm chỉ báo lỗi hiển thị; lý do "sai đáp án" mở sau khi nộp |
| 54 | Người đăng thấy gì | Câu bị báo và lý do. Ẩn cả ghi chú, không chỉ tên người báo |
| 54 | Người duyệt đăng đề rồi đề bị báo | Họ không tự xử lý báo lỗi của đề mình |
| 55 | Có gửi email không | Không. Chỉ thông báo trong web. (Backend đã gửi được email qua `auth` cho nhắc học, nên sau này thêm được) |
| 55 | Người duyệt có được báo đề mới không | Không. Hàng chờ duyệt đã có |
| 55 | Module nào giữ | `engagement` |
| 55 | Giữ bao lâu | 90 ngày |
| 56 | Tách nhiều PR | Một PR cho epic. Word, PDF có chữ, dán chữ trước; ảnh và scan sau |
| 56 | Chờ BAND-23 hay giới hạn cứng | BAND-23 đã xong, dùng luôn (Q2), thêm trần ngày (Q3) |
| 56, 57 | Chạy song song nhiều việc | Mỗi người một việc nhập hoặc sinh đang chạy. Người khác không phải chờ nhau |
| 56 | File không có đáp án | Để trống và báo thiếu. AI không tự điền đáp án |
| 56 | Một file có nhiều đề (sách) | Mỗi lượt ra một đề, người nhập chọn khoảng trang |
| 56 | Hình trong đề (biểu đồ, sơ đồ) | Đánh dấu chỗ có hình, người nhập tự gắn. Không tự cắt hình |
| 56 | Audio phần Nghe | Gắn trong trình soạn đề như hiện nay, không tải cùng lúc với file như bản design |
| 56 | Nối backend với ai-service | Đã có từ BAND-24, dùng lại `AiServiceAdapter` |
| 56 | Giữ file gốc bao lâu | Xoá sau 30 ngày, hoặc ngay khi xoá nháp. Chữ đã lấy ra giữ tới khi đề được xuất bản hoặc xoá |
| 57 | Tách nhiều PR | Đọc và Viết trước, Nghe và Nói sau |
| 57 | Nhãn "AI sinh" | Người sửa không đổi được nguồn của đề AI sinh |
| 57 | Giọng đọc | Giữ gói Azure miễn phí (F0), khoảng 20 đề Nghe đủ phần mỗi tháng |
| 59 | Giới hạn số lần rút | Không, chỉ giới hạn tần suất sẵn có |
| 59 | Rút khi người duyệt đang đọc | Cho |
| 60 | Lưu mấy bản | Hai lần gửi gần nhất, xoá khi đề được xuất bản |
| 60 | So phiên bản mới với bản đang xuất bản | Có |
| 60 | Người đăng có xem phần so sánh không | Chưa. Chỉ người duyệt |
| 60 | Đổi thứ tự | Nội dung y hệt thì hiện "chuyển chỗ", còn lại là sửa, thêm, xoá |

## Thiết kế

### Nhập đề (BAND-56), slice `content/importing`

Một đường cho mọi nguồn: **file → chữ → bản nháp**.

1. **Tải lên.** Một lượt nhận nhiều file (trang đề, trang đáp án). Backend kiểm trần ngày, giữ lượt ở billing, ghi `import_job` và `import_file` trong một transaction, rồi tạo job.
2. **Lấy chữ.** ai-service tải file qua link nội bộ ký sẵn (BAND-85), kiểm loại thật theo byte đầu file, từ chối file hỏng, có mật khẩu, quá trang, zip phình to. Word và PDF có chữ thì lấy bằng code, không tốn tiền, gồm cả chữ ẩn. Ảnh và trang scan thì model chép ra chữ, vài trang một lời gọi.
3. **Lập dàn ý.** Một lời gọi đọc cả bản chữ, chỉ trả về vị trí: phần nào từ dòng nào tới dòng nào, **bảng đáp án nằm ở đâu**. Bước này bắt buộc vì đáp án thường ở cuối sách hoặc ở file khác.
4. **Tách từng phần.** Mỗi phần một lời gọi, kèm đúng đoạn chữ và đáp án của phần đó, trả về khuôn của `SaveTestRequest`.
5. **Kiểm bằng code.** Bài đọc, câu hỏi và lựa chọn phải có thật trong bản chữ lấy ra. Chỗ nào không khớp, thiếu đáp án hoặc sai số câu thì đánh dấu. Không dựa vào việc AI tự khai "không chắc". Cách này cũng bắt được lúc AI tự sửa chữ của đề.
6. **Tạo nháp** qua `TestDraftService`, chốt lượt ở billing, rồi đi đúng đường duyệt như đề thường. Hỏng thì trả lượt.

- Mỗi lời gọi có `requestId` cố định tính từ job và số thứ tự. Chạy lại không trả tiền lần hai và không ra hai đề.
- Đủ 10 đề chưa xuất bản thì từ chối **trước khi** gọi AI, kiểm lại lúc tạo nháp.
- `import_job.test_id` đang `ON DELETE CASCADE`, nên xoá nháp là mất luôn dòng nhập. Không được đếm lượt từ bảng này; lượt nằm ở billing.
- Chữ trong file và trong ảnh là nội dung không tin được (BAND-81). ai-service hiện chỉ gửi chữ cho model, phải thêm ảnh vào `LlmRequest` và thêm mẫu chèn lệnh bằng ảnh.
- Màn kiểm tra: một bên file gốc (PDF, ảnh) hoặc chữ đã lấy ra (Word, dán chữ), bên kia là trình soạn đề của BAND-49. Người duyệt cũng đọc được **toàn bộ chữ lấy ra**, kể cả chữ ẩn (ADR-005).
- ID phần và câu đổi sau mỗi lần lưu, nên dấu cần xem lại gắn theo vị trí (phần, nhóm, số câu) và lưu ở job.
- Đọc PDF bằng `pypdfium2`, đọc `.docx` bằng thư viện chuẩn. Xác minh giấy phép khi thêm. ai-service có 384 MB: mỗi lúc chỉ mở một file, dựng từng trang, gửi xong bỏ. Đo với file 30 trang, thiếu thì nâng `mem_limit`.

### Sinh đề (BAND-57), slice `content/generation`

- Chọn kỳ thi, kỹ năng, phần, chủ đề, mức. Hiện chi phí ước tính trước khi bấm. Dùng lại job, cách gọi ai-service và trần ngày của nhập đề.
- Sinh từng phần, kiểm bằng `ExamPolicy`. Không qua thì sinh lại phần đó tối đa 2 lần rồi báo lỗi.
- Một lời gọi độc lập giải lại mà không thấy đáp án, và phải chỉ ra câu trong bài làm căn cứ. Lệch với đáp án thì đánh dấu cho người sửa. Cùng một model nên có thể sai giống nhau: đây là lưới lọc, không thay người duyệt.
- Server xáo vị trí đáp án đúng, vì model hay dồn vào một vài chữ cái.
- Nguồn `AI_GENERATED` do server giữ, cả khi tạo phiên bản mới. Hiện `sourceType` sửa tự do.
- Nghe: kịch bản rồi đọc từng lượt thoại, nhiều giọng. F0 chỉ cho một lời gọi giọng nói một lúc và người luyện nói chỉ chờ 4 giây, nên mỗi lần đọc phải ngắn. Audio không lưu được trong kết quả của ai-service, cách đưa về MinIO chốt trong plan của phần này.

### Thông báo (BAND-55), module `engagement`

- `content/event` phát `TestPublishedEvent`, `TestReturnedEvent`, `TestArchivedEvent`: id dòng lịch sử, đề, người đăng, tên đề, lý do, lúc xảy ra. Không có người duyệt. Không báo người tự gỡ đề của mình.
- `engagement.notification`: người nhận, loại, tham số, id nguồn duy nhất, đã đọc. Event đến hai lần không tạo hai dòng; đến muộn hay sai thứ tự vẫn đúng vì mỗi dòng là một việc đã xảy ra, xếp theo lúc xảy ra, bấm vào mở trạng thái hiện tại.
- Loại mới sau này (nhập xong, gói sắp hết hạn) thêm bằng một listener. `engagement` thuộc epic này, nên BAND-61 cần thống nhất với điều phối viên bên kia: họ phát event trong `billing`, listener viết ở PR merge sau.
- Frontend: chuông có số chưa đọc, danh sách, đánh dấu đã đọc.

### Báo lỗi (BAND-54)

- Nút báo nằm ở trang làm bài và kết quả. Route ở `practice` (tầng trên, biết bài đã nộp chưa), kiểm chủ bài rồi gọi `ContentApi`. Chỉ người đã bắt đầu làm đề mới báo được.
- `content.question_flag` thêm `test_id`, `reporter_id`, ghi chú; `question_id` được để trống khi báo cả đề. Một người, một câu, một lý do chỉ có một dòng đang mở. Giữ các lý do tự động sẵn có cho BAND-58.
- Người duyệt và admin: danh sách đang mở, mở tới câu, đánh dấu xử lý hoặc bỏ qua, gỡ đề. Không xử lý báo lỗi của đề mình đăng.
- Người đăng thấy câu nào bị báo và lý do, **không thấy ghi chú và người báo**.
- Đề đã có phiên bản mới thì báo lỗi cũ vẫn mở, kèm chữ "đã có bản mới", để người duyệt tự đóng.

### Rút lại (BAND-59)

- Hành động `WITHDRAW` (đổi ràng buộc DB), route `POST /my/tests/{id}/withdraw`, hỏi lại trước khi rút.
- Người duyệt bấm xuất bản hoặc trả về đề vừa rút nhận 409 `TEST_WITHDRAWN`. Trả về bắt đầu đòi `submissionId` như xuất bản.
- Rút và xuất bản cùng lúc: khoá dòng sẵn có, một bên thắng.

### So sánh (BAND-60)

- Mỗi lần gửi lưu một bản chụp JSON cả đề, trong slice `catalog` (nơi dọn file). File mà bản chụp đang giữ không được xoá khi lưu nháp; xoá bản chụp hoặc xoá nháp thì dọn luôn file không còn ai dùng.
- ID của phần và câu **đổi sau mỗi lần lưu**, nên khớp theo nội dung và vị trí, không theo ID.
- Đổi đáp án luôn hiện. Phiên bản mới so thẳng với đề gốc, không cần bản chụp.

### Chi phí và quyền riêng tư

- **Trần ngày nằm ở backend**: trước khi nhận việc, đọc tổng chi phí hôm nay từ `GET /internal/v1/costs` (đã có), cộng riêng hai tính năng nhập và sinh. Không đọc được sổ thì không nhận việc. Không sửa ai-service, không đổi ADR-005. Con số nằm trong `application.yml` như trần miễn phí, không cần secret.
- Ước tính với giá trong sổ (gpt-5.4-mini: 0,75 USD vào, 4,5 USD ra cho một triệu token): nhập một đề chữ đủ 4 kỹ năng khoảng 0,15 USD. Một trang scan A4 khoảng 2.600 token theo tài liệu OpenAI, tức 0,002 USD để đọc và khoảng 0,003 USD để chép; đề scan 30 trang khoảng 0,3 USD. Sinh phần Đọc khoảng 0,1 đến 0,3 USD. Chưa đo thật, và chưa kiểm Azure tính ảnh giống hệt OpenAI.
- Không thêm quyền mới, không sửa `identity`. Phần `billing` do epic BAND-62 thêm.
- `/privacy` đổi cùng commit với tính năng: file và chữ của đề gửi tới Microsoft Azure, thông báo, báo lỗi có lưu người báo.

## Chia việc

Hai làn dài, mỗi làn một agent Opus 5.6 trong một worktree, làm lần lượt từng task. Hai làn gần như không chạm file của nhau, nên không cần chia đợt và khoá trước mọi hợp đồng.

| Làn | Thứ tự | Phạm vi sửa |
|---|---|---|
| **A. Nguồn đề** | 56 chữ → 56 ảnh, scan → 57 Đọc, Viết → 57 Nghe, Nói | `content/importing`, `content/generation`, `ai-service`, màn nhập và sinh |
| **B. Duyệt đề** | 59 → 60 → 55 → 54 → đề riêng tư (nếu duyệt Q4) | `content/review`, `content/catalog`, `content/event`, `engagement`, `practice`, màn duyệt, làm bài, kết quả |

- **Điểm dừng:** xong mỗi task (hoặc mỗi nửa của 56, 57), agent chạy đủ kiểm tra, commit, báo điều phối viên. Điều phối viên review, gộp vào nhánh epic, rồi làn kia kéo về. Agent làm tiếp ngay việc sau trong cùng worktree.
- **Trước khi mở làn A:** chốt với điều phối viên BAND-62 mã `AI_TEST_IMPORT`. Họ chưa xong thì làn A vẫn viết theo `BillingApi` và thử bằng dữ liệu test; PR của epic này merge sau phần đó.
- **BAND-61** cần loại thông báo mới: bên kia phát event trong `billing`, listener viết trong `engagement` ở PR merge sau.

| Thứ | Làn A | Làn B |
|---|---|---|
| Migration `content` | V8 trở đi | V5 rút lại, V6 bản chụp, V7 báo lỗi |
| Migration khác | ai-service 005 trở đi | `engagement` V5, `practice` V7 nếu cần |
| Bruno | 370 đến 394 | 395 đến 419 |
| `catalog` | Chỉ khoá nguồn `AI_GENERATED` | Còn lại |

Đề riêng tư cần thêm migration `content` thì điều phối viên cấp số lúc đó. `openapi.json` và `schema.d.ts` sinh lại khi gộp. Mỗi làn viết plan riêng cho từng task theo spec này. Nghiệm thu theo mô tả trên Kaneo và mục "Luật chung" của file giao việc.
