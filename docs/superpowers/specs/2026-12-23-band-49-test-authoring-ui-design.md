# BAND-49 — Màn hình đăng đề và duyệt đề

**Đã duyệt · 23/12/2026** · Kaneo BAND-49 · [Kế hoạch triển khai](../plans/2026-12-23-band-49-test-authoring-ui.md)

BAND-21 đã Done và API đã lên production. Task này không chặn task nào, chạy song song với BAND-22.

## Task này làm gì

API đăng đề và duyệt đề đã có, nhưng chưa màn hình nào gọi. Sau BAND-49:

- **Mọi tài khoản** có mục "Đề của tôi": soạn đề từ khung có sẵn hoặc nhập file JSON, gắn audio và ảnh, thấy lỗi ngay tại câu sai, gửi duyệt, đọc lý do bị trả về.
- **Người duyệt đề và admin** có mục "Duyệt đề": hàng chờ, trang đọc đủ đề kèm đáp án, xuất bản, trả về hoặc gỡ.
- Đang soạn mà đóng tab hay mất mạng thì không mất bài.

![Bốn màn chính: danh sách, tạo đề, soạn đề, duyệt đề](2026-12-23-band-49-screens.jpg)

Ảnh là bản dựng tĩnh từ design system để duyệt bố cục, chưa phải code. Xem thêm [bản điện thoại](2026-12-23-band-49-phone.jpg) và [lần đầu chưa có đề](2026-12-23-band-49-empty.jpg).

## Cần owner quyết

Owner đã chốt cả 5 câu theo đề xuất.

| # | Câu hỏi | Đề xuất | Nếu chọn khác |
|---|---|---|---|
| Q1 | Người đăng có thấy tên người duyệt không? API mới chỉ có ID | **Đã chốt 23/12:** **Không.** Người đăng thấy chữ "Người duyệt". Người duyệt và admin thấy đủ tên hai bên. Ai cũng đăng ký được, nên người bị trả đề không nên biết đích danh ai đã trả | Hiện tên cho cả hai bên: bỏ một điều kiện ở backend, giao diện không đổi |
| Q2 | Lưu bản nháp thế nào, và hai tab cùng mở một đề thì sao? | **Đã chốt 23/12:** **Tự lưu** sau khi ngừng gõ 2 giây. Mỗi lần lưu có số thứ tự. Tab cũ lưu sau thì API từ chối và hỏi: lấy bản mới nhất hay giữ bản ở tab này. Cần thêm một cột vào `content.test` | Nút "Lưu nháp" bấm tay: ít request hơn, nhưng lỗi chỉ hiện sau khi bấm, và quên bấm là mất bài. Vẫn cần cột đó để chặn ghi đè |
| Q3 | Thêm thư viện hiển thị Markdown? Repo chưa có | **Đã chốt 23/12:** **Thêm `react-markdown` 10 và `remark-gfm` 4** (MIT). Nó hiện thẻ HTML thành chữ thường, không chạy. Tôi tắt thêm ảnh trong Markdown, vì link ảnh của người lạ cho họ biết IP người đọc | Tự viết bộ đọc Markdown: rủi ro bảo mật cao hơn, không nên |
| Q4 | Sửa backend ngay trong nhánh này, gồm cả luật kỳ thi? | **Đã chốt 23/12:** **Có.** Các trường ở mục [API cần thêm](#api-cần-thêm), và luật mới: câu hỏi hoặc lựa chọn bỏ trống chữ thì chưa gửi duyệt được. Luật BAND-20 hiện không kiểm việc này, nên một đề Viết trống trơn vẫn gửi được | Task API riêng, merge trước rồi mới làm màn hình. Không thêm luật thì người duyệt phải tự lọc đề trống |
| Q5 | Bố cục trong ảnh trên đã ổn chưa? Trang duyệt khác `ReviewQueue`: design để danh sách và đề chung một trang, tôi tách làm hai. Danh sách chờ duyệt chưa có trong ảnh, nó dùng lại bố cục ảnh đầu | **Đã chốt 23/12:** Dùng như ảnh | Ghi chỗ cần đổi, tôi dựng lại trước khi code |

## Ai thấy gì

| Màn | Đường dẫn | Ai vào được |
|---|---|---|
| Đề của tôi | `/my/tests` | Mọi tài khoản có `content:write` |
| Tạo đề | `/my/tests/new` | Như trên |
| Soạn đề, hoặc xem đề đã gửi | `/my/tests/{id}` | Chỉ người đăng. Người khác nhận 404 |
| Hàng chờ duyệt | `/admin/tests` | `content:review` |
| Trang duyệt | `/admin/tests/{id}` | `content:review`. Nút xuất bản và gỡ cần thêm `content:publish` |

Server Next kiểm quyền trước khi vẽ trang, API kiểm lại lần nữa. Admin chưa bật 2FA hoặc đăng nhập quá 12 giờ thấy hướng dẫn như trang Người dùng.

## Hướng làm form soạn đề

| Phương án | Đánh giá |
|---|---|
| **A. Khung đề có sẵn, sửa từng phần, tự lưu cả đề** (đề xuất) | Chọn kỳ thi và loại đề xong là có đủ phần, đủ số câu, đủ ô A–D. Khớp với API lưu cả cây. Mỗi lúc chỉ hiện một phần nên đề 75 câu vẫn nhẹ |
| B. Hỏi từng câu một, kiểu wizard | Dễ cho người mới, nhưng đề 40 câu là 40 bước và khó xem lại bài đọc cùng câu hỏi |
| C. Một ô văn bản lớn, gõ theo cú pháp | Nhanh cho người quen. Người mới phải học cú pháp, và phải viết bộ phân tích riêng |

## Từng màn

### Đề của tôi

- Tab trạng thái: Tất cả, Nháp, Chờ duyệt, Đã xuất bản, Đã gỡ. Lọc kỳ thi, tìm theo tên. Bộ lọc nằm trên URL, quay lại từ trang đề thì còn nguyên.
- Đề bị trả về mang nhãn "Cần sửa" và hiện luôn lý do ngay trong danh sách.
- Thao tác theo trạng thái: nháp thì soạn tiếp hoặc xoá, chờ duyệt thì xem, đã xuất bản thì xem hoặc tạo phiên bản mới, đã gỡ thì xem.
- Xoá phải xác nhận, vì API xoá thật.

### Tạo đề

Ba bước, mỗi bước một câu hỏi: kỳ thi, có những phần nào, tên và nguồn đề. Bấm xong là vào thẳng form soạn.

- Khung được điền sẵn: các phần theo kỳ thi, số câu, dạng câu mặc định, bốn ô lựa chọn, thời lượng (VSTEP: Nghe 40, Đọc 60, Viết 60, Nói 12 phút. IELTS: 30, 60, 60, 14). Tất cả sửa được.
- Nguồn đề có ba lựa chọn: tự soạn (`COMMUNITY`), sách (`BOOK`), đề mẫu chính thức (`OFFICIAL_SAMPLE`). Kèm ô ghi tên nguồn, không bắt buộc.

### Soạn đề

- Bên trái là danh sách phần, mỗi phần có dấu xong hoặc số chỗ cần sửa. Trên điện thoại nó thành dải kéo ngang.
- Số thứ tự câu do máy đánh. Câu chọn hai đáp án chiếm hai số, đúng luật BAND-20. Bài luyện một phần thì chọn được số bắt đầu.
- Ô nhập đổi theo dạng câu: một đáp án, nhiều đáp án, đúng/sai/không có, nối (lựa chọn dùng chung cho cả nhóm), điền (nhiều cách viết được chấp nhận), Viết và Nói (không có đáp án).
- Mọi ô chữ dài là Markdown, có nút xem trước.
- Lỗi lấy từ API sau mỗi lần tự lưu, hiện đúng tại phần, nhóm hoặc câu. Giao diện không tự viết lại luật kỳ thi.
- Nút "Gửi duyệt" lưu nốt rồi mới gửi. Còn lỗi thì nút đưa tới chỗ sai đầu tiên.

**Tự lưu.** Mỗi lúc chỉ có một lần lưu đang chạy, gõ thêm thì gộp vào lần sau. Đầu trang ghi "Đang lưu", "Đã lưu 10:32" hoặc "Chưa lưu được" kèm nút thử lại. Còn thay đổi chưa lưu mà đóng tab thì trình duyệt hỏi lại. Tên đề bị xoá trống thì vẫn lưu phần còn lại với tên cũ và báo lỗi ở ô tên. Phiên hết hạn giữa chừng thì chỉ mất phần gõ sau lần lưu cuối.

**Hai tab.** Mỗi lần lưu gửi kèm `editVersion` đã đọc. Số cũ thì API trả 409 `TEST_CHANGED`, tự lưu dừng và hiện hai lựa chọn: "Lấy bản mới nhất" hoặc "Giữ bản ở tab này".

**File.** Audio MP3, M4A tối đa 50 MB, ảnh PNG, JPEG, WebP tối đa 5 MB. Kiểm loại và cỡ trước khi xin tải, vì mỗi người chỉ có 30 lượt một ngày. Có thanh tiến độ và nút huỷ. Link nghe hết hạn sau một giờ thì trang tự lấy link mới.

### Nhập từ file

Hộp thoại trên trang Đề của tôi: kéo thả hoặc chọn file `.json` tối đa 5 MB, có nút tải file mẫu. File sai thì chỉ rõ trường nào sai, vì API chỉ trả lỗi chung. File đã nhập trước đó thì mở lại đề cũ và nói rõ. File không chứa audio, gắn sau khi nhập.

### Duyệt đề

- Hàng chờ mở ở tab Chờ duyệt, các tab khác là Đã xuất bản và Đã gỡ. Mỗi dòng có tên người đăng và giờ gửi.
- Trang duyệt hiện đề như người học đọc, cộng đáp án đúng, transcript, lời giải. Cột phải có người đăng, nút quyết định và lịch sử.
- **Không xuất bản nhầm bản chưa đọc:** trang tải lịch sử trước, đề sau, và không tự làm mới khi đang mở. Người đăng gửi bản mới hơn thì API trả `SUBMISSION_OUTDATED`, trang tải lại và nhắc đọc lại.
- Đề của chính mình thì ẩn nút xuất bản và trả về, thay bằng câu "Đề của bạn cần người khác duyệt".
- Trả về và gỡ bắt buộc ghi lý do, tối đa 1.000 ký tự.

## Chỗ design lệch với API

| Design vẽ | Làm ở đây | Lý do |
|---|---|---|
| Tab "Đã từ chối" | Bỏ. Người đăng thấy nhãn "Cần sửa" | API trả đề về nháp, và nháp là của riêng người đăng |
| Nút "Sửa đề" của người duyệt | Bỏ. Đề đã xuất bản thì có "Tạo phiên bản mới" | BAND-21: người duyệt không sửa đề người khác |
| Danh sách và đề nằm chung một trang | Hai trang riêng | Trang duyệt có bài đọc dài, và cần link gửi được cho nhau |
| Nhập ảnh, PDF, sinh đề AI, chi phí AI | Không hiện | Chưa chạy được |
| Mục "Nhập đề" trên thanh bên | Nút trong Đề của tôi | Nhập cũng ra một bản nháp như soạn |
| Số lượng trên tab | Không có | API chưa đếm theo trạng thái |

## API cần thêm

Không thêm route. Một migration `content/V3`, vẫn 63 bảng.

| Thay đổi | Để làm gì |
|---|---|
| Cột `content.test.edit_version`, trường `editVersion` trong chi tiết đề, tham số bắt buộc `editVersion` ở `PUT /my/tests/{id}`, mã lỗi `TEST_CHANGED` 409 | Chặn hai tab ghi đè |
| Danh sách: `skills`, `createdByName`, `lastReview` (`action`, `note`, `createdAt`) | Icon kỹ năng, tên người đăng, lý do bị trả về, giờ gửi |
| Chi tiết: `createdBy`, `createdByName` | Ẩn nút với đề của mình |
| Lịch sử: `actorName`, luôn null khi người đăng đọc (Q1) | Tên trong lịch sử |
| Luật chung cho hai kỳ thi: `PROMPT_MISSING` khi câu hỏi không có chữ, nhóm cũng không có chữ và không có ảnh. `OPTION_TEXT_MISSING` khi lựa chọn trắc nghiệm hoặc giải pháp Nói không có chữ và không có ảnh | Đề trống không gửi duyệt được, kể cả đề nhập từ file. Dấu xong ở từng phần nhờ vậy mới đúng |
| `IdentityApi.displayNames(ids)` trong `identity/api` | `content` lấy tên qua cổng công khai, đúng [modules.md](../../architecture/modules.md) |

- `editVersion` đi theo tham số URL, không nằm trong body. Thêm trường vào `SaveTestRequest` sẽ làm đổi mã chống trùng của mọi file đã nhập.
- `PUT` thành bắt buộc `editVersion` là thay đổi phá vỡ. Chưa màn hình nào gọi nên không ảnh hưởng ai.
- BAND-22 cũng sinh lại `openapi.json` và `schema.d.ts`. Nhánh nào merge sau thì chạy lại lệnh sinh, và đổi số migration nếu cả hai cùng thêm `content/V3`.

## An toàn nội dung

Người lạ đăng được đề, nên mọi chữ trong đề coi là không tin được:

- Markdown chỉ hiện qua một component dùng chung. HTML thành chữ thường, link chỉ nhận `http`, `https`, `mailto` và mở tab mới, ảnh Markdown bị bỏ.
- Audio và ảnh chỉ lấy từ URL đã ký mà API trả.
- Tên đề, ghi chú và tên người dùng hiện dạng chữ thuần.

## Tổ chức code

- Thư mục mới `features/content/`. Mỗi màn một file: danh sách, tạo đề, soạn đề, hàng chờ, trang duyệt. Chỉ tách file khi có từ hai nơi dùng (danh sách đề, trang xem đề, lịch sử) hoặc khi phần đó tự có trạng thái riêng (ô tải file, ô Markdown, hộp nhập file).
- README cấm feature này import ruột feature khác. `Workspace`, `FormError` và `useAccount` đang nằm trong `identity`, tôi chuyển ra chỗ dùng chung.
- Khung đề nằm trong một file TypeScript, lặp lại một phần `ExamPolicy` của Java. Một file JSON chung được test ở cả hai phía, để hai bên lệch nhau thì CI báo đỏ.
- Thanh bên thêm hai mục phẳng có icon động như các mục cũ, chưa chia nhóm, và nhận đúng mục đang mở ở trang con.

## Tham chiếu giao diện

| Mặt | Học từ | Áp dụng |
|---|---|---|
| Người mới | Duolingo | Lần đầu có Bu mời soạn, tạo đề mỗi bước một câu hỏi và có thanh tiến độ |
| Tìm và lọc | Airbnb | Một thanh gộp ô tìm và kỳ thi, trạng thái trên URL |
| Danh sách | Notion | Dòng thoáng, thao tác phụ nằm trong menu |
| Trình bày đề | Pentagram | Trang duyệt ưu tiên bài đọc và câu hỏi, chữ lớn, ít khung |
| Tối giản | Muji | Transcript, lời giải và ô ít dùng gập lại |
| Chuyển động | Apple | Đổi phần và mở gập nhẹ, tắt khi bật giảm chuyển động |
| Tương tác | Framer | Nút gửi và xuất bản dùng `MorphButton` có sẵn |

Ảnh đại diện dùng `@doan-labs/peek` như trang Người dùng, chữ cái trong ảnh dựng chỉ là tạm. Bu chỉ xuất hiện ở trang trống và toast. Aesop và Stripe không áp dụng, vì đây là màn làm việc.

## Trạng thái phải có

| Tình huống | Người dùng thấy |
|---|---|
| Đang tải, rỗng | Khung chờ. Rỗng do bộ lọc thì có nút bỏ lọc, khác với lần đầu chưa có đề |
| Mất mạng, 503 | Báo lỗi và nút thử lại, giữ nguyên chữ đang gõ |
| 401 | Về trang đăng nhập như các trang khác |
| 403 | Trang từ chối, có hướng dẫn 2FA hoặc đăng nhập lại cho admin |
| 404 | Trang không tìm thấy, không nói đề có tồn tại hay không |
| 409 | Theo mã: quá 100 đề (10 trước BAND-56), đề đã đổi trạng thái, đề gốc đã bị thay, bản mới hơn, đề của chính mình, tab khác đã sửa |
| 422 | `TEST_INVALID` đưa tới chỗ sai đầu tiên. `TEST_TOO_LARGE` hiện ở file vừa gắn |
| 429 | Số giây phải chờ, tại ô tải file |

## Ngoài phạm vi

- Rút lại đề đã gửi: API chưa có (BAND-21).
- Thông báo khi đề được duyệt hoặc trả về: chưa có task.
- So sánh hai lần gửi: người duyệt đọc lại cả đề.
- Dán nhanh nhiều câu từ Word, kéo thả đổi thứ tự câu.
- Trang làm bài của người học: BAND-22 và các task sau.

## Nghiệm thu

| Tiêu chí Kaneo | Bằng chứng |
|---|---|
| Kiểm quyền ở server Next và API | Học viên mở `/admin/tests` và `/admin/tests/{id}`: HTML không có tên đề. Người khác mở `/my/tests/{id}` nhận 404. Test API có sẵn vẫn xanh |
| Luồng đủ trên trình duyệt qua proxy, vi và en | Soạn một đề, nhập một đề, gửi, trả về, sửa, gửi lại, xuất bản. Ảnh chụp từng bước |
| Markdown độc hại | Test component với `<script>`, `<img onerror>`, link `javascript:`, ảnh từ xa. Kiểm lại trên trang duyệt thật, không có request ra ngoài |
| Đủ trạng thái lỗi | Unit test cho từng mã ở bảng trên |
| Hai tab | Tab cũ lưu nhận 409, không mất chữ ở cả hai lựa chọn |
| Bàn phím và màn hình nhỏ | Soạn và gửi một câu chỉ bằng bàn phím. Kiểm ở 360 và 1440 px |
| File | Tải MP3 và M4A thật qua MinIO, quá cỡ và sai loại bị chặn trước khi xin lượt |

Tài khoản thử tạo qua màn đăng ký và Mailpit. Admin đầu tiên lấy từ `INITIAL_ADMIN_EMAIL`, rồi cấp `CONTENT_REVIEWER` ở `/admin/users`. Tài khoản mẫu trong DB dev không đăng nhập được.

## Rủi ro

- **Cần ít nhất hai người duyệt.** Chỉ có một người thì đề của chính họ không ai xuất bản được.
- **Mỗi lần tự lưu gửi lại cả đề**, tối đa 5 MB. Tôi ước tính đề thật cỡ 100 KB, chưa đo. Sẽ đo khi nghiệm thu.
- **Tải file qua MinIO trên VPS** là rủi ro BAND-20 để lại, tôi chưa thấy ghi nhận đã thử. Sau khi deploy phải tải thử một file.
