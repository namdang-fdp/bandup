# BAND-52 — Màn hình luyện đề

**Đã duyệt · 24/12/2026** · Kaneo BAND-52 · [Kế hoạch triển khai](../plans/2026-12-24-band-52-exam-screens.md)

BAND-22 (API làm bài) và BAND-49 (đăng đề, duyệt đề) đã Done. Task này đang chặn BAND-53 thi thử, BAND-54 báo lỗi câu hỏi và BAND-58 thống kê câu hỏi.

## Task này làm gì

API làm bài đã chạy nhưng người học chưa có màn hình nào để dùng. Sau BAND-52:

- Người học tìm đề IELTS hoặc VSTEP, chọn phần muốn luyện và làm ngay phần Nghe, Đọc, Viết.
- Bài tự lưu. Tải lại trang, mất mạng hay hết phiên đăng nhập đều không mất câu trả lời.
- Nộp xong thấy kết quả, xem lại từng câu kèm đáp án và lời giải, mở lại bài cũ trong lịch sử.

![Tám màn trên máy tính: danh sách, chọn phần, Đọc, Nghe, Viết, kết quả, xem lại, lịch sử](2026-12-24-band-52-screens.jpg)

![Bốn màn trên điện thoại: danh sách, bài đọc, bảng câu, mất mạng](2026-12-24-band-52-phone.jpg)

Ảnh là bản dựng tĩnh từ token trong `design/system` để duyệt bố cục, chưa phải code. Đề trong ảnh do tôi tự viết.

## Cần owner quyết

Owner đã chốt cả 6 câu theo đề xuất, và đồng ý gọi Azure Speech để tạo audio cho hai đề Nghe.

| # | Câu hỏi | Đề xuất | Nếu chọn khác |
|---|---|---|---|
| Q1 | Kaneo gộp cả nghe chép (dictation) vào đây. Có tách không? | **Đã chốt 24/12:** **Tách.** PR này làm từ danh sách đề đến lịch sử. Nghe chép thành task và PR riêng, làm ngay sau. BAND-53, 54, 58 không cần nghe chép nên được mở chặn sớm hơn. Thiết kế nghe chép vẫn nằm ở [cuối spec](#nghe-chép), không phải viết lại | Làm chung một PR: thêm hai màn, PR lớn và lâu xong hơn |
| Q2 | Luyện tập có tính giờ không? | **Đã chốt 24/12:** **Người học tự bật, mặc định tắt.** Bật thì lấy thời lượng của các phần đã chọn. Hết giờ thì gửi nốt câu trả lời rồi tự nộp, vì server ngừng nhận câu trả lời sau hạn 30 giây | Luôn tính giờ: giống thi thật, nhưng thi thật là việc của BAND-53. Không bao giờ tính giờ: bỏ được đồng hồ và phần xử lý hết giờ |
| Q3 | Mất mạng giữa bài thì sao? | **Đã chốt 24/12:** **Giữ câu chưa gửi trên máy, có mạng thì tự gửi.** Riêng bài có tính giờ mà có mạng lại sau hạn hơn 30 giây thì server không nhận nữa. Màn hình nói rõ mấy câu không được tính, bài Viết có nút sao chép phần chưa gửi | Cho nộp kèm câu trả lời gửi muộn: phải sửa API, và ai cũng có thể ngắt mạng để làm thêm giờ |
| Q4 | Mở cùng một bài ở hai tab? | **Đã chốt 24/12:** **Cả hai tab đều dùng được.** Cùng trình duyệt thì hai tab thấy câu trả lời của nhau ngay. Khác máy thì mỗi câu lấy lần lưu sau cùng, và tab cập nhật khi được mở lại. Audio ở hai tab có thể phát cùng lúc | Khoá tab cũ: rõ ràng hơn, nhưng tab bị treo sẽ khoá luôn bài. API hiện không báo xung đột khi lưu câu trả lời |
| Q5 | Production chưa có đề nào. Owner thử bằng đề nào? | **Đã chốt 24/12:** **Tôi tự viết năm đề ngắn:** VSTEP Nghe Phần 1, Đọc Bài 1, Viết Bài 1, IELTS Nghe Phần 1, Đọc Bài 1. Nội dung tự viết nên file JSON đưa được vào repo công khai. Audio là giọng máy, không đưa vào Git. Owner nhập file ở "Đề của tôi", một tài khoản khác duyệt. **Hai đề Nghe còn thiếu nguồn audio**, xem [Rủi ro](#rủi-ro). Ba đề Đọc và Viết không phụ thuộc việc này | Owner đưa đề có sẵn: chỉ dùng trên production, không vào repo nếu không rõ bản quyền |
| Q6 | Bố cục trong ảnh đã ổn chưa? | **Đã chốt 24/12:** Dùng như ảnh | Ghi chỗ cần đổi, tôi dựng lại trước khi code |

## Các màn

| Màn | Đường dẫn | Có thanh bên |
|---|---|---|
| Luyện đề | `/practice` | Có |
| Chọn phần | `/practice/{testId}` | Có |
| Làm bài | `/attempts/{id}` | Không, để đủ chỗ cho bài đọc và câu hỏi |
| Kết quả | `/attempts/{id}/result` | Có |
| Xem lại | `/attempts/{id}/review` | Không |
| Lịch sử | `/attempts` | Có |

Mọi tài khoản đăng nhập đều vào được, không cần quyền riêng. Thanh bên thêm "Luyện đề" và "Lịch sử làm bài" lên đầu. Bài của người khác trả 404, giống hệt bài không tồn tại.

Mở sai trạng thái thì tự chuyển: bài đã nộp mở ở trang làm bài thì sang kết quả, bài chưa nộp mở ở trang kết quả thì quay lại làm tiếp. Bài đã bỏ hiện một câu giải thích và nút làm lại.

### Luyện đề

- Bài đang làm dở gần nhất nằm trên cùng, kèm nút "Làm tiếp" và "Bỏ lượt này" (có hỏi lại). Còn bài dở khác thì có link sang lịch sử.
- Lọc theo kỹ năng và kỳ thi, tìm theo tên. Bộ lọc nằm trên URL. Kỳ thi lấy sẵn từ mục tiêu trong hồ sơ, không hỏi lại.
- Lọc Nghe rồi mở một đề thì các phần Nghe được chọn sẵn.

### Chọn phần

- Các phần xếp theo kỹ năng, chọn từng phần hoặc cả kỹ năng. Phần Nói không hiện, vì chưa luyện được. Đề chỉ có Nói thì ghi rõ chưa luyện được.
- Chọn sẵn: kỹ năng đang lọc, không có thì kỹ năng đầu tiên của đề. Bấm "Bắt đầu" được ngay.
- Cột phải ghi số câu, công tắc tính giờ, và cho biết lựa chọn này có ra điểm quy đổi không. API chỉ quy đổi khi làm đủ phần của một kỹ năng trong đề đủ phần.
- Phần không ghi thời lượng thì lấy số phút chuẩn của kỳ thi, đã có sẵn trong `exam-structure.ts`.
- Bên dưới là các lần làm trước của đề này. Có bài dở thì hiện "Làm tiếp" trước nút bắt đầu bài mới.

### Làm bài

**Khung chung.** Trên cùng là tên đề, trạng thái lưu, đồng hồ nếu có và nút nộp. Dưới cùng là dải số câu: đã trả lời, chưa trả lời, đã đánh dấu, đang xem. Bấm số thì tới câu đó. Phần đang mở nằm trên URL, tải lại vẫn ở đúng phần.

| Kỹ năng | Máy tính | Điện thoại |
|---|---|---|
| Đọc | Hai cột cuộn riêng: bài đọc và câu hỏi | Hai tab "Bài đọc" và "Câu hỏi", giữ chỗ đang đọc |
| Nghe | Trình phát dính trên đầu, câu hỏi bên dưới | Như máy tính, trình phát hai hàng |
| Viết | Đề bên trái, ô viết bên phải, có đếm từ | Đề gập lại được, ô viết bên dưới |

**Dạng câu.**

| Dạng | Ô trả lời |
|---|---|
| Một đáp án, đúng/sai/không có | Các lựa chọn, bấm chữ hoặc cả dòng |
| Nhiều đáp án | Như trên. Đủ số đáp án thì các lựa chọn còn lại bị khoá, vì chọn thừa là 0 điểm. Số đáp án lấy từ `points` |
| Nối | Danh sách chọn, lựa chọn chung hiện ở đầu nhóm |
| Điền, trả lời ngắn | Ô chữ. Nhóm có sẵn ngân hàng từ thì là danh sách chọn |
| Viết | Ô viết lớn. Số từ tối thiểu chỉ để nhắc, không chặn nộp: VSTEP 120 và 250, IELTS 150 và 250 |

Câu nào cũng có nút đánh dấu và bỏ chọn. Câu ăn hai số hiện "21–22".

**Nghe.** Phát, lùi 5 giây, kéo tới chỗ khác, ba tốc độ. Nghe lại tuỳ ý. Mở audio này thì audio kia dừng.

**Nộp.** Hộp xác nhận ghi số câu bỏ trống và đã đánh dấu, bấm vào thì tới câu đó. Có bài Viết thì ghi "được lưu lại, chưa chấm điểm". Nút nộp luôn gửi hết câu trả lời trước. Gửi chưa xong thì không nộp, vì server chỉ chấm những gì đã nhận.

### Kết quả

- Mỗi kỹ năng một khối: số câu đúng, sai, bỏ trống. Có điểm quy đổi thì ghi cạnh đó, luôn kèm chữ "ước tính". Không ghi B1, B2, C1 cho từng kỹ năng.
- Dưới là số câu theo từng phần. Đúng, sai, bỏ trống khác nhau cả về hình, không chỉ về màu.
- "Xem lại câu chưa đúng" là nút chính. "Làm lại đề này" tạo bài mới với đúng các phần và cách tính giờ cũ, không hỏi lại.

### Xem lại

Cùng bố cục với trang làm bài. Mỗi câu có lựa chọn của bạn, đáp án đúng và lời giải. Ngôn ngữ lời giải theo hồ sơ, đổi được tại chỗ, thiếu bản này thì hiện bản kia. Transcript của phần Nghe gập sẵn. Lọc được "Chưa đúng". Câu nhiều đáp án đúng một phần ghi "Đúng 1 trên 2".

### Lịch sử

Mới nhất trước, nhóm theo hôm nay, tuần này, rồi từng tháng. Lọc theo kỹ năng và trạng thái: đang làm, đã chấm, chưa chấm (có bài Viết). API nhận mỗi lần một trạng thái nên "đã nộp" không gộp thành một tab được.

## Không mất câu trả lời

```mermaid
flowchart TD
  A[Trả lời một câu] --> B[Ghi ngay trên máy]
  B --> C{Gửi được không?}
  C -- Được --> D[Xoá bản trên máy]
  C -- Mất mạng, 503, 429 --> E[Giữ lại, chờ rồi gửi tiếp]
  E --> C
  C -- 401 --> F[Đăng nhập lại, mở bài, gửi tiếp]
  C -- Hết hạn --> G[Báo câu không được tính]
```

- **Trên máy:** mỗi câu một khoá trong `localStorage`, kèm mã người dùng và mã bài. Người khác đăng nhập cùng máy không thấy và không gửi nhầm. Chỉ giữ câu chưa gửi được, gửi xong là xoá.
- **Gửi:** 1 giây sau lần đổi cuối, chỉ gửi câu đã đổi, mỗi lúc một lượt. Hai tab dùng chung một khoá của trình duyệt (Web Locks) nên câu cũ không ghi đè câu mới.
- **Mở lại bài:** lấy câu trên server, câu chưa gửi trên máy được ưu tiên hơn.
- **Hết phiên:** trang đăng nhập đưa về hồ sơ như cũ. Bài dở nằm ngay đầu trang "Luyện đề".
- **Máy chặn `localStorage`:** vẫn gửi bình thường. Còn câu chưa gửi mà đóng tab thì trình duyệt hỏi lại.
- **Dọn:** nộp hoặc bỏ bài thì xoá mọi khoá của bài đó.

**Đồng hồ.** API trả giờ hết hạn, còn đồng hồ của máy có thể sai. Trang tính độ lệch từ header `Date` của phản hồi. Caddy có giữ header này không thì phải kiểm lúc chạy thật. Nếu không, hạn 30 giây và mã 409 của server vẫn là chốt cuối. Còn 5 phút và 1 phút thì báo một lần, trình đọc màn hình cũng đọc.

**Mở lại bài đã quá hạn.** Không tự nộp. Trang ghi "Đã hết giờ" kèm số câu đã lưu và nút nộp.

**Link audio và ảnh hết hạn sau một giờ.** Trang không tự đổi link khi đang nghe. Khi phát lỗi, nó lấy link mới, đặt lại đúng giây đang nghe và phát tiếp. File hỏng thật thì sau một lần thử sẽ báo lỗi kèm nút thử lại.

## Chỗ design lệch với API

| Design vẽ | Làm ở đây | Lý do |
|---|---|---|
| Chip nguồn đề: đề mẫu, sách, AI sinh | Bỏ | Danh sách đề không có trường nguồn |
| Đúng trung bình từng phần, thẻ gợi ý luyện tiếp | Bỏ | Chưa có thống kê, thuộc BAND-58 |
| Điểm từng phần trong danh sách | Điểm theo kỹ năng | Lịch sử chỉ có một điểm cho mỗi kỹ năng |
| Hiện đáp án và transcript ngay sau khi trả lời | Chỉ sau khi nộp | BAND-22 đã chốt |
| Ma trận chắc chắn, "chắc mà sai" | Bỏ | BAND-26 |
| Điểm Nói, nhận xét AI | Bỏ | Chưa có |
| Câu chứa đáp án tô vàng trong bài đọc | Bỏ | Lời giải không ghi vị trí trong bài |
| Lưu từ vào kho từ vựng | Bỏ | Màn hình từ vựng là task khác |
| Trang chọn đề riêng cho Viết, lọc theo chủ đề | Gộp vào danh sách đề và trang chọn phần | Đề Viết cũng là một đề, và API không có chủ đề |
| Nút thi thử cả đề | Bỏ | BAND-53 |
| Lọc lịch sử theo tháng | Nhóm theo tháng | API không lọc theo ngày |

Task này **không sửa backend**. BAND-25 đang sửa `openapi.json` song song, nên hai nhánh chỉ có thể trùng ở `messages/*.json`.

Khi đề bị gỡ, API chỉ báo lúc bấm bắt đầu. Trang chọn phần khi đó hiện lý do và link về danh sách. Bài đang làm dở của đề đó vẫn làm tiếp, nộp và xem lại được.

## Hướng làm

| Phương án | Đánh giá |
|---|---|
| **A. Bản trên server là gốc, máy chỉ giữ câu chưa gửi** (đề xuất) | Mỗi câu độc lập nên hai tab và mất mạng dùng chung một cách xử lý. Ít dữ liệu nằm lại trên máy |
| B. Một form lớn, lưu cả bài như trang soạn đề | Dùng lại được `use-autosave.ts`. Nhưng tab cũ sẽ ghi đè mọi câu của tab mới, và hết phiên là mất form |
| C. Service worker, làm bài được cả khi không có mạng từ đầu | Mạnh nhất. Phải tải trước audio và quản lý bộ nhớ đệm, quá lớn so với yêu cầu |

## An toàn

- Trước khi nộp, trang không gọi API kết quả. API đề bài vốn không có trường đáp án. Nghiệm thu sẽ dò cả phản hồi lẫn HTML.
- Chữ trong đề chỉ hiện qua `components/markdown.tsx`: HTML thành chữ thường, không tải ảnh ngoài. Bài viết của người học hiện dạng chữ thuần.
- Bài chưa gửi có thể nằm lại trên máy dùng chung cho tới khi chủ bài mở lại. Chỉ xảy ra khi rời bài lúc mất mạng.

## Tổ chức code

- `features/practice/` gồm sáu màn, mỗi màn một file. Tách riêng những gì trang làm bài và xem lại dùng chung: khung phần thi, ô trả lời, dải số câu.
- README cấm feature này lấy ruột feature khác. Vì vậy `MediaPlayer`, nhãn kỹ năng, `exam-structure.ts`, `OpenTest`, thanh tìm kiếm và phân trang chuyển từ `features/content` ra chỗ dùng chung, hành vi giữ nguyên.
- Không thêm thư viện, không thêm file CSS.

## Tham chiếu giao diện

| Mặt | Học từ | Áp dụng |
|---|---|---|
| Tìm và lọc | Airbnb | Một thanh gộp tìm kiếm và kỳ thi, tab kỹ năng, trạng thái trên URL |
| Người mới | Duolingo | Vào là có phần chọn sẵn, bấm một nút là làm. Lần đầu chưa có bài nào thì Bu chỉ sang danh sách đề |
| Trình bày đề | Pentagram | Bài đọc 17px, dòng 65 đến 75 ký tự, tên bài lớn, ít khung |
| Tối giản | Muji | Trang làm bài bỏ thanh bên, không có Bu, không có hiệu ứng trang trí |
| Danh sách, lịch sử, kết quả | Notion | Dòng thoáng, số căn phải, thao tác phụ nằm trong menu |
| Chuyển động | Apple | Chỉ khi đổi trạng thái, 150 đến 250 ms, tắt khi bật giảm chuyển động |
| Tương tác | Framer | Tab trượt, trạng thái lưu đổi chữ mềm, nút nộp dùng `MorphButton` |

Aesop và Stripe không áp dụng, vì đây là màn làm việc, không phải trang giới thiệu.

Khi dựng màn dùng `impeccable`, `design-taste-frontend` (chế độ app), `ui-ux-pro-max` và `transitions-dev`. Skill nào trái với `design/system` thì theo `design/system`: đồng hồ vẫn dùng Geist Mono, thẻ vẫn bo 24px và có bóng nhẹ.

## Trạng thái phải có

| Tình huống | Người dùng thấy |
|---|---|
| Đang tải, rỗng | Khung chờ. Chưa có đề nào khác với không có đề khớp bộ lọc |
| Mất mạng, 503 | Đang làm bài: dải vàng ghi số câu đang giữ trên máy. Trang khác: báo lỗi và nút thử lại |
| 401 | Về trang đăng nhập, câu chưa gửi còn nguyên |
| 403 | Tài khoản bị khoá, hoặc trình duyệt gửi sai mã bảo vệ của trang. Báo không có quyền. Đang làm bài thì giữ câu trả lời trên máy và ngừng gửi lặp |
| 404 | Trang không tìm thấy, không nói bài có tồn tại hay không |
| 409 | Theo mã: đề đã gỡ, bài đã nộp hoặc đã bỏ, đã hết giờ, chưa nộp |
| 400, 422 | API trả 400 khi dữ liệu sai. Báo lỗi, giữ câu trả lời, không gửi lặp |
| 429 | Bắt đầu bài: số giây phải chờ. Lưu bài: tự chờ rồi gửi tiếp |

**Bàn phím và điện thoại.** Làm hết một bài chỉ bằng bàn phím được. Tiêu điểm không bị thanh trên và dải số câu che. Vùng chạm tối thiểu 44px. Trên điện thoại, dải số câu thành một nút mở bảng câu.

## Nghe chép

![Danh sách nghe chép và trang chép từng câu](2026-12-24-band-52-dictation.jpg)

Làm ở PR riêng nếu Q1 chọn tách.

- **Danh sách** `/dictation`: các đề có phần Nghe. API trả tiến độ theo từng đề, nên mở một đề mới thấy các đoạn và số câu đã chép. Không hiện tiến độ chung cho mọi đề. Đề thiếu transcript hoặc audio thì ghi chưa có đoạn nào để chép.
- **Chép** `/dictation/{testId}/{clipId}`: nghe cả đoạn, gõ câu hiện tại, Enter để kiểm. Từ thiếu, sai, thừa khác nhau cả về hình lẫn màu. "Xem đáp án" gửi câu trống, và ghi rõ là câu sẽ tính 0 từ đúng.
- Tiến độ lưu theo lần chép gần nhất của từng câu. Mở lại thì vào câu chưa chép đầu tiên.
- Không có nút nghe riêng từng câu và mục "hay nghe sót", vì API chưa có mốc thời gian và thống kê.

## Ngoài phạm vi

- Phòng thi thử, chấm Viết và Nói bằng AI, tín hiệu hành vi: BAND-53, BAND-24, BAND-26.
- Trang chủ sau đăng nhập. Đăng nhập xong vẫn vào hồ sơ như hiện nay.
- Điền thẳng vào chỗ trống trong đoạn văn. Đề chưa có quy ước đánh dấu chỗ trống, nên ô điền nằm dưới đoạn, theo số câu.
- Ghi chú và tô màu trong bài đọc.

## Nghiệm thu

| Tiêu chí Kaneo | Bằng chứng |
|---|---|
| Chọn đề, làm, tải lại, làm tiếp, nộp, kết quả, lịch sử, cho IELTS và VSTEP, tiếng Việt và Anh | Chạy thật trên Chrome qua proxy, ảnh từng bước |
| Chưa nộp thì không có đáp án | Lưu mọi phản hồi và HTML lúc làm bài, dò tên trường và nội dung đáp án, lời giải, transcript |
| Không mở được bài người khác | Tài khoản thứ hai mở ba đường dẫn của bài: đều là trang 404 |
| Tắt HTML, có payload độc hại | Test component, và một đề chứa `<script>`, `<img onerror>`, link `javascript:` trên trang thật |
| Đủ trạng thái lỗi | Unit test cho từng mã ở bảng trên |
| Mất mạng, hai tab, hết phiên | Ngắt mạng giữa bài rồi nối lại. Mở hai tab. Xoá cookie phiên rồi đăng nhập lại. Mỗi lần so câu trả lời với server |
| Audio quá một giờ | Làm hỏng link đang phát rồi tua: trang lấy link mới và phát tiếp đúng giây. Không chờ đủ một giờ |
| Bàn phím và điện thoại | Làm và nộp một bài chỉ bằng bàn phím. Kiểm ở 360 và 1440 px |

Có điểm quy đổi thì cần đề đủ kỹ năng. Ở máy local tôi dùng đề `SKILL` với câu giả sinh tự động, không đưa lên production.

## Rủi ro

- **Production cần hai tài khoản** để duyệt năm đề mẫu, vì không ai duyệt được đề của mình.
- **Audio trên VPS** đi qua MinIO. Tôi chưa thấy ghi nhận đã thử tải và phát ở đó.
- **Giọng máy cho đề Nghe.** `ai-service` đã có hàm tạo MP3 qua Azure Speech (`azure_speech.py`), tôi định dùng hàm đó. Tôi chưa gọi thử và chưa xem chi phí. Không dùng được thì owner tự ghi hoặc chọn công cụ khác.
- **Xếp chung nhiều phần** làm một đề đủ kỹ năng có tới 82 câu trên một trang. Mỗi lúc chỉ vẽ một phần, và sẽ đo độ trễ khi gõ ở điện thoại.
