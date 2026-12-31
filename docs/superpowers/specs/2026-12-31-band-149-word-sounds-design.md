# BAND-149: File đọc sẵn cho từ trong bộ thẻ công khai

Trạng thái: owner duyệt ngày 31/12/2026, giọng **Amy**.

## Mục đích

Loa của thẻ và "Nghe rồi gõ" (BAND-112) đang dùng giọng có sẵn trên máy. Máy không có giọng tiếng Anh thì mất cả hai mà không biết vì sao: owner gặp đúng việc này trên Linux với Zen. Giọng mỗi máy cũng khác nhau.

Sau task này, từ trong bộ thẻ công khai nghe được trên mọi máy, cùng một giọng Anh, hợp với phiên âm trên thẻ.

## Người học thấy gì

- **Nút loa** đọc bằng file. Không có file hoặc tải hỏng thì dùng giọng của máy. Không có cả hai thì không hiện nút, như hiện nay.
- **Ô "Nghe rồi gõ" luôn hiện.** Thẻ chơi được là thẻ có file hoặc máy có giọng, cộng với quy tắc chữ cái của BAND-112.
  - Một phần thẻ chơi được: "12 trên 39 thẻ chơi được".
  - Không thẻ nào chơi được vì thiếu giọng: ô mờ, ghi "Máy này chưa có giọng đọc tiếng Anh".
- **Thẻ tự thêm** dùng file nếu từ đó cũng có trong bộ thẻ công khai. Không thì dùng giọng của máy.
- Trong một lượt nghe, file của từ kế được tải trước để bấm là nghe ngay.

Trước khi trả lời, đường dẫn của file và nội dung trang không được để lộ từ.

## Các cách đã cân nhắc

| Cách | Được | Mất |
|---|---|---|
| **A. Tự tạo khi bộ thẻ được đăng, lưu ở MinIO (chọn)** | Bộ thẻ mới tự có tiếng, bản sao trong tài khoản người học cũng dùng chung file | Thêm một bảng và một việc nền |
| B. Chạy script tay rồi đưa file vào repo | Ít code | Mỗi bộ thẻ mới phải chạy lại và release, Git phình ra |
| C. Gọi Polly lúc người học bấm loa | Không cần tạo trước | Người đầu tiên phải chờ, từ riêng của người học bị gửi ra ngoài |

## Giọng

Bốn giọng Anh có ở vùng đang dùng (`ap-south-1`): Amy, Emma, Brian, Arthur. Owner chọn **Amy**.

Từ có hai cách đọc, như *record*, *live*, *tear*: đọc theo phiên âm trên thẻ, mỗi cách đọc một file. Đã thử, Polly đọc đúng hai trọng âm của *record*. Danh sách từ này lấy từ `SAID_BY_MEANING` của `tools/dictionary`. Thẻ ghi hai phiên âm thì đọc phiên âm đầu. Thẻ không có phiên âm, hoặc phiên âm có ký hiệu lạ, thì không tạo file.

Từ khác đọc theo chữ, không dùng phiên âm, vì phiên âm trên thẻ có thể sai.

## Chi phí

- Hiện có 1.782 từ, khoảng 18.000 ký tự: chừng 0,3 USD, trả một lần.
- Trần 100.000 ký tự mỗi tháng, tức 1,6 USD. Chạm trần thì dừng tới tháng sau.
- Tính vào trần AI chung. Trần chung hết hoặc AI tắt thì việc này cũng dừng, web vẫn chạy bằng giọng của máy.

Chỉ gửi từ của bộ thẻ **đã đăng** cho Amazon, không kèm ai đã tạo hay học thẻ đó. Từ của thẻ riêng không bao giờ được gửi.

## Kỹ thuật

- **Bảng mới** `vocabulary.word_sound` (V14): khoá là từ đã chuẩn hoá và cách đọc, mã ngẫu nhiên của file, trạng thái, số lần thử. Chuẩn hoá giống nhau ở mọi nơi tra: chữ thường, khoảng trắng, kiểu dấu nháy.
- **Việc nền** chạy định kỳ: lấy từ đã đăng mà chưa có file, mỗi lượt tối đa 100 từ. Chạy lặp hay chạy cùng lúc không tạo trùng, không trả tiền hai lần. Lỗi tạm thì thử lại, quá 3 lần thì bỏ qua từ đó và ghi log. Lần đầu không cần script riêng.
- **Bỏ qua** từ có số, dấu gạch chéo hay ngoặc.
- **ai-service** có địa chỉ mới cho việc này, dùng lại `PollyReader` và bước lưu file của `reading.py`, ghi chi phí dưới tên riêng. Không sửa `/readings`. Cài đặt mới `AWS_POLLY_WORD_VOICE` đi vào `deployer/compose.side.yaml` và `deploy/compose.prod.yaml` với giá trị mặc định `Amy`, vì đây không phải bí mật và owner không phải làm thêm bước nào khi release. Dùng chung vùng `AWS_POLLY_REGION`. Để trống giọng hoặc vùng thì tính năng tắt. Backend mới gặp ai-service cũ thì việc nền dừng yên và thử lại sau, không tính là một lần hỏng của từ.
- **API:** thẻ trả thêm trường tuỳ chọn trỏ tới file. File phát qua một địa chỉ cố định theo mã, cho phép trình duyệt và Cloudflare giữ lâu. Không dùng liên kết ký tạm, vì mỗi lần mở lại phải tải lại. Địa chỉ này chỉ phát được file của `word_sound`.
- Tra file cho cả bộ thẻ bằng một câu truy vấn, kể cả bộ 500 thẻ.
- Đổi giọng về sau: file cũ dùng tới khi có file mới. Mã mới thì đường dẫn mới, nên không vướng bộ nhớ đệm.
- Bộ thẻ bị gỡ thì giữ file. File nằm trong bucket đang được sao lưu mỗi đêm.
- Ghi bảng mới vào `docs/architecture/database.md` và `personal-data.md` (không chứa dữ liệu của người dùng).

## Hai phiên bản cùng chạy

Migration chỉ thêm bảng. Bản trước không đọc bảng này và bỏ qua trường mới. Quay lại bản trước thì web dùng giọng của máy như hôm nay.

## Kiểm thử

- Chỉ từ của bộ thẻ đã đăng được gửi đi; thẻ riêng và bộ thẻ chờ duyệt thì không.
- Hai lượt chạy cùng lúc, chạm trần tháng, Polly từ chối, ai-service cũ.
- *record* danh từ và động từ ra hai file; thẻ không có phiên âm thì không tạo.
- Loa: có file, file hỏng thì sang giọng máy, không có cả hai.
- Ô "Nghe rồi gõ": đủ, một phần, không thẻ nào.
- Trước khi trả lời, HTML, cây trợ năng và địa chỉ tải không chứa từ.
- CI không gọi Polly.
- Trong trình duyệt, 390 và 1280 px, vi và en: chơi hết một lượt khi trình duyệt không có giọng nào.

## Không làm

Đọc câu ví dụ, chọn giọng Mỹ, đọc chậm, app Android, thay giọng của bài nghe hay của Tom.
