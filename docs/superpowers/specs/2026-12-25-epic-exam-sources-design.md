# Epic Nguồn đề: spec chung (BAND-54, 55, 56, 57, 59, 60)

**Chờ owner duyệt · 25/12/2026** · [Giao việc](../plans/2026-12-25-epic-exam-sources.md) · Trạng thái task nằm ở Kaneo

Mục tiêu: kho đề đầy lên mà không phải gõ tay. Người dùng đưa file hoặc nhờ AI sinh, sửa, gửi duyệt, biết kết quả. Người học báo được câu sai.

Không làm: thi thử, phòng nói, thống kê tự gắn cờ (BAND-58), gói và thanh toán, sinh bộ chủ đề, tự xuất bản, tự chấm lại bài cũ.

## Cần owner quyết

| # | Câu hỏi | Đề xuất | Vì sao, và nếu chọn khác |
|---|---|---|---|
| Q1 | Ai được nhập file, ai được sinh đề? | **Nhập file: mọi tài khoản. Sinh đề: chỉ người duyệt và admin.** | Nhập file là mục tiêu của epic. Sinh đề tốn hơn và khó kiểm hơn. **Lệch thiết kế v2 E0.3** ("mọi tính năng gọi AI kiểm tra gói trước khi gọi"): hai việc này không qua `BillingApi`. Muốn đúng thì điều phối viên BAND-62 thêm hai mã tính năng và hạn mức từng gói trong `billing`, đợt 1 phải chờ họ |
| Q2 | Hạn mức mỗi người mỗi ngày | **Nhập: người dùng 2, người duyệt và admin 10. Sinh: 10.** Một lần nhập tối đa 30 trang, 20 MB | Đếm trong `content`, không đụng `billing`. Hạn mức theo gói làm sau, bên epic BAND-62 |
| Q3 | Trần chi phí chung mỗi ngày | **1 USD mỗi ngày (giờ UTC) cho nhập và sinh cộng lại, trong đó người dùng thường chung nhau tối đa 0,5 USD.** Chạm trần thì không nhận việc mới, việc đang chạy dừng ở lời gọi kế tiếp. Chấm Viết không tính vào | Tối đa khoảng 30 USD mỗi tháng. Đây là đổi ADR-005 ("không chặn cuộc gọi"). Muốn chặn cả chấm bài thì phải nói rõ. Không chia phần thì khoảng 5 tài khoản lạ nhập mỗi ngày hai đề là hết trần, bạn cũng không nhập được. Cả web chỉ chạy một job nhập hoặc sinh một lúc, nên người lạ cũng làm bạn phải xếp hàng |
| Q4 | Đề từ sách, khi web mở công khai | **Đề nguồn "Sách" không xuất bản công khai. Thêm chế độ "chỉ mình tôi": người đăng tự làm được đề của mình, người khác không thấy, không cần duyệt** | Thiết kế v2 ghi đề sách chỉ dùng riêng. BAND-21 Q9 (23/12) lại chốt code không chặn, người duyệt quyết. Lúc đó chưa đọc được bản scan. Phương án khác: **(a)** giữ Q9, ít việc nhất, đề sách có thể ra công khai; **(b)** chỉ chặn, chưa làm chế độ riêng thì nhập sách xong không học được. Đề xuất tốn thêm việc ở `content` và `practice`. Nguồn do người đăng tự khai, nên chặn chỉ có tác dụng với người khai đúng |
| Q5 | Đề mẫu cho AI sinh đề | **Chỉ dùng luật cấu trúc và ví dụ tự viết trong repo.** Không đưa đề sách hay đề người khác vào prompt | Thiết kế v2 định dùng đề ULIS và sách làm mẫu. Muốn vậy thì bạn xác nhận quyền dùng. Đề khó sát thật hơn nhưng dễ sinh ra câu chép lại |
| Q6 | Sửa đáp án sau khi có người làm bài: chấm lại không? | **Không.** Sửa bằng phiên bản mới, bài cũ giữ nguyên điểm | Đúng luật "đề đã xuất bản không đổi" của BAND-20. Chấm lại kéo theo tiến độ, XP, giải đấu |
| Q7 | Được gọi AI thật để đo không? | **Được, tối đa 10 USD cho cả epic** (nhập: khoảng 4 USD, sinh: khoảng 5 USD, thử chèn lệnh: khoảng 1 USD). Chạy bằng tay, khoá trong `.env` máy | BAND-56 và 57 đòi ghi tỉ lệ tách đúng và tỉ lệ đề lỗi. Không đo thì PR ghi "chưa đo". Bạn cũng cần đưa file đề mẫu VSTEP và IELTS dạng Word, PDF, ảnh chụp; file không vào repo |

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
| 56 | Tách nhiều PR | Một PR cho epic. Word, PDF có chữ, dán chữ ở đợt 1; ảnh và scan ở đợt 2 |
| 56 | Chờ BAND-23 hay giới hạn cứng | Giới hạn cứng (Q2, Q3) |
| 56, 57 | Chạy song song nhiều job | Không. Một job nhập hoặc sinh một lúc, để chấm bài không bị chậm |
| 56 | Nối backend với ai-service | Đã có từ BAND-24, dùng lại `AiServiceAdapter` |
| 56 | Giữ file gốc bao lâu | Xoá sau 30 ngày, hoặc ngay khi xoá nháp. Chữ đã lấy ra giữ tới khi đề được xuất bản hoặc xoá |
| 57 | Tách nhiều PR | Đọc và Viết ở đợt 3, Nghe và Nói ở đợt 4 |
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

1. Trình duyệt tải lên MinIO, loại file và dung lượng riêng cho nhập. Backend tạo `import_job`, `import_file`, đưa job vào JobRunr. Mỗi lúc chỉ chạy một job nhập hoặc sinh, để không chiếm chỗ của chấm bài.
2. ai-service đọc file qua link nội bộ ký sẵn (đã có, BAND-85). Nó kiểm loại thật theo byte đầu file, từ chối file hỏng, có mật khẩu, quá trang, zip phình to. Word và PDF có chữ: lấy chữ bằng code, không tốn tiền. Gồm cả chữ ẩn.
3. Ảnh và trang scan: model đọc ảnh chép ra chữ, vài trang một lời gọi.
4. Model tách chữ thành đúng khuôn `SaveTestRequest`, từng phần một, kèm danh sách chỗ không chắc.
5. Backend tạo nháp qua `TestDraftService`, đi đúng đường duyệt như đề thường.

- Mỗi lời gọi có `requestId` cố định tính từ job và số đoạn. Chạy lại không trả tiền lần hai và không ra hai đề. Một lần chỉ gọi tối đa 6 lượt tốn tiền (ADR-005), nên đề dài phải chia đoạn.
- Chữ trong file và trong ảnh là nội dung không tin được (BAND-81). `ai-service` hiện chỉ nhận chữ, phải thêm ảnh vào `LlmRequest` và thêm mẫu chèn lệnh bằng ảnh.
- Màn kiểm tra: một bên file gốc (PDF, ảnh) hoặc chữ đã lấy ra (Word, dán chữ), bên kia là trình soạn đề của BAND-49. Người duyệt cũng đọc được **toàn bộ chữ lấy ra**, kể cả chữ ẩn (ADR-005).
- Audio phần Nghe: người nhập gắn trong trình soạn như hiện nay.
- Một đề nhập tính vào trần 10 đề chưa xuất bản.
- Đọc PDF và dựng ảnh trang bằng `pypdfium2`, đọc `.docx` bằng thư viện chuẩn (zip, XML). Xác minh giấy phép khi thêm, tránh thư viện PDF copyleft. ai-service chỉ có 384 MB: dựng từng trang, gửi xong bỏ; đợt 2 đo với file 30 trang, thiếu thì nâng `mem_limit`.
- ID phần và câu đổi sau mỗi lần lưu, nên dấu "không chắc" gắn theo vị trí (phần, nhóm, số câu) và lưu ở job, không gắn theo ID. Chốt trong V5.

### Sinh đề (BAND-57), slice `content/generation`

- Chọn kỳ thi, kỹ năng, phần, chủ đề, mức. Hiện chi phí ước tính trước khi bấm. Dùng lại job, gọi ai-service và hạn mức của nhập đề.
- Sinh xong kiểm bằng `ExamPolicy`. Một lời gọi độc lập giải lại câu hỏi mà không thấy đáp án; chỗ lệch thì đánh dấu cho người sửa. Không qua luật thì sinh lại tối đa 2 lần rồi báo lỗi.
- Nguồn `AI_GENERATED` do server giữ: người sửa không đổi được, để nhãn "AI sinh" không mất. Hiện `sourceType` sửa tự do.
- Nghe: kịch bản rồi đọc từng lượt thoại, nhiều giọng. F0 chỉ cho một lời gọi giọng nói một lúc, nên phải nhả giữa các lượt để người đang luyện nói không nhận 503. Audio không nằm được trong kết quả lưu của ai-service, cách đưa về MinIO chốt ở spec của đợt 4.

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

### Rút lại (BAND-59)

- Hành động `WITHDRAW` (đổi ràng buộc DB), route `POST /my/tests/{id}/withdraw`, hỏi lại trước khi rút.
- Người duyệt bấm xuất bản hoặc trả về đề vừa rút nhận 409 `TEST_WITHDRAWN`. Trả về bắt đầu đòi `submissionId` như xuất bản.
- Rút và xuất bản cùng lúc: khoá dòng sẵn có, một bên thắng.

### So sánh (BAND-60)

- Mỗi lần gửi lưu một bản chụp JSON cả đề, trong slice `catalog` (nơi dọn file). Job dọn media phải tính cả file mà bản chụp đang giữ.
- ID của phần và câu **đổi sau mỗi lần lưu**, nên khớp theo nội dung và vị trí, không theo ID.
- Đổi đáp án luôn hiện. Phiên bản mới so thẳng với đề gốc, không cần bản chụp.

### Chi phí và quyền riêng tư

- Trần ngày nằm ở ai-service, nơi giữ sổ chi phí: cộng cả mức trần của lời gọi đang chạy, vượt thì từ chối, job đánh hỏng với lý do rõ. Biến mới `AI_DAILY_CAP_USD`, mặc định 0 là tắt nhập và sinh, nên trước khi phát hành phải đặt trong `secrets.prod.enc.env`.
- Ước tính với giá trong sổ (gpt-5.4-mini: 0,75 USD vào, 4,5 USD ra cho một triệu token): nhập một đề chữ đủ 4 kỹ năng khoảng 0,1 USD, sinh phần Đọc khoảng 0,1 đến 0,3 USD. Trang scan **chưa biết**: các trang tài liệu đã đọc không có cách tính token ảnh, đợt 2 đo rồi báo.
- Không thêm quyền mới, không sửa `identity` và `billing`.
- `/privacy` đổi cùng đợt: file và chữ của đề gửi tới Microsoft Azure (đợt 1), thông báo (đợt 2), báo lỗi có lưu người báo (đợt 3).

## Đợt và phần chung

Tối đa 2 agent con cùng lúc.

| Đợt | Worktree A | Worktree B |
|---|---|---|
| 0 | Điều phối viên, trên nhánh epic: migration, mã lỗi, record event, hình dạng API của ai-service; `modules.md` và test kiến trúc cho việc mới của `engagement` | |
| 1 | BAND-56: Word, PDF có chữ, dán chữ, job, hạn mức, trần ngày | BAND-59 rồi 60 |
| 2 | BAND-56: ảnh và scan | BAND-55 (sau khi 59 gộp vì cùng service duyệt) |
| 3 | BAND-57: Đọc và Viết (cần đợt 1) | BAND-54 |
| 4 | BAND-57: Nghe và Nói | |

Chế độ "chỉ mình tôi" (Q4) làm ở đợt 2 cùng BAND-56 nếu được duyệt.

| Thứ | Chia |
|---|---|
| Migration | `content`: V5 nhập (BAND-56), V6 rút lại, V7 bản chụp, V8 báo lỗi. V9 trở đi theo nhu cầu. `engagement`: V5 thông báo. ai-service: 005 trở đi |
| Bruno | 370 nhập, 380 sinh, 390 rút và so sánh, 400 thông báo, 410 báo lỗi |
| File chung | `openapi.json`, `schema.d.ts`: sinh lại khi gộp. `vi.json`, `en.json`, thanh bên, `/privacy`: điều phối viên giải xung đột |

Mỗi worktree con viết plan riêng theo spec này. Nghiệm thu theo mô tả từng task trên Kaneo và mục "Luật chung" của file giao việc.
